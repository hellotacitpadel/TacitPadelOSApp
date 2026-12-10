// ============================================================
// Notion → Supabase organisations migration
// Reads TP: Organisations (data source), upserts into
// public.organisations keyed on notion_page_id, links Areas
// via organisation_areas, resolves parent organisations,
// and packs the per-product revenue-share props into jsonb.
//
// Usage:  node scripts/migrate-organisations.mjs [--dry-run]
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

const ORG_DS = "261afdfb-c3c7-815c-9365-000bb92cc4a3"; // TP: Organisations
const AREAS_DS = "261afdfb-c3c7-81b5-94ae-000b701183cd"; // TP: Areas

// Product codes with "XX: Combined"/"XX: Tacit %"/"XX: Club %"/"XX: Third Party %" props
const PRODUCT_CODES = [
  "MC", "BC", "OL", "CA", "MT", "PL", "HL", "PA", "TS", "CL", "LA", "PC",
];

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
    case "email":
      return p.email;
    case "phone_number":
      return p.phone_number;
    case "url":
      return p.url;
    case "select":
      return p.select?.name ?? null;
    case "status":
      return p.status?.name ?? null;
    case "number":
      return p.number;
    case "checkbox":
      return p.checkbox;
    case "date":
      return p.date?.start ?? null;
    case "multi_select":
      return p.multi_select.map((o) => o.name);
    case "relation":
      return p.relation.map((r) => r.id);
    case "place":
      return p.place && Object.values(p.place).some((v) => v !== null)
        ? p.place
        : null;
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

const [orgPages, areaPages] = await Promise.all([
  queryAll(ORG_DS),
  queryAll(AREAS_DS),
]);

const areaNameByNotionId = new Map();
for (const p of areaPages) {
  const name = getText(prop(p, "Name")) || getText(prop(p, "Area"));
  if (name) areaNameByNotionId.set(p.id, name);
}
console.log(`Fetched ${orgPages.length} organisations, ${areaPages.length} areas`);

const rows = [];
const orgAreas = new Map(); // notion_page_id -> area names
const orgParents = new Map(); // notion_page_id -> parent notion_page_id
const skipped = [];

for (const page of orgPages) {
  const name = getText(prop(page, "Organisation"));
  if (!name) {
    skipped.push(page.id);
    continue;
  }

  // Revenue share per product code — only emit codes with any value set
  const revenueShare = {};
  for (const code of PRODUCT_CODES) {
    const entry = {
      combined: getText(prop(page, `${code}: Combined`)) || undefined,
      tacit: getText(prop(page, `${code}: Tacit %`)) ?? undefined,
      club: getText(prop(page, `${code}: Club %`)) ?? undefined,
      third_party: getText(prop(page, `${code}: Third Party %`)) ?? undefined,
    };
    if (Object.values(entry).some((v) => v !== undefined)) {
      revenueShare[code.toLowerCase()] = entry;
    }
  }

  const areaIds = getText(prop(page, "Areas")) || [];
  const areaNames = areaIds
    .map((id) => areaNameByNotionId.get(id))
    .filter(Boolean);
  if (areaNames.length) orgAreas.set(page.id, areaNames);

  const parentIds = getText(prop(page, "Parent Organisation")) || [];
  if (parentIds.length) orgParents.set(page.id, parentIds[0]);

  rows.push({
    notion_page_id: page.id,
    name,
    status: snake(getText(prop(page, "Status"))) || "inbox",
    tacit_club: getText(prop(page, "Tacit Club")) || false,
    email: getText(prop(page, "Email")),
    phone: getText(prop(page, "Phone")),
    instagram: getText(prop(page, "IG")),
    website: getText(prop(page, "Website")),
    booking_platform_url: getText(prop(page, "Booking Platform (URL)")),
    address: getText(prop(page, "Address")),
    place: getText(prop(page, "Place")),
    neighbourhoods: getText(prop(page, "Neighbourhood (Jakarta only)"))?.length
      ? getText(prop(page, "Neighbourhood (Jakarta only)"))
      : null,
    business_hours: getText(prop(page, "Business Hours")),
    court_details: getText(prop(page, "Court Details")),
    booking_platforms: getText(prop(page, "Booking Platform"))?.length
      ? getText(prop(page, "Booking Platform"))
      : null,
    revenue_share: Object.keys(revenueShare).length ? revenueShare : null,
    court_rate_standard_idr: getText(prop(page, "Court Rate Standard (IDR)")),
    created_at: page.created_time,
    updated_at: page.last_edited_time,
  });
}

