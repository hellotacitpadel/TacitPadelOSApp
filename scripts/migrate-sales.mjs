#!/usr/bin/env node
// Notion → Supabase sales migration
// Reads TP: Sales (data source), upserts into public.sales + junction tables
// Requires: NOTION_API_TOKEN, SUPABASE_URL, SUPABASE_SECRET_KEY in .env
// Usage:  node scripts/migrate-sales.mjs [--dry-run]

import "dotenv/config";
import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const SALES_DS = "261afdfb-c3c7-81d5-b4a7-000b0f69814f";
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

// ---------- Enum maps ----------
const snake = (s) => (s ? s.toLowerCase().replace(/[\s-]+/g, "_").replace(/[^a-z0-9_]/g, "") : null);

const STATUS_MAP = { confirmed: "confirmed", cancelled: "cancelled", "late cancellation": "late_cancellation", "no-show": "no_show" };
const ROLE_MAP = { wallet: "wallet", cost: "cost", revenue: "revenue" };
const SCOPE_MAP = { "academy fees": "academy_fees", combined: "combined" };
const PPS_MAP = {
  draft: "draft", "ready to process": "ready_to_process", processing: "processing",
  processed: "processed", exception: "exception", failed: "failed", pending: "pending",
};
const VIA_MAP = { automation: "automation", basil: "basil", manual: "manual", "tacit-payment-v1": "tacit_payment_v1" };
const SVS_MAP = { ready: "ready", blocked: "blocked", mismatch: "mismatch" };
const TYPE_MAP = {
  "private lesson": "private_lesson", "player academy": "player_academy",
  "open lessons": "open_lesson", "hybrid lessons": "hybrid_lesson",
  "match with coach": "match_with_coach", clinic: "clinic",
  "coaches academy": "coaches_academy", "play with coach": "play_with_coach",
  "tacit socials": "tacit_socials", "mini tournaments": "mini_tournaments",
  "beat the coach": "beat_the_coach", "overseas clubs": "overseas_club",
  "padel foundations": "padel_foundations", promo: "promo",
};
const FIN_ROUTE_MAP = { legacy: "legacy", "payment v1": "payment_v1" };
const PAID_TO_MAP = { tacit: "tacit", club: "club", "n/a (cost sale)": "na_cost_sale" };
const CHANNEL_MAP = {
  "bank transfer": "bank_transfer", courtside: "courtside", club: "club",
  ayo: "ayo", reclub: "reclub", wallet: "wallet", cost: "cost",
};
const CANCELLED_BY_MAP = { student: "student", tacit: "tacit", club: "club" };
const enumVal = (map, v) => (v ? map[v.toLowerCase()] ?? null : null);

// Direct number-prop → column map (non-rate, non-hours)
const NUM = {
  "Final Charged Price (IDR)": "final_charged_price_idr",
  "Tacit %": "tacit_pct",
  "Club %": "club_pct",
  "Shared Discount %": "shared_discount_pct",
  "Tacit Discount %": "tacit_discount_pct",
  "VAT %": "vat_pct",
  "Platform Commission %": "platform_commission_pct",
  "Transaction Fee %": "transaction_fee_pct",
  "Court Hourly Rate (IDR)": "court_hourly_rate_idr",
  "Resolved Coaching Rate (IDR)": "resolved_coaching_rate_idr",
  "Historical Coaching Rate Override (IDR PP)": "historical_coaching_rate_override_idr",
  "Wallet Value (IDR)": "wallet_value_idr",
  "Wallet 1 Draw (IDR)": "wallet_1_draw_idr",
  "Wallet 2 Draw (IDR)": "wallet_2_draw_idr",
  "Wallet Bonus Credit (IDR)": "wallet_bonus_credit_idr",
  "Shadow Expected Coach Fee (IDR)": "shadow_expected_coach_fee_idr",
  "Shadow Expected Coach Fee 2 (IDR)": "shadow_expected_coach_fee_2_idr",
};

