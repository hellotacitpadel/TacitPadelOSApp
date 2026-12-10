// ============================================================
// Notion → Supabase people migration
// Reads TP: People (data source), upserts into public.people
// keyed on notion_page_id, and links Areas via people_areas.
//
// Usage:  node scripts/migrate-people.mjs [--dry-run]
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

const PEOPLE_DS = "261afdfb-c3c7-81f8-8cda-000ba9e72403"; // TP: People
const AREAS_DS = "261afdfb-c3c7-81b5-94ae-000b701183cd"; // TP: Areas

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
    case "date":
      return p.date?.start ?? null;
    case "multi_select":
      return p.multi_select.map((o) => o.name);
    case "people":
      return p.people.map((u) => u.id);
    case "relation":
      return p.relation.map((r) => r.id);
    case "formula":
      return p.formula?.string ?? p.formula?.number ?? p.formula?.boolean ?? null;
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

const [peoplePages, areaPages] = await Promise.all([
  queryAll(PEOPLE_DS),
  queryAll(AREAS_DS),
]);

// notion page id -> area name (TP: Areas title prop is "Name")
const areaNameByNotionId = new Map();
for (const p of areaPages) {
  const name = getText(prop(p, "Name")) || getText(prop(p, "Area"));
  if (name) areaNameByNotionId.set(p.id, name);
}
console.log(`Fetched ${peoplePages.length} people, ${areaPages.length} areas`);

const rows = [];
const personAreas = new Map(); // notion_page_id -> area names
const skipped = [];

for (const page of peoplePages) {
  const name = getText(prop(page, "Name"));
  if (!name) {
    skipped.push(page.id);
    continue;
  }

  const emailRaw = getText(prop(page, "Email"));

  // "First Last" -> first_name + last_name (last token wins)
  const parts = name.trim().split(/\s+/);
  const lastName = parts.length > 1 ? parts.pop() : null;
  const firstName = parts.join(" ");

  const areaIds = getText(prop(page, "Areas")) || [];
  const areaNames = areaIds
    .map((id) => areaNameByNotionId.get(id))
    .filter(Boolean);
  if (areaNames.length) personAreas.set(page.id, areaNames);

  rows.push({
    notion_page_id: page.id,
    first_name: firstName,
    last_name: lastName,
    aka: getText(prop(page, "AKA (also known as)")),
    status: snake(getText(prop(page, "Status"))) || "inbox",
    interests: getText(prop(page, "EOI"))?.length
      ? getText(prop(page, "EOI"))
      : null,
    languages: getText(prop(page, "Languages"))?.length
      ? getText(prop(page, "Languages"))
      : null,
    person_types: getText(prop(page, "Person Type"))?.length
      ? getText(prop(page, "Person Type"))
      : null,
    email: getText(prop(page, "Email")),
    phone: getText(prop(page, "Phone")),
    instagram: getText(prop(page, "Instagram")),
    dob: getText(prop(page, "DOB")),
    gender: getText(prop(page, "Gender")),
    medical: getText(prop(page, "Medical")),
    tshirt_size: getText(prop(page, "T-Shirt Size")),
    tribe_number: getText(prop(page, "Tribe Number")),
    joined_tacit_tribe: getText(prop(page, "Joined Tacit Tribe")),
    additional_information: getText(prop(page, "Additional Information")),
    title_role: getText(prop(page, "Title/Role")),
    coach_level: snake(getText(prop(page, "Coach Level"))),
    preferred_communication: getText(prop(page, "Preferred Communication")),
    ai_role_on_panel: getText(prop(page, "AI: Role On Panel")),
    ai_expertise: getText(prop(page, "AI: Expertise")),
    ai_known_for: getText(prop(page, "AI: Known For")),
    ai_panel_use_case: getText(prop(page, "AI: Panel Use Case")),
    ai_personality_lens: getText(prop(page, "AI: Personality Lens")),
    notion_user_id: (getText(prop(page, "Notion User")) || [])[0] ?? null,
    created_at: page.created_time,
    updated_at: page.last_edited_time,
  });
}

console.log(`Prepared ${rows.length} rows (${skipped.length} skipped — no name)`);

