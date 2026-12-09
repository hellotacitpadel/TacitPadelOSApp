#!/usr/bin/env node
// Notion → Supabase ledger migration
// Reads TP: Balance Sheet, upserts into public.ledger + junction tables
// Requires: NOTION_API_TOKEN, SUPABASE_URL, SUPABASE_SECRET_KEY in .env
// Usage:  node scripts/migrate-ledger.mjs [--dry-run]

import "dotenv/config";
import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const LEDGER_DS = "267afdfb-c3c7-81d9-bc0f-000bb3cd7f70";
const AREAS_DS = "261afdfb-c3c7-81b5-94ae-000b701183cd";

const notion = new Client({ auth: process.env.NOTION_API_TOKEN });
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false } }
);

// ---------- Notion helpers ----------
const prop = (page, name) => page.properties[name];

function getText(p) {
  if (!p) return null;
  switch (p.type) {
    case "title":
    case "rich_text":
      return p[p.type].map((t) => t.plain_text).join("").trim() || null;
    case "select":
    case "status":
      return p[p.type]?.name ?? null;
    case "multi_select":
      return p.multi_select.map((o) => o.name);
    case "number":
      return p.number;
    case "checkbox":
      return p.checkbox;
    case "date":
      return p.date;
    case "relation":
      return p.relation.map((r) => r.id);
    case "people":
      return p.people.map((u) => u.id);
    case "formula": {
      const f = p.formula;
      if (f.type === "string") return f.string?.trim() || null;
      if (f.type === "number") return f.number;
      if (f.type === "boolean") return f.boolean;
      if (f.type === "date") return f.date;
      return null;
    }
    case "rollup": {
      const r = p.rollup;
      if (r.type === "number") return r.number;
      if (r.type === "array") return r.array;
      return null;
    }
    case "created_time":
    case "last_edited_time":
      return p[p.type];
    default:
      return null;
  }
}

// Rollup "ID" → linked sale ref like "TP-1271"
function saleRef(p) {
  const arr = p?.rollup?.array;
  const uid = arr?.find((x) => x.type === "unique_id")?.unique_id;
  return uid ? (uid.prefix ? `${uid.prefix}-${uid.number}` : String(uid.number)) : null;
}

async function fetchAllPages(dataSourceId) {
  const pages = [];
  let cursor;
  do {
    const res = await notion.dataSources.query({
      data_source_id: dataSourceId,
      start_cursor: cursor,
      page_size: 100,
    });
    pages.push(...res.results);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return pages;
}

const snake = (s) => (s ? s.toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "") : null);
const enumVal = (map, v) => (v ? map[v.toLowerCase()] ?? null : null);

const REC_TYPE = { transaction: "transaction", forecast: "forecast", container: "container" };
const DIR = { incoming: "incoming", outgoing: "outgoing" };
const PAY = { unpaid: "unpaid", deferred: "deferred", paid: "paid", reconciled: "reconciled" };
const REIMB = { unclaimed: "unclaimed", claimed: "claimed", direct: "direct", reimbursed: "reimbursed" };
const RECUR = { annually: "annually", monthly: "monthly", "n/a": "na" };
const RECUR_STATUS = { active: "active", paused: "paused", cancelled: "cancelled", "not applicable": "not_applicable" };
const AUDIT = { "not started": "not_started", blocked: "blocked", "in progress": "in_progress", checked: "checked" };

// Formula/rollup materialization
const CALC_NUM = {
  "+ / - (IDR)": "signed_amount_idr",
  "Revenue (IDR)": "revenue_idr",
  "Cost (IDR)": "cost_idr",
  "Tacit Net Sales (IDR)": "tacit_net_sales_idr",
  "Outstanding owed (IDR)": "outstanding_owed_idr",
  "Sub-item Total (IDR)": "sub_item_total_idr",
};
const CALC_TEXT = {
  "Owed to": "owed_to",
  "Owed type": "owed_type",
  "Event Status": "event_status",
  "Sale Status Context": "sale_status_context",
};