// Formula/rollup props → materialized columns
const CALC = {
  "Total Income (IDR)": "total_income_idr",
  "Tacit List Price (IDR)": "tacit_list_price_idr",
  "Court Rental (IDR)": "court_rental_idr",
  "Shared Discount (IDR)": "shared_discount_idr",
  "Tacit Discount (IDR)": "tacit_discount_idr",
  "Academy Fees (IDR)": "academy_fees_idr",
  "VAT (IDR)": "vat_idr",
  "Shared Net Sales (IDR)": "shared_net_sales_idr",
  "Club Net Sales (IDR)": "club_net_sales_idr",
  "Tacit Net Sales (IDR)": "tacit_net_sales_idr",
  "Coaches Fee Waterfall (IDR)": "coaches_fee_idr",
  "Court Contribution (IDR)": "court_contribution_idr",
  "OPEX (IDR)": "opex_idr",
  "Social Impact (IDR)": "social_impact_idr",
  "Dividends (IDR)": "dividends_idr",
  "Tacit Gross Profit (IDR)": "tacit_gross_profit_idr",
  "Price Per Student (IDR)": "price_per_student_idr",
  "Total Hours": "total_hours",
  "On Court Hours": "on_court_hours",
  "Effective Coaching Rate (IDR)": "effective_coaching_rate_idr",
  "Wallet Opening Credit (IDR)": "wallet_opening_credit_idr",
  "Wallet Credit Remaining (IDR)": "wallet_credit_remaining_idr",
  "Wallet Credit Used (IDR)": "wallet_credit_used_idr",
  "Wallet Credit Draw (IDR)": "wallet_credit_draw_idr",
  "Wallet 1 Used (IDR)": "wallet_1_used_idr",
  "Wallet 2 Used (IDR)": "wallet_2_used_idr",
  "Event Capacity N": "event_capacity",
  "Payment Processing Page ID": "payment_processing_page_id",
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
  const [people, orgs, areas, pricing, events, areaPages] = await Promise.all([
    fetchAllRows("people", "id, notion_page_id, notion_user_id"),
    fetchAllRows("organisations", "id, notion_page_id"),
    fetchAllRows("areas", "id, name"),
    fetchAllRows("pricing", "id, notion_page_id"),
    fetchAllRows("events", "id, notion_page_id"),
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
    pricingByPage: byPage(pricing),
    eventByPage: byPage(events),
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
const pages = await fetchAllPages(SALES_DS);
console.log(`Fetched ${pages.length} sales from TP: Sales`);
const maps = await loadMaps();

const rows = [];
const links = { events: [], people: [], students: [], coaches: [], organisations: [], areas: [], verifiedBy: [] };
const selfLinks = { group: [], item: [], wallet2: [], wallet2Item: [] };
const stats = { types: {}, unknownTypes: {}, roles: {} };

for (const page of pages) {
  const g = (n) => getText(prop(page, n));
  const title = g("Sale");
  if (!title) continue;
  const npid = bare(page.id);

  const row = {
    title,
    sale_ref: g("ID"),
    status: enumVal(STATUS_MAP, g("Sale Status")),
    sale_type: enumVal(TYPE_MAP, g("Sale Type")),
    sale_role: enumVal(ROLE_MAP, g("Sale Role")),
    revenue_scope: enumVal(SCOPE_MAP, g("Revenue Scope")),
    clinic_level: snake(g("Clinic Level")),
    player_academy_tier: snake(g("Player Academy Tier")),
    financial_route: enumVal(FIN_ROUTE_MAP, g("Financial Route")),
    paid_to: enumVal(PAID_TO_MAP, g("Paid To")),
    payment_channel: enumVal(CHANNEL_MAP, g("Payment Channel")),
    payment_processing_status: enumVal(PPS_MAP, g("Payment Processing Status")),
    wallet_type: snake(g("Wallet Type")),
    created_via: enumVal(VIA_MAP, g("Created Via")),
    cancelled_by: enumVal(CANCELLED_BY_MAP, g("Cancelled By")),
    discount_reasons: g("Discount Reason")?.length ? g("Discount Reason") : null,
    discount_explanation: g("Discount Explanation"),
    shadow_validation_state: enumVal(SVS_MAP, g("Shadow Validation State")),
    payment_key: g("Payment Key"),
    payment_verification_note: g("Payment Verification Note"),
    payment_v1_ledger_eligible: g("Payment V1 Ledger Eligible") ?? false,
    revenue_date: g("Revenue Date")?.start ?? null,
    payment_date: g("Payment Date")?.start ?? null,
    confirmed_at: g("Confirmed")?.start ?? null,
    payment_verified_at: g("Payment Verified At")?.start ?? null,
    notion_page_id: npid,
    ...getIcon(page),
    created_at: g("Created time"),
    updated_at: g("Last edited time"),
    _priceList: g("Price List")?.[0] ?? null,
  };

  // Number props: direct columns, rate card, usage hours
  const rateCard = {}, usageHours = {};
  for (const [name, p] of Object.entries(page.properties)) {
    if (p.type !== "number" || p.number == null) continue;
    if (NUM[name]) { row[NUM[name]] = p.number; continue; }
    const rate = name.match(/^(.+) \(IDR PP\)$/);
    if (rate) { rateCard[snake(rate[1])] = p.number; continue; }
    const hours = name.match(/^(.+) \((On|Off) Court Hours\)$/);
    if (hours) {
      const tier = snake(hours[1]);
      usageHours[tier] = { ...usageHours[tier], [hours[2].toLowerCase()]: p.number };
    }
  }
  if (Object.keys(rateCard).length) row.rate_card = rateCard;
  if (Object.keys(usageHours).length) row.usage_hours = usageHours;

  // Formula/rollup materialization
  for (const [name, col] of Object.entries(CALC)) {
    const v = g(name);
    if (v == null) continue;
    row[col] = col === "payment_processing_page_id" ? String(v) : typeof v === "number" ? v : Array.isArray(v) ? v.length : v;
  }
  const paidSt = g("Paid Students");
  if (paidSt != null) row.paid_students = Array.isArray(paidSt) ? paidSt.length : paidSt;

  const st = g("Sale Type");
  stats.types[st ?? "null"] = (stats.types[st ?? "null"] ?? 0) + 1;
  if (st && !TYPE_MAP[st.toLowerCase()]) stats.unknownTypes[st] = (stats.unknownTypes[st] ?? 0) + 1;
  const r = g("Sale Role");
  stats.roles[r ?? "null"] = (stats.roles[r ?? "null"] ?? 0) + 1;

  // Junction capture
  const push = (arr, ids) => ids?.length && arr.push([npid, ids]);
  push(links.events, rel(maps.eventByPage, g("Events")));
  push(links.people, rel(maps.personByPage, g("People")));
  push(links.students, rel(maps.personByPage, g("Students")));
  push(links.coaches, rel(maps.personByPage, g("Coaches")));
  push(links.organisations, rel(maps.orgByPage, g("Organisations")));
  push(links.areas, rel(maps.areaByPage, g("Areas")));
  push(links.verifiedBy, rel(maps.personByUser, g("Payment Verified By")));

  if (g("Group")?.[0]) selfLinks.group.push([npid, bare(g("Group")[0])]);
  if (g("Item")?.[0]) selfLinks.item.push([npid, bare(g("Item")[0])]);
  if (g("Wallet 2")?.[0]) selfLinks.wallet2.push([npid, bare(g("Wallet 2")[0])]);
  if (g("Wallet 2 Item")?.[0]) selfLinks.wallet2Item.push([npid, bare(g("Wallet 2 Item")[0])]);

  rows.push(row);
}

console.log("\nSale types:", JSON.stringify(stats.types));
console.log("Roles:", JSON.stringify(stats.roles));
console.log("Unknown types (nulled):", Object.keys(stats.unknownTypes).length ? stats.unknownTypes : "none");
console.log("Links:", Object.fromEntries(Object.entries(links).map(([k, v]) => [k, v.reduce((s, [, ids]) => s + ids.length, 0)])));
console.log("Self-links:", Object.fromEntries(Object.entries(selfLinks).map(([k, v]) => [k, v.length])));

if (DRY_RUN) {
  console.log("\nSample:", JSON.stringify(rows[0], null, 2).slice(0, 1800));
  process.exit(0);
}

// ---------- Upsert sales ----------
const CHUNK = 150;
const idByNpid = new Map();
let upserted = 0;
for (let i = 0; i < rows.length; i += CHUNK) {
  const batch = rows.slice(i, i + CHUNK).map(({ _priceList, ...r }) => r);
  const { data, error } = await supabase
    .from("sales")
    .upsert(batch, { onConflict: "notion_page_id" })
    .select("id, notion_page_id");
  if (error) { console.error(`Upsert chunk ${i} failed:`, error.message); process.exit(1); }
  for (const d of data) idByNpid.set(d.notion_page_id, d.id);
  upserted += data.length;
}
console.log(`Upserted ${upserted} sales`);

// ---------- FK + self-link resolution ----------
const SELF_FKS = { group: "group_sale_id", item: "item_sale_id", wallet2: "wallet2_sale_id", wallet2Item: "wallet2_item_sale_id" };
let fkCount = 0;
for (const [key, col] of Object.entries(SELF_FKS)) {
  for (const [npid, targetNpid] of selfLinks[key]) {
    const id = idByNpid.get(npid), target = idByNpid.get(targetNpid);
    if (id && target) {
      const { error } = await supabase.from("sales").update({ [col]: target }).eq("id", id);
      if (!error) fkCount++;
    }
  }
}
for (const r of rows) {
  if (!r._priceList) continue;
  const pl = maps.pricingByPage.get(bare(r._priceList));
  if (pl) {
    const { error } = await supabase.from("sales").update({ price_list_id: pl }).eq("id", idByNpid.get(r.notion_page_id));
    if (!error) fkCount++;
  }
}
console.log(`Resolved ${fkCount} FK links`);

// ---------- Junctions ----------
async function writeJunction(table, col, pairs) {
  const flat = [];
  for (const [npid, ids] of pairs) {
    const saleId = idByNpid.get(npid);
    if (saleId) for (const id of ids) flat.push({ sale_id: saleId, [col]: id });
  }
  if (!flat.length) { console.log(`${table}: 0 rows`); return; }
  await supabase.from(table).delete().in("sale_id", [...new Set(flat.map((f) => f.sale_id))]);
  for (let i = 0; i < flat.length; i += 200) {
    const { error } = await supabase.from(table).upsert(flat.slice(i, i + 200), { ignoreDuplicates: true });
    if (error) { console.error(`${table} failed:`, error.message); return; }
  }
  console.log(`${table}: ${flat.length} rows`);
}

await writeJunction("sales_events", "event_id", links.events);
await writeJunction("sales_people", "person_id", links.people);
await writeJunction("sales_students", "person_id", links.students);
await writeJunction("sales_coaches", "person_id", links.coaches);
await writeJunction("sales_organisations", "organisation_id", links.organisations);
await writeJunction("sales_areas", "area_id", links.areas);
await writeJunction("sales_payment_verified_by", "person_id", links.verifiedBy);

console.log("\nDone.");
