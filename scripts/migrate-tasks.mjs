#!/usr/bin/env node
// Notion → Supabase tasks migration
// Reads TP: Tasks (data source), upserts into public.tasks + junction tables
// Requires: NOTION_API_TOKEN, SUPABASE_URL, SUPABASE_SECRET_KEY in .env
// Usage:  node scripts/migrate-tasks.mjs [--dry-run]

import "dotenv/config";
import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const TASKS_DS = "261afdfb-c3c7-8138-abaa-000b0706f18b";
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
  const [people, orgs, areas, events, sales, areaPages] = await Promise.all([
    fetchAllRows("people", "id, notion_page_id, notion_user_id"),
    fetchAllRows("organisations", "id, notion_page_id"),
    fetchAllRows("areas", "id, name"),
    fetchAllRows("events", "id, notion_page_id"),
    fetchAllRows("sales", "id, notion_page_id"),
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
    eventByPage: new Map(events.filter((e) => e.notion_page_id).map((e) => [e.notion_page_id.replace(/-/g, ""), e.id])),
    saleByPage: new Map(sales.filter((s) => s.notion_page_id).map((s) => [s.notion_page_id.replace(/-/g, ""), s.id])),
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

// ---------- Enum maps ----------
const STATUS_MAP = {
  inbox: "inbox",
  "not started": "not_started",
  parked: "parked",
  awaiting: "awaiting",
  paused: "paused",
  "in progress": "in_progress",
  review: "review",
  done: "done",
  cancelled: "cancelled",
  failed: "failed",
};
const KIND_MAP = {
  task: "task",
  "sub task": "sub_task",
  "change request": "change_request",
  "ops shift": "ops_shift",
};
const PRIORITY_MAP = { high: "high", medium: "medium", low: "low" };
const GROUP_MAP = {
  storage: "storage", activities: "activities", knowledge: "knowledge",
  tagging: "tagging", build: "build", ai: "ai", sv: "sv",
};
const enumVal = (map, v) => (v ? map[v.toLowerCase()] ?? null : null);

// ---------- Main ----------
console.log(DRY_RUN ? "DRY RUN — no writes\n" : "LIVE RUN\n");
const pages = await fetchAllPages(TASKS_DS);
console.log(`Fetched ${pages.length} tasks from TP: Tasks`);
const maps = await loadMaps();

const rows = [];
const links = {
  people: [], events: [], areas: [], organisations: [], sales: [],
  responsible: [], informed: [], fao: [], verifiers: [], authors: [],
};
const parents = []; // [notion_page_id, parent_notion_page_id]
const stats = { unresolved: {}, skippedRelations: { projects: 0, resources: 0 } };

for (const page of pages) {
  const g = (n) => getText(prop(page, n));
  const title = g("Task");
  if (!title) { stats.unresolved.noTitle = (stats.unresolved.noTitle ?? 0) + 1; continue; }

  const npid = bare(page.id);
  rows.push({
    title,
    status: enumVal(STATUS_MAP, g("Status")) ?? "inbox",
    task_type: enumVal(KIND_MAP, g("Task Type")),
    priority: enumVal(PRIORITY_MAP, g("Priority")),
    db_group: enumVal(GROUP_MAP, g("Database Group")),
    scheduled: g("Scheduled")?.start ?? null,
    deadline: g("Deadline")?.start ?? null,
    completed: g("Completed")?.start ?? null,
    deadline_status: g("Deadline Status"),
    staleness: g("Staleness"),
    min_access: g("Min. Access"),
    created_by_name: prop(page, "Created by")?.created_by?.name ?? null,
    edited_by_name: prop(page, "Last edited by")?.last_edited_by?.name ?? null,
    notion_page_id: npid,
    ...getIcon(page),
    created_at: g("Created time"),
    updated_at: g("Last edited time"),
    _npid: npid,
    _parent: g("Parent Task")?.[0] ?? null,
  });

  const push = (arr, ids) => ids?.length && arr.push([npid, ids]);
  push(links.people, rel(maps.personByPage, g("People")));
  push(links.events, rel(maps.eventByPage, g("Events")));
  push(links.areas, rel(maps.areaByPage, g("Areas")));
  push(links.organisations, rel(maps.orgByPage, g("Organisations")));
  push(links.sales, rel(maps.saleByPage, g("Sales")));
  push(links.responsible, rel(maps.personByUser, g("Responsible")));
  push(links.informed, rel(maps.personByUser, g("Informed")));
  push(links.fao, rel(maps.personByUser, g("FAO")));
  push(links.verifiers, rel(maps.personByUser, g("Verifiers")));
  push(links.authors, rel(maps.personByUser, g("Author")));
  stats.skippedRelations.projects += g("Projects")?.length ?? 0;
  stats.skippedRelations.resources += g("Resources")?.length ?? 0;
  const par = g("Parent Task")?.[0];
  if (par) parents.push([npid, bare(par)]);
}

// ---------- Dry-run report ----------
console.log(
  "Links:",
  Object.fromEntries(Object.entries(links).map(([k, v]) => [k, v.reduce((s, [, ids]) => s + ids.length, 0)]))
);
console.log("Parent links:", parents.length);
console.log("Skipped (unmigrated DBs):", stats.skippedRelations);
if (DRY_RUN) {
  console.log("\nSample row:", JSON.stringify(rows[0], null, 2).slice(0, 1200));
  process.exit(0);
}

// ---------- Upsert tasks ----------
const dbRows = rows.map(({ _npid, _parent, ...r }) => r);
const CHUNK = 200;
const idByNpid = new Map();
let inserted = 0;
for (let i = 0; i < dbRows.length; i += CHUNK) {
  const { data, error } = await supabase
    .from("tasks")
    .upsert(dbRows.slice(i, i + CHUNK), { onConflict: "notion_page_id" })
    .select("id, notion_page_id");
  if (error) { console.error(`Upsert chunk ${i} failed:`, error.message); process.exit(1); }
  for (const d of data) idByNpid.set(d.notion_page_id, d.id);
  inserted += data.length;
}
console.log(`Upserted ${inserted} tasks`);

// ---------- Resolve parent_task_id ----------
let fkCount = 0;
for (const [npid, parNpid] of parents) {
  const taskId = idByNpid.get(npid);
  const parentId = idByNpid.get(parNpid);
  if (taskId && parentId) {
    const { error } = await supabase.from("tasks").update({ parent_task_id: parentId }).eq("id", taskId);
    if (!error) fkCount++;
  }
}
console.log(`Resolved ${fkCount} parent task links`);

// ---------- Junctions ----------
async function writeJunction(table, targetCol, pairs) {
  const flat = [];
  for (const [npid, ids] of pairs) {
    const taskId = idByNpid.get(npid);
    if (taskId) for (const id of ids) flat.push({ task_id: taskId, [targetCol]: id });
  }
  if (!flat.length) return 0;
  await supabase.from(table).delete().in("task_id", flat.map((f) => f.task_id));
  let n = 0;
  for (let i = 0; i < flat.length; i += CHUNK) {
    const { error } = await supabase.from(table).upsert(flat.slice(i, i + CHUNK), { ignoreDuplicates: true });
    if (error) { console.error(`${table} failed:`, error.message); break; }
    n += flat.slice(i, i + CHUNK).length;
  }
  console.log(`${table}: ${n} rows`);
  return n;
}

await writeJunction("task_people", "person_id", links.people);
await writeJunction("task_events", "event_id", links.events);
await writeJunction("task_areas", "area_id", links.areas);
await writeJunction("task_organisations", "organisation_id", links.organisations);
await writeJunction("task_sales", "sale_id", links.sales);
await writeJunction("task_responsible", "person_id", links.responsible);
await writeJunction("task_informed", "person_id", links.informed);
await writeJunction("task_fao", "person_id", links.fao);
await writeJunction("task_verifiers", "person_id", links.verifiers);
await writeJunction("task_authors", "person_id", links.authors);

console.log("\nDone.");
