#!/usr/bin/env node
// Notion → Supabase events migration
// Reads TP: Events (data source), upserts into public.events + junction tables
// Requires: NOTION_API_TOKEN, SUPABASE_URL, SUPABASE_SECRET_KEY in .env
// Usage:  node scripts/migrate-events.mjs [--dry-run]

import "dotenv/config";
import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const EVENTS_DS = "261afdfb-c3c7-8178-98cd-000b29cdbb16";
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
const STATUS_MAP = {
  inbox: "inbox",
  rearrange: "rearrange",
  pending: "pending",
  "payment processing": "payment_processing",
  cancelled: "cancelled",
  confirmed: "confirmed",
};
const EVENT_TYPE_MAP = {
  "private lesson": "private_lesson",
  clinic: "clinic",
  "match with coach": "match_with_coach",
  "play with coach": "play_with_coach",
  "player academy": "player_academy",
  "coaches academy": "coaches_academy",
  "hybrid lessons": "hybrid_lesson",
  "overseas clubs": "overseas_club",
  promo: "promo",
};
const FACILITY_MAP = { tbc: "tbc", "on court": "on_court", classroom: "classroom", gym: "gym" };
const FIN_ROUTE_MAP = { legacy: "legacy", "payment v1": "payment_v1" };
const PAID_TO_MAP = { tacit: "tacit", club: "club", "n/a (cost sale)": "na_cost_sale" };
const CHANNEL_MAP = {
  "bank transfer": "bank_transfer", courtside: "courtside", club: "club",
  ayo: "ayo", reclub: "reclub", wallet: "wallet", cost: "cost",
};
const CANCELLED_BY_MAP = { student: "student", tacit: "tacit", club: "club" };
const enumVal = (map, v) => (v ? map[v.toLowerCase()] ?? null : null);

// Slot starts (local WIB time) → time_slot enum
const SLOT_MAP = {
  "06:00": "am1", "07:30": "am2", "09:00": "am3", "10:30": "am4",
  "16:00": "pm1", "17:30": "pm2", "19:00": "pm3", "20:30": "pm4",
};
function timeSlotFromStart(iso) {
  if (!iso) return null;
  // Notion date strings carry +07:00 offset; extract local HH:MM directly
  const m = iso.match(/T(\d{2}:\d{2})/);
  return m ? SLOT_MAP[m[1]] ?? null : null;
}