console.log(`Prepared ${rows.length} rows (${skipped.length} skipped — no name)`);

if (DRY_RUN) {
  console.log("DRY RUN — sample row:");
  console.log(
    JSON.stringify(
      rows.find((r) => r.revenue_share) || rows[0],
      null,
      2
    )
  );
  console.log(
    `Orgs with areas: ${orgAreas.size}, with parents: ${orgParents.size}`
  );
  process.exit(0);
}

// Idempotent import: fetch existing notion_page_ids, split updates vs inserts.
// PostgREST caps responses — paginate explicitly.
const existing = [];
for (let from = 0; ; from += 1000) {
  const { data: batch, error: existErr } = await supabase
    .from("organisations")
    .select("id, notion_page_id")
    .range(from, from + 999);
  if (existErr) throw existErr;
  existing.push(...batch);
  if (batch.length < 1000) break;
}
const idByNotionId = new Map(
  existing.filter((r) => r.notion_page_id).map((r) => [r.notion_page_id, r.id])
);

const updates = rows
  .filter((r) => idByNotionId.has(r.notion_page_id))
  .map((r) => ({ id: idByNotionId.get(r.notion_page_id), ...r }));
const inserts = rows.filter((r) => !idByNotionId.has(r.notion_page_id));

if (updates.length) {
  const { error } = await supabase
    .from("organisations")
    .upsert(updates, { onConflict: "id" });
  if (error) throw error;
}
let upserted;
if (inserts.length) {
  const { data, error } = await supabase
    .from("organisations")
    .insert(inserts)
    .select("id, notion_page_id");
  if (error) throw error;
  upserted = [
    ...updates.map((u) => ({ id: u.id, notion_page_id: u.notion_page_id })),
    ...data,
  ];
} else {
  upserted = updates.map((u) => ({
    id: u.id,
    notion_page_id: u.notion_page_id,
  }));
}
console.log(
  `Imported ${upserted.length} organisations (${inserts.length} new, ${updates.length} updated)`
);

const orgIdByNotionId = new Map(
  upserted.map((r) => [r.notion_page_id, r.id])
);

// Resolve parent organisations (self-FK) in a second pass
let linked = 0;
for (const [notionId, parentNotionId] of orgParents) {
  const orgId = orgIdByNotionId.get(notionId);
  const parentId = orgIdByNotionId.get(parentNotionId);
  if (!orgId) continue;
  const { error } = await supabase
    .from("organisations")
    .update({ parent_organisation_id: parentId ?? null })
    .eq("id", orgId);
  if (error) throw error;
  if (parentId) linked++;
}
console.log(`Linked ${linked} parent organisations`);

// Resolve area names -> areas table ids (upsert by unique name)
const allAreaNames = [...new Set([...orgAreas.values()].flat())];
let areaIdByName = new Map();
if (allAreaNames.length) {
  const { data: areas, error: areaErr } = await supabase
    .from("areas")
    .upsert(allAreaNames.map((name) => ({ name })), { onConflict: "name" })
    .select("id, name");
  if (areaErr) throw areaErr;
  areaIdByName = new Map(areas.map((a) => [a.name, a.id]));
}

// Rebuild organisation_areas junction rows
const junctionRows = [];
for (const [notionId, names] of orgAreas) {
  const orgId = orgIdByNotionId.get(notionId);
  for (const name of names) {
    const areaId = areaIdByName.get(name);
    if (orgId && areaId)
      junctionRows.push({ organisation_id: orgId, area_id: areaId });
  }
}
if (junctionRows.length) {
  const orgIds = [...new Set(junctionRows.map((j) => j.organisation_id))];
  const chunk = (arr, n) =>
    Array.from({ length: Math.ceil(arr.length / n) }, (_, i) =>
      arr.slice(i * n, i * n + n)
    );
  for (const ids of chunk(orgIds, 100)) {
    const { error: delErr } = await supabase
      .from("organisation_areas")
      .delete()
      .in("organisation_id", ids);
    if (delErr) throw delErr;
  }
  for (const batch of chunk(junctionRows, 500)) {
    const { error: insErr } = await supabase
      .from("organisation_areas")
      .insert(batch);
    if (insErr) throw insErr;
  }
}
console.log(`Linked ${junctionRows.length} organisation_areas rows`);
console.log("Done.");