// Dedupe emails — people_email_unique requires uniqueness; when multiple
// Notion rows share an email the first keeps it, later rows get a note.
const seenEmails = new Set();
let dupCount = 0;
for (const r of rows) {
  if (!r.email) continue;
  r.email = r.email.trim().toLowerCase();
  if (seenEmails.has(r.email)) {
    const note = `[Notion email: ${r.email}]`;
    r.additional_information = r.additional_information
      ? `${r.additional_information}\n${note}`
      : note;
    r.email = null;
    dupCount++;
  } else {
    seenEmails.add(r.email);
  }
}
if (dupCount)
  console.log(`Deduped ${dupCount} shared email(s) -> kept in additional_information`);

if (DRY_RUN) {
  console.log("DRY RUN — sample row:");
  console.log(JSON.stringify(rows.find((r) => r.email) || rows[0], null, 2));
  process.exit(0);
}

// Idempotent import without needing a unique constraint:
// fetch existing notion_page_ids, split into updates vs inserts.
// PostgREST caps responses (default 1000 rows) — paginate explicitly
const existing = [];
for (let from = 0; ; from += 1000) {
  const { data: batch, error: existErr } = await supabase
    .from("people")
    .select("id, notion_page_id, email")
    .range(from, from + 999);
  if (existErr) throw existErr;
  existing.push(...batch);
  if (batch.length < 1000) break;
}
const idByNotionId = new Map(
  existing.filter((r) => r.notion_page_id).map((r) => [r.notion_page_id, r.id])
);

// Merge auth-linked rows (created by signup, no notion_page_id) whose email
// matches a Notion row — adopt that row so they become one record.
const unlinkedByEmail = new Map(
  existing
    .filter((r) => !r.notion_page_id && r.email)
    .map((r) => [r.email.toLowerCase(), r.id])
);
let merged = 0;
for (const r of rows) {
  if (r.email && unlinkedByEmail.has(r.email) && !idByNotionId.has(r.notion_page_id)) {
    idByNotionId.set(r.notion_page_id, unlinkedByEmail.get(r.email));
    merged++;
  }
}
if (merged) console.log(`Merging into ${merged} existing auth-linked row(s)`);

const updates = rows
  .filter((r) => idByNotionId.has(r.notion_page_id))
  .map((r) => ({ id: idByNotionId.get(r.notion_page_id), ...r }));
const inserts = rows.filter((r) => !idByNotionId.has(r.notion_page_id));

if (updates.length) {
  const { error } = await supabase
    .from("people")
    .upsert(updates, { onConflict: "id" });
  if (error) throw error;
}
let upserted;
if (inserts.length) {
  const { data, error } = await supabase
    .from("people")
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
console.log(`Imported ${upserted.length} people (${inserts.length} new, ${updates.length} updated)`);

const personIdByNotionId = new Map(
  upserted.map((r) => [r.notion_page_id, r.id])
);

// Resolve area names -> areas table ids (upsert by unique name)
const allAreaNames = [...new Set([...personAreas.values()].flat())];
let areaIdByName = new Map();
if (allAreaNames.length) {
  const { data: areas, error: areaErr } = await supabase
    .from("areas")
    .upsert(allAreaNames.map((name) => ({ name })), { onConflict: "name" })
    .select("id, name");
  if (areaErr) throw areaErr;
  areaIdByName = new Map(areas.map((a) => [a.name, a.id]));
}

// Rebuild people_areas junction rows
const junctionRows = [];
for (const [notionId, names] of personAreas) {
  const personId = personIdByNotionId.get(notionId);
  for (const name of names) {
    const areaId = areaIdByName.get(name);
    if (personId && areaId)
      junctionRows.push({ person_id: personId, area_id: areaId });
  }
}
if (junctionRows.length) {
  const personIds = [...new Set(junctionRows.map((j) => j.person_id))];
  // Chunk — large .in() lists blow past Supabase's request-size limit
  const chunk = (arr, n) =>
    Array.from({ length: Math.ceil(arr.length / n) }, (_, i) =>
      arr.slice(i * n, i * n + n)
    );
  for (const ids of chunk(personIds, 100)) {
    const { error: delErr } = await supabase
      .from("people_areas")
      .delete()
      .in("person_id", ids);
    if (delErr) throw delErr;
  }
  for (const batch of chunk(junctionRows, 500)) {
    const { error: insErr } = await supabase
      .from("people_areas")
      .insert(batch);
    if (insErr) throw insErr;
  }
}
console.log(`Linked ${junctionRows.length} people_areas rows`);
console.log("Done.");
