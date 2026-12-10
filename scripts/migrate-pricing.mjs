// ============================================================
// Notion → Supabase pricing migration
// Reads TP: Pricing (data source), upserts into public.pricing
// keyed on notion_page_id, unpacks the 27 "(IDR PP)" number
// props into pricing_items, and resolves the Parent item
// version chain.
//
// Usage:  node scripts/migrate-pricing.mjs [--dry-run]
// ============================================================

import "dotenv/config";
import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");

const notion = new Client({ auth: process.env.NOTION_API_TOKEN });
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);

const PRICING_DS = "4baafdfb-c3c7-820b-b36b-07519bd502aa"; // TP: Pricing

// "Match with Coach X (IDR PP)" suffix → product key
const MATCH_LEVELS = {
  HC: "head_coach",
  SC: "senior_coach",
  Coach: "coach",
  Instructor: "instructor",
};

// "Coach 1:2 (IDR PP)" -> coach_1_2; "Match with Coach SC" -> match_senior_coach
function productKey(propName) {
  const name = propName.replace(/\s*\(IDR PP\)\s*$/, "");
  const match = name.match(/^Match with Coach (\w+)$/);
  if (match) return `match_${MATCH_LEVELS[match[1]] ?? match[1].toLowerCase()}`;
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

// ---------- property extractors ----------

const rt = (arr) => (arr || []).map((t) => t.plain_text).join("").trim() || null;

function prop(page, name) {
  return page.properties[name];
}

function getText(p) {
  if (!p) return null;
  switch (p.type) {
    case "title":
      return rt(p.title);
    case "rich_text":
      return rt(p.rich_text);
    case "select":
      return p.select?.name ?? null;
    case "number":
      return p.number;
    case "date":
      return p.date ?? null;
    case "relation":
      return p.relation.map((r) => r.id);
    case "people":
      return p.people.map((u) => u.name).filter(Boolean);
    default:
      return null;
  }
}

const snake = (s) =>
  s
    ? s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")
    : null;

// ---------- notion fetch ----------

async function queryAll(dataSourceId) {
  const pages = [];
  let cursor;
  do {
    const res = await notion.dataSources.query({
      data_source_id: dataSourceId,
      page_size: 100,
      start_cursor: cursor,
    });
    pages.push(...res.results);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return pages;
}

// ---------- main ----------

const pages = await queryAll(PRICING_DS);
console.log(`Fetched ${pages.length} pricing frameworks`);

const rows = [];
const itemsByNotionId = new Map(); // notion_page_id -> [{product, price_idr}]
const parentByNotionId = new Map(); // notion_page_id -> parent notion_page_id

for (const page of pages) {
  const period = getText(prop(page, "Period"));
  if (!period) continue;

  const effective = getText(prop(page, "Effective Period"));
  // Some frameworks store the cutoff in `start` with no `end` while the
  // title says "through/until" — treat that date as the end.
  let effectiveStart = effective?.start ?? null;
  let effectiveEnd = effective?.end ?? null;
  if (effectiveStart && !effectiveEnd && /through|until/i.test(period)) {
    effectiveEnd = effectiveStart;
    effectiveStart = null;
  }
  const items = [];
  for (const [name, p] of Object.entries(page.properties)) {
    if (p.type === "number" && name.endsWith("(IDR PP)") && p.number != null) {
      items.push({ product: productKey(name), price_idr: p.number });
    }
  }
  itemsByNotionId.set(page.id, items);

  const parentIds = getText(prop(page, "Parent item")) || [];
  if (parentIds.length) parentByNotionId.set(page.id, parentIds[0]);

  rows.push({
    notion_page_id: page.id,
    period,
    status: snake(getText(prop(page, "Status"))) || "draft",
    effective_start: effectiveStart,
    effective_end: effectiveEnd,
    approved_at: getText(prop(page, "Approved At"))?.start ?? null,
    approved_by: getText(prop(page, "Approved By"))?.length
      ? getText(prop(page, "Approved By"))
      : null,
    change_note: getText(prop(page, "Change Note")),
    framework_version: getText(prop(page, "Framework Version")),
    created_at: page.created_time,
    updated_at: page.last_edited_time,
  });
}

console.log(`Prepared ${rows.length} frameworks`);
for (const r of rows) {
  console.log(
    `  ${r.period} — ${r.status}, ${itemsByNotionId.get(r.notion_page_id).length} prices, ${r.framework_version ?? "no version"}`
  );
}

if (DRY_RUN) {
  console.log("DRY RUN — sample items:");
  console.log(JSON.stringify([...itemsByNotionId.values()][0]?.slice(0, 5), null, 2));
  process.exit(0);
}

// Idempotent import keyed on notion_page_id
const { data: existing, error: existErr } = await supabase
  .from("pricing")
  .select("id, notion_page_id");
if (existErr) throw existErr;
const idByNotionId = new Map(
  (existing ?? []).filter((r) => r.notion_page_id).map((r) => [r.notion_page_id, r.id])
);

const updates = rows
  .filter((r) => idByNotionId.has(r.notion_page_id))
  .map((r) => ({ id: idByNotionId.get(r.notion_page_id), ...r }));
const inserts = rows.filter((r) => !idByNotionId.has(r.notion_page_id));

if (updates.length) {
  const { error } = await supabase
    .from("pricing")
    .upsert(updates, { onConflict: "id" });
  if (error) throw error;
}
let upserted;
if (inserts.length) {
  const { data, error } = await supabase
    .from("pricing")
    .insert(inserts)
    .select("id, notion_page_id");
  if (error) throw error;
  upserted = [
    ...updates.map((u) => ({ id: u.id, notion_page_id: u.notion_page_id })),
    ...data,
  ];
} else {
  upserted = updates.map((u) => ({ id: u.id, notion_page_id: u.notion_page_id }));
}
console.log(`Imported ${upserted.length} frameworks (${inserts.length} new, ${updates.length} updated)`);

const pricingIdByNotionId = new Map(
  upserted.map((r) => [r.notion_page_id, r.id])
);

// Rebuild pricing_items (delete + insert per framework)
for (const [notionId, items] of itemsByNotionId) {
  const pricingId = pricingIdByNotionId.get(notionId);
  if (!pricingId) continue;
  const { error: delErr } = await supabase
    .from("pricing_items")
    .delete()
    .eq("pricing_id", pricingId);
  if (delErr) throw delErr;
  if (items.length) {
    const { error: insErr } = await supabase
      .from("pricing_items")
      .insert(items.map((i) => ({ pricing_id: pricingId, ...i })));
    if (insErr) throw insErr;
  }
}
const totalItems = [...itemsByNotionId.values()].reduce((n, i) => n + i.length, 0);
console.log(`Linked ${totalItems} pricing_items rows`);

// Resolve Parent item version chain
let linked = 0;
for (const [notionId, parentNotionId] of parentByNotionId) {
  const pricingId = pricingIdByNotionId.get(notionId);
  const parentId = pricingIdByNotionId.get(parentNotionId);
  if (!pricingId) continue;
  const { error } = await supabase
    .from("pricing")
    .update({ parent_pricing_id: parentId ?? null })
    .eq("id", pricingId);
  if (error) throw error;
  if (parentId) linked++;
}
console.log(`Linked ${linked} parent versions`);
console.log("Done.");