const upper = (s) => (s ? s.toLowerCase() : null);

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
  const [people, orgs, areas, pricing, areaPages] = await Promise.all([
    fetchAllRows("people", "id, notion_page_id, notion_user_id"),
    fetchAllRows("organisations", "id, notion_page_id"),
    fetchAllRows("areas", "id, name"),
    fetchAllRows("pricing", "id, notion_page_id"),
    fetchAllPages(AREAS_DS),
  ]);

  // Areas are keyed by name — map Notion page id -> area name -> areas.id
  const areaByName = new Map(areas.map((a) => [a.name, a.id]));
  const areaByPage = new Map();
  for (const p of areaPages) {
    const titleProp = Object.values(p.properties).find((v) => v.type === "title");
    const name = titleProp?.title.map((t) => t.plain_text).join("").trim();
    const id = name && areaByName.get(name);
    if (id) areaByPage.set(p.id.replace(/-/g, ""), id);
  }

  return {
    areaByPage,
    personByPage: new Map(people.filter((p) => p.notion_page_id).map((p) => [p.notion_page_id.replace(/-/g, ""), p.id])),
    personByUser: new Map(people.filter((p) => p.notion_user_id).map((p) => [p.notion_user_id.replace(/-/g, ""), p.id])),
    orgByPage: new Map(orgs.filter((o) => o.notion_page_id).map((o) => [o.notion_page_id.replace(/-/g, ""), o.id])),
    pricingByPage: new Map(pricing.filter((p) => p.notion_page_id).map((p) => [p.notion_page_id.replace(/-/g, ""), p.id])),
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
const pages = await fetchAllPages(EVENTS_DS);
console.log(`Fetched ${pages.length} events from TP: Events`);
const maps = await loadMaps();

const rows = [];
const links = {
  people: [], coaches: [], students: [], organisations: [], areas: [],
  responsible: [], informed: [], verifiedBy: [],
};
const parents = []; // [notion_page_id, parent_notion_page_id]
const stats = { productPrefix: {}, eventTypes: {}, unresolved: {}, slots: 0 };

for (const page of pages) {
  const g = (n) => getText(prop(page, n));
  const title = g("Event");
  if (!title) { stats.unresolved.noTitle = (stats.unresolved.noTitle ?? 0) + 1; continue; }

  // Product code from title prefix ("PL · 1:2 · ...")
  const prefix = title.match(/^([A-Z]{2,3})\s*[·:]/u)?.[1]?.toLowerCase() ?? null;
  if (prefix) stats.productPrefix[prefix] = (stats.productPrefix[prefix] ?? 0) + 1;

  const et = g("Event Type");
  if (et) stats.eventTypes[et] = (stats.eventTypes[et] ?? 0) + 1;

  const scheduled = g("Scheduled");
  const slot = timeSlotFromStart(scheduled?.start);
  if (slot) stats.slots++;

  const npid = bare(page.id);
  rows.push({
    title,
    status: enumVal(STATUS_MAP, g("Status")) ?? "inbox",
    scheduled_start: scheduled?.start ?? null,
    scheduled_end: scheduled?.end ?? null,
    event_type: enumVal(EVENT_TYPE_MAP, et),
    product_code: prefix, // validated against enum values below
    facility: enumVal(FACILITY_MAP, g("Facility")) ?? "tbc",
    clinic_level: upper(g("Clinic Level")),
    clinic_format: g("Clinic Format"),
    time_slot: slot,
    court_name: g("Court Name"),
    capacity: g("Capacity") ?? 0,
    financial_route: enumVal(FIN_ROUTE_MAP, g("Financial Route")),
    paid_to: enumVal(PAID_TO_MAP, g("Paid To")),
    payment_channel: enumVal(CHANNEL_MAP, g("Payment Channel")),
    payment_verified_at: g("Payment Verified At")?.start ?? null,
    payment_processing_exception: g("Payment Processing Exception") ?? false,
    published_price_per_student_idr: g("Published Price per Student (IDR)"),
    cancelled_by: enumVal(CANCELLED_BY_MAP, g("Cancelled By...")),
    cancellation_notes: g("Cancellation Notes [move to resources]"),
    player_academy_tier: upper(g("Player Academy Tier")),
    notion_page_id: npid,
    ...getIcon(page),
    created_at: g("Created time"),
    updated_at: g("Last edited time"),
    // resolved after upsert (need event ids)
    _npid: npid,
    _priceList: g("Published Price List")?.[0] ?? null,
    _parent: g("Parent Event")?.[0] ?? null,
  });

  // Junction capture (keyed by notion page id, resolved post-upsert)
  const push = (arr, ids) => ids?.length && arr.push([npid, ids]);
  push(links.people, rel(maps.personByPage, g("People")));
  push(links.coaches, rel(maps.personByPage, g("Coaches")));
  push(links.students, rel(maps.personByPage, g("Students")));
  push(links.organisations, rel(maps.orgByPage, g("Organisations")));
  push(links.areas, rel(maps.areaByPage, g("Areas")));
  push(links.responsible, rel(maps.personByUser, g("Responsible")));
  push(links.informed, rel(maps.personByUser, g("Informed")));
  push(links.verifiedBy, rel(maps.personByUser, g("Payment Verified By")));
  const par = g("Parent Event")?.[0];
  if (par) parents.push([npid, bare(par)]);
}

// ---------- Dry-run report ----------
const VALID_CODES = new Set(["pl", "ol", "hl", "pa", "ca", "ts", "mt", "pc", "pwc", "mwc", "bc", "btc", "pf", "la", "rtp", "cp"]);
const badCodes = Object.keys(stats.productPrefix).filter((c) => !VALID_CODES.has(c));
console.log("\nTitle prefixes:", JSON.stringify(stats.productPrefix));
console.log("Event types:", JSON.stringify(stats.eventTypes));
console.log("Bad prefixes (nulled):", badCodes.length ? badCodes : "none");
console.log("time_slot matched:", stats.slots, "/", rows.length);
console.log("Links:", Object.fromEntries(Object.entries(links).map(([k, v]) => [k, v.reduce((s, [, ids]) => s + ids.length, 0)])));
console.log("Parent links:", parents.length);
if (DRY_RUN) {
  console.log("\nSample row:", JSON.stringify(rows[0], null, 2).slice(0, 1200));
  process.exit(0);
}

// Null out invalid product codes
for (const r of rows) if (r.product_code && !VALID_CODES.has(r.product_code)) r.product_code = null;

// ---------- Upsert events ----------
const dbRows = rows.map(({ _npid, _priceList, _parent, ...r }) => r);
const CHUNK = 200;
const idByNpid = new Map();
let inserted = 0;
for (let i = 0; i < dbRows.length; i += CHUNK) {
  const { data, error } = await supabase
    .from("events")
    .upsert(dbRows.slice(i, i + CHUNK), { onConflict: "notion_page_id" })
    .select("id, notion_page_id");
  if (error) { console.error(`Upsert chunk ${i} failed:`, error.message); process.exit(1); }
  for (const d of data) idByNpid.set(d.notion_page_id, d.id);
  inserted += data.length;
}
console.log(`Upserted ${inserted} events`);

// ---------- Resolve FKs (parent_event_id, published_price_list_id) ----------
const fkUpdates = rows.filter((r) => r._parent || r._priceList);
let fkCount = 0;
for (let i = 0; i < fkUpdates.length; i += CHUNK) {
  const batch = fkUpdates.slice(i, i + CHUNK);
  for (const r of batch) {
    const patch = {};
    if (r._parent) { const p = idByNpid.get(bare(r._parent)); if (p) patch.parent_event_id = p; }
    if (r._priceList) { const p = maps.pricingByPage.get(bare(r._priceList)); if (p) patch.published_price_list_id = p; }
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("events").update(patch).eq("id", idByNpid.get(r._npid));
      if (!error) fkCount++;
    }
  }
}
console.log(`Resolved ${fkCount} parent/price-list links`);

