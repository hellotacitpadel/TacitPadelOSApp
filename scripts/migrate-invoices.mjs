#!/usr/bin/env node
// Notion → Supabase invoices migration
// Reads TP: Invoices, upserts into public.invoices + junction tables
// Requires: NOTION_API_TOKEN, SUPABASE_URL, SUPABASE_SECRET_KEY in .env
// Usage:  node scripts/migrate-invoices.mjs [--dry-run]

import "dotenv/config";
import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const INVOICES_DS = "9958fc1b-5b33-4741-800a-4c70bd3fc3cd";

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
    case "number":
      return p.number;
    case "date":
      return p.date;
    case "relation":
      return p.relation.map((r) => r.id);
    case "unique_id":
      return p.unique_id.prefix ? `${p.unique_id.prefix}-${p.unique_id.number}` : String(p.unique_id.number);
    case "formula": {
      const f = p.formula;
      if (f.type === "string") return f.string?.trim() || null;
      if (f.type === "number") return f.number;
      if (f.type === "boolean") return f.boolean;
      if (f.type === "date") return f.date;
      return null;
    }
    case "created_time":
    case "last_edited_time":
      return p[p.type];
    default:
      return null;
  }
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

const STATUS = { draft: "draft", sent: "sent", paid: "paid" };
const enumVal = (map, v) => (v ? map[v.toLowerCase()] ?? null : null);

const CALC = {
  "TNS (Gross) (IDR)": "tns_gross_idr",
  "TNS: Paid to Club (IDR)": "tns_paid_to_club_idr",
  "TNS: Paid to Tacit (IDR)": "tns_paid_to_tacit_idr",
  "Club Credit (IDR)": "club_credit_idr",
  "Net Payable (IDR)": "net_payable_idr",
};

// ---------- Load Supabase lookup maps ----------
async function loadMaps() {
  const [people, orgs, sales] = await Promise.all([
    fetchAllRows("people", "id, notion_page_id"),
    fetchAllRows("organisations", "id, notion_page_id"),
    fetchAllRows("sales", "id, notion_page_id"),
  ]);
  const byPage = (rows) =>
    new Map(rows.filter((r) => r.notion_page_id).map((r) => [r.notion_page_id.replace(/-/g, ""), r.id]));
  return { personByPage: byPage(people), orgByPage: byPage(orgs), saleByPage: byPage(sales) };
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
const pages = await fetchAllPages(INVOICES_DS);
console.log(`Fetched ${pages.length} invoices from TP: Invoices`);
const maps = await loadMaps();

const rows = [];
const links = { sales: [], people: [], organisations: [] };
const stats = { statuses: {}, periods: {} };

for (const page of pages) {
  const g = (n) => getText(prop(page, n));
  const title = g("Invoice");
  if (!title) continue;
  const npid = bare(page.id);

  const row = {
    title,
    invoice_ref: g("INV #"),
    status: enumVal(STATUS, g("Status")),
    period: g("Period"),
    invoice_date: g("Invoice Date")?.start ?? null,
    due_date: g("Due Date")?.start ?? null,
    payment_date: g("Payment Date")?.start ?? null,
    notes: g("Notes"),
    notion_page_id: npid,
    ...getIcon(page),
    created_at: g("Created time"),
    updated_at: g("Last edited time"),
  };

  for (const [name, col] of Object.entries(CALC)) {
    const v = g(name);
    if (typeof v === "number") row[col] = v;
  }

  const st = g("Status") ?? "null";
  stats.statuses[st] = (stats.statuses[st] ?? 0) + 1;
  const per = g("Period") ?? "null";
  stats.periods[per] = (stats.periods[per] ?? 0) + 1;

  const push = (arr, ids) => ids?.length && arr.push([npid, ids]);
  push(links.sales, rel(maps.saleByPage, g("Sales")));
  push(links.people, rel(maps.personByPage, g("People")));
  push(links.organisations, rel(maps.orgByPage, g("Organisation")));

  rows.push(row);
}

console.log("\nStatuses:", JSON.stringify(stats.statuses));
console.log("Periods:", JSON.stringify(stats.periods));
console.log("Links:", Object.fromEntries(Object.entries(links).map(([k, v]) => [k, v.reduce((s, [, ids]) => s + ids.length, 0)])));

if (DRY_RUN) {
  console.log("\nSample:", JSON.stringify(rows[0], null, 2));
  process.exit(0);
}

// ---------- Upsert invoices ----------
const CHUNK = 150;
const idByNpid = new Map();
let upserted = 0;
for (let i = 0; i < rows.length; i += CHUNK) {
  const { data, error } = await supabase
    .from("invoices")
    .upsert(rows.slice(i, i + CHUNK), { onConflict: "notion_page_id" })
    .select("id, notion_page_id");
  if (error) { console.error(`Upsert chunk ${i} failed:`, error.message); process.exit(1); }
  for (const d of data) idByNpid.set(d.notion_page_id, d.id);
  upserted += data.length;
}
console.log(`Upserted ${upserted} invoices`);

// ---------- Junctions ----------
async function writeJunction(table, col, pairs) {
  const flat = [];
  for (const [npid, ids] of pairs) {
    const iid = idByNpid.get(npid);
    if (iid) for (const id of ids) flat.push({ invoice_id: iid, [col]: id });
  }
  if (!flat.length) { console.log(`${table}: 0 rows`); return; }
  await supabase.from(table).delete().in("invoice_id", [...new Set(flat.map((f) => f.invoice_id))]);
  for (let i = 0; i < flat.length; i += 200) {
    const { error } = await supabase.from(table).upsert(flat.slice(i, i + 200), { ignoreDuplicates: true });
    if (error) { console.error(`${table} failed:`, error.message); return; }
  }
  console.log(`${table}: ${flat.length} rows`);
}

await writeJunction("invoice_sales", "sale_id", links.sales);
await writeJunction("invoice_people", "person_id", links.people);
await writeJunction("invoice_organisations", "organisation_id", links.organisations);

console.log("\nDone.");