// PostgREST caps at 1000 rows — page through
async function fetchAllRows(table, cols) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(cols).range(from, from + 999);
    if (error) throw new Error(`${table} lookup failed: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

// ---------- Load Supabase lookup maps ----------
async function loadMaps() {
  const [people, orgs, areas, sales, areaPages] = await Promise.all([
    fetchAllRows("people", "id, notion_page_id, notion_user_id"),
    fetchAllRows("organisations", "id, notion_page_id"),
    fetchAllRows("areas", "id, name"),
    fetchAllRows("sales", "id, notion_page_id"),
    fetchAllPages(AREAS_DS),
  ]);

  const areaByName = new Map(areas.map((a) => [a.name, a.id]));
  const areaByPage = new Map();
  for (const p of areaPages) {
    const titleProp = Object.values(p.properties).find((v) => v.type === "title");
    const name = titleProp?.title.map((t) => t.plain_text).join("").trim();
    const id = name && areaByName.get(name);
    if (id) areaByPage.set(p.id.replace(/-/g, ""), id);
  }

  const byPage = (rows) =>
    new Map(rows.filter((r) => r.notion_page_id).map((r) => [r.notion_page_id.replace(/-/g, ""), r.id]));

  return {
    personByPage: byPage(people),
    personByUser: new Map(people.filter((p) => p.notion_user_id).map((p) => [p.notion_user_id.replace(/-/g, ""), p.id])),
    orgByPage: byPage(orgs),
    saleByPage: byPage(sales),
    areaByPage,
  };
}

const bare = (id) => id?.replace(/-/g, "");

const getIcon = (page) => {
  const ic = page.icon;
  if (ic?.type === "emoji") return { icon_name: ic.emoji, icon_color: null };
  if (ic?.type === "icon") return { icon_name: ic.icon.name, icon_color: ic.icon.color ?? null };
  if (ic?.type === "external" || ic?.type === "file") return { icon_name: ic[ic.type]?.url ?? null, icon_color: null };
  return { icon_name: null, icon_color: null };
};
const rel = (map, ids) => (ids ?? []).map((id) => map.get(bare(id))).filter(Boolean);

// ---------- Main ----------
console.log(DRY_RUN ? "DRY RUN — no writes\n" : "LIVE RUN\n");
const pages = await fetchAllPages(LEDGER_DS);
console.log(`Fetched ${pages.length} ledger items from TP: Balance Sheet`);
const maps = await loadMaps();

const rows = [];
const links = { sales: [], people: [], organisations: [], areas: [] };
const parentLinks = [];
const stats = { types: {}, dirs: {}, pay: {}, fx: {} };

for (const page of pages) {
  const g = (n) => getText(prop(page, n));
  const item = g("Item");
  if (!item) continue;
  const npid = bare(page.id);

  const row = {
    item,
    sale_ref: saleRef(prop(page, "ID")),
    record_type: enumVal(REC_TYPE, g("Record Type")),
    direction: enumVal(DIR, g("In/Out") ?? g("In/Out [Formula]")),
    budget_categories: g("Budget Category")?.length ? g("Budget Category") : null,
    audit_batch: g("Audit Batch"),
    audit_status: enumVal(AUDIT, g("Audit Status")),
    payment_status: enumVal(PAY, g("Payment Status")),
    reimbursement_status: enumVal(REIMB, g("Reimbursement Status")),
    reimbursement_date: g("Reimbursement Date")?.start ?? null,
    recurring: enumVal(RECUR, g("Recurring")),
    recurring_status: enumVal(RECUR_STATUS, g("Recurring Payment Status")),
    review: g("Review") ?? false,
    invoice_number: g("Invoice Number"),
    bank_reference: g("Bank Reference"),
    note: g("Note"),
    audit_note: g("Audit Note"),
    transaction_date: g("Transaction Date")?.start ?? null,
    billing_period_start: g("Billing Period")?.start ?? null,
    billing_period_end: g("Billing Period")?.end ?? null,
    fx_currency_used: g("FX currency used")?.toLowerCase() ?? null,
    fx_source_currency: g("FX Source Currency")?.toLowerCase() ?? null,
    fx_source_amount: g("FX Source Amount"),
    fx_rate_used: g("FX rate used"),
    fx_timestamp: g("FX timestamp")?.start ?? null,
    notion_page_id: npid,
    ...getIcon(page),
    created_at: g("Created time"),
    updated_at: g("Last edited time"),
  };

  // Price (XXX) columns — IDR → column, rest → prices jsonb
  const prices = {};
  for (const [name, p] of Object.entries(page.properties)) {
    if (p.type !== "number" || p.number == null) continue;
    const m = name.match(/^Price \(([A-Z]{3})\)$/);
    if (!m) continue;
    const cur = m[1].toLowerCase();
    if (cur === "idr") row.price_idr = p.number;
    else prices[cur] = p.number;
  }
  if (Object.keys(prices).length) row.prices = prices;

  // Materialized formulas/rollups
  for (const [name, col] of Object.entries(CALC_NUM)) {
    const v = g(name);
    if (typeof v === "number") row[col] = v;
  }
  for (const [name, col] of Object.entries(CALC_TEXT)) {
    const v = g(name);
    if (v != null) row[col] = String(v);
  }
  const owed = g("Owed date");
  if (owed?.start) row.owed_date = owed.start;

  // Person (people-type) → person_id via notion user id
  const personUsers = g("Person") ?? [];
  const personId = personUsers.map((u) => maps.personByUser.get(bare(u))).find(Boolean);
  if (personId) row.person_id = personId;

  stats.types[g("Record Type") ?? "null"] = (stats.types[g("Record Type") ?? "null"] ?? 0) + 1;
  stats.dirs[g("In/Out") ?? g("In/Out [Formula]") ?? "null"] =
    (stats.dirs[g("In/Out") ?? g("In/Out [Formula]") ?? "null"] ?? 0) + 1;
  stats.pay[g("Payment Status") ?? "null"] = (stats.pay[g("Payment Status") ?? "null"] ?? 0) + 1;
  stats.fx[row.fx_source_currency ?? "null"] = (stats.fx[row.fx_source_currency ?? "null"] ?? 0) + 1;

  const push = (arr, ids) => ids?.length && arr.push([npid, ids]);
  push(links.sales, rel(maps.saleByPage, g("Sales")));
  push(links.people, rel(maps.personByPage, g("People")));
  push(links.organisations, rel(maps.orgByPage, g("Organisations")));
  push(links.areas, rel(maps.areaByPage, g("Areas")));

  if (g("Parent item")?.[0]) parentLinks.push([npid, bare(g("Parent item")[0])]);

  rows.push(row);
}

console.log("\nRecord types:", JSON.stringify(stats.types));
console.log("Directions:", JSON.stringify(stats.dirs));
console.log("Payment status:", JSON.stringify(stats.pay));
console.log("FX currencies:", JSON.stringify(stats.fx));
console.log("Links:", Object.fromEntries(Object.entries(links).map(([k, v]) => [k, v.reduce((s, [, ids]) => s + ids.length, 0)])));
console.log("Parent links:", parentLinks.length);

if (DRY_RUN) {
  console.log("\nSample:", JSON.stringify(rows[0], null, 2).slice(0, 1600));
  process.exit(0);
}

// ---------- Upsert ledger ----------
const CHUNK = 150;
const idByNpid = new Map();
let upserted = 0;
for (let i = 0; i < rows.length; i += CHUNK) {
  const { data, error } = await supabase
    .from("ledger")
    .upsert(rows.slice(i, i + CHUNK), { onConflict: "notion_page_id" })
    .select("id, notion_page_id");
  if (error) { console.error(`Upsert chunk ${i} failed:`, error.message); process.exit(1); }
  for (const d of data) idByNpid.set(d.notion_page_id, d.id);
  upserted += data.length;
}
console.log(`Upserted ${upserted} ledger rows`);

// ---------- Parent self-link ----------
let fkCount = 0;
for (const [npid, targetNpid] of parentLinks) {
  const id = idByNpid.get(npid), target = idByNpid.get(targetNpid);
  if (id && target) {
    const { error } = await supabase.from("ledger").update({ parent_ledger_id: target }).eq("id", id);
    if (!error) fkCount++;
  }
}
console.log(`Resolved ${fkCount} parent links`);

// ---------- Junctions ----------
async function writeJunction(table, col, pairs) {
  const flat = [];
  for (const [npid, ids] of pairs) {
    const lid = idByNpid.get(npid);
    if (lid) for (const id of ids) flat.push({ ledger_id: lid, [col]: id });
  }
  if (!flat.length) { console.log(`${table}: 0 rows`); return; }
  await supabase.from(table).delete().in("ledger_id", [...new Set(flat.map((f) => f.ledger_id))]);
  for (let i = 0; i < flat.length; i += 200) {
    const { error } = await supabase.from(table).upsert(flat.slice(i, i + 200), { ignoreDuplicates: true });
    if (error) { console.error(`${table} failed:`, error.message); return; }
  }
  console.log(`${table}: ${flat.length} rows`);
}

await writeJunction("ledger_sales", "sale_id", links.sales);
await writeJunction("ledger_people", "person_id", links.people);
await writeJunction("ledger_organisations", "organisation_id", links.organisations);
await writeJunction("ledger_areas", "area_id", links.areas);

console.log("\nDone.");