// ---------- Junctions ----------
async function writeJunction(table, col, pairs) {
  const flat = [];
  for (const [npid, ids] of pairs) {
    const eventId = idByNpid.get(npid);
    if (eventId) for (const id of ids) flat.push({ event_id: eventId, [col]: id });
  }
  if (!flat.length) return 0;
  await supabase.from(table).delete().in("event_id", flat.map((f) => f.event_id));
  let n = 0;
  for (let i = 0; i < flat.length; i += CHUNK) {
    const { error } = await supabase.from(table).upsert(flat.slice(i, i + CHUNK), { ignoreDuplicates: true });
    if (error) { console.error(`${table} failed:`, error.message); break; }
    n += flat.slice(i, i + CHUNK).length;
  }
  console.log(`${table}: ${n} rows`);
  return n;
}

await writeJunction("event_people", "person_id", links.people);
await writeJunction("event_coaches", "person_id", links.coaches);
await writeJunction("event_students", "person_id", links.students);
await writeJunction("event_informed", "person_id", links.informed);
await writeJunction("event_responsible", "person_id", links.responsible);
await writeJunction("event_payment_verified_by", "person_id", links.verifiedBy);
await writeJunction("event_areas", "area_id", links.areas);
await writeJunction("event_organisations", "organisation_id", links.organisations);

console.log("\nDone.");
