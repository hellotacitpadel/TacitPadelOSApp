#!/usr/bin/env node
// Notion → Supabase employees migration
// Reads TP: Human Resources, splits into public.employee_profiles
// (Coach/Operations/untyped rows) + public.employee_payments
// (Payroll/Dividend Split rows).
// Requires: NOTION_API_TOKEN, SUPABASE_URL, SUPABASE_SECRET_KEY in .env
// Usage:  node scripts/migrate-employees.mjs [--dry-run]

import "dotenv/config";
import { Client } from "@notionhq/client";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const HR_DS = "2c3afdfb-c3c7-8190-b5b8-000b10dabf36"; // TP: Human Resources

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
    case "files":
      return p.files.map((f) => ({ name: f.name, url: f[f.type]?.url ?? null }));
    case "rollup": {
      const r = p.rollup;
      if (r.type === "array") {
        const first = r.array[0];
        if (!first) return null;
        if (first.type === "rich_text") return first.rich_text.map((t) => t.plain_text).join("") || null;
        if (first.type === "title") return first.title.map((t) => t.plain_text).join("") || null;
        if (first.type === "select") return first.select?.name ?? null;
        if (first.type === "number") return first.number;
        return null;
      }
      if (r.type === "number") return r.number;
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

const ROLE = { coach: "coach", operations: "staff" }; // Notion "Operations" type → staff
const KIND = { payroll: "payroll", "dividend split": "dividend_split" };
const enumVal = (map, v) => (v ? map[v.toLowerCase()] ?? null : null);
const bare = (id) => id?.replace(/-/g, "");
const pctFromSelect = (v) => (v ? parseFloat(v.replace("%", "")) / 100 : null); // "30%" → 0.30

const DOCS = {
  "KTP": "ktp",
  "NPWP": "npwp",
  "Passport": "passport",
  "Kartu Keluarga": "kartu_keluarga",
  "BPJS Kesehatan": "bpjs_kesehatan",
  "BPJS Ketenagakerjaan": "bpjs_ketenagakerjaan",
};

const getIcon = (page) => {
  const ic = page.icon;
  if (ic?.type === "emoji") return { icon_name: ic.emoji, icon_color: null };
  if (ic?.type === "icon") return { icon_name: ic.icon.name, icon_color: ic.icon.color ?? null };
  if (ic?.type === "external" || ic?.type === "file") return { icon_name: ic[ic.type]?.url ?? null, icon_color: null };
  return { icon_name: null, icon_color: null };
};

// ---------- Load Supabase lookup maps ----------
async function loadMaps() {
  const [people, ledger] = await Promise.all([
    fetchAllRows("people", "id, notion_page_id"),
    fetchAllRows("ledger", "id, notion_page_id"),
  ]);
  const byPage = (rows) =>
    new Map(rows.filter((r) => r.notion_page_id).map((r) => [bare(r.notion_page_id), r.id]));
  return { personByPage: byPage(people), ledgerByPage: byPage(ledger) };
}

// ---------- Main ----------
console.log(DRY_RUN ? "DRY RUN — no writes\n" : "LIVE RUN\n");
const pages = await fetchAllPages(HR_DS);
console.log(`Fetched ${pages.length} rows from TP: Human Resources`);
const maps = await loadMaps();

const profiles = [];
const payments = [];
const stats = { roles: {}, kinds: {}, unlinkedProfiles: [], unlinkedLedger: 0, missingProfileLink: [] };

for (const page of pages) {
  const g = (n) => getText(prop(page, n));
  const name = g("Name");
  if (!name) continue;
  const npid = bare(page.id);
  const hrType = g("HR Type");
  const kind = enumVal(KIND, hrType);
  const personIds = g("People") ?? [];
  const personId = maps.personByPage.get(bare(personIds[0]));

  if (kind) {
    // ---- payment row ----
    const profileIds = (g("Profile") ?? []).map(bare);
    const ledgerIds = g("Balance Sheet") ?? [];
    const ledgerId = maps.ledgerByPage.get(bare(ledgerIds[0]));
    if (ledgerIds.length && !ledgerId) stats.unlinkedLedger++;
    if (!profileIds.length) stats.missingProfileLink.push(name);

    payments.push({
      name,
      kind,
      pay_period: g("Pay Period")?.start ?? null,
      amount_idr: g("Amount (IDR)"),
      dividend_split_pct: g("Dividend Split %"),
      title_role: g("Title/Role"),
      _profileNpid: profileIds[0] ?? null,   // resolved after profiles upsert
      _personNpid: personIds[0] ? bare(personIds[0]) : null,
      ledger_id: ledgerId ?? null,
      notion_page_id: npid,
      ...getIcon(page),
      created_at: g("Created time"),
      updated_at: g("Last edited time"),
    });
    stats.kinds[hrType] = (stats.kinds[hrType] ?? 0) + 1;
  } else {
    // ---- profile row ----
    const documents = {};
    for (const [propName, key] of Object.entries(DOCS)) {
      const files = g(propName);
      if (files?.length) documents[key] = files;
    }
    if (!personId) stats.unlinkedProfiles.push(name);

    profiles.push({
      name,
      employee_role: enumVal(ROLE, hrType),
      person_id: personId ?? null,
      join_date: g("Join Date")?.start ?? null,
      title_role: g("Title/Role"),
      coach_level_label: g("Coach Level"),
      coaching_band_pct: pctFromSelect(g("Coaching Band %")),
      pl_pct: g("PL %"),
      pa_pct: g("PA %"),
      ca_pct: g("CA %"),
      dividend_split_pct: g("Dividend Split %"),
      marital_status: g("Marital Status"),
      number_of_dependants: g("Number of Dependants"),
      bank: g("Bank"),
      bank_account_number: g("Bank Account Number"),
      documents: Object.keys(documents).length ? documents : null,
      _personNpid: personIds[0] ? bare(personIds[0]) : null,
      notion_page_id: npid,
      ...getIcon(page),
      created_at: g("Created time"),
      updated_at: g("Last edited time"),
    });
    stats.roles[hrType ?? "(none)"] = (stats.roles[hrType ?? "(none)"] ?? 0) + 1;
  }
}

console.log("\nProfiles:", profiles.length, "| by role:", JSON.stringify(stats.roles));
console.log("Payments:", payments.length, "| by kind:", JSON.stringify(stats.kinds));
console.log("Profiles without people link:", stats.unlinkedProfiles);
console.log("Payments missing Profile relation:", stats.missingProfileLink);
console.log("Payments with unresolved Balance Sheet link:", stats.unlinkedLedger);

if (DRY_RUN) {
  console.log("\nSample profile:", JSON.stringify(profiles[0], null, 2));
  console.log("\nSample payment:", JSON.stringify(payments[0], null, 2));
  process.exit(0);
}

// ---------- Upsert profiles ----------
const profileIdByNpid = new Map();
for (const p of profiles) { delete p._personNpid; }
{
  const { data, error } = await supabase
    .from("employee_profiles")
    .upsert(profiles, { onConflict: "notion_page_id" })
    .select("id, notion_page_id");
  if (error) { console.error("Profiles upsert failed:", error.message); process.exit(1); }
  for (const d of data) profileIdByNpid.set(d.notion_page_id, d.id);
}
console.log(`\nUpserted ${profileIdByNpid.size} employee_profiles`);

// ---------- Upsert payments ----------
// person_id resolves through the profile's People link when the payment
// row doesn't carry its own People relation (Notion leaves it empty there).
const personIdByProfileNpid = new Map();
for (const page of pages) {
  const t = getText(prop(page, "HR Type"));
  if (enumVal(KIND, t)) continue;
  const personIds = getText(prop(page, "People")) ?? [];
  personIdByProfileNpid.set(bare(page.id), personIds[0] ? maps.personByPage.get(bare(personIds[0])) : null);
}

const paymentRows = payments.map(({ _profileNpid, _personNpid, ...p }) => {
  const profileNpid = _profileNpid;
  return {
    ...p,
    employee_profile_id: profileNpid ? profileIdByNpid.get(profileNpid) ?? null : null,
    person_id: _personNpid
      ? maps.personByPage.get(_personNpid) ?? null
      : profileNpid ? personIdByProfileNpid.get(profileNpid) ?? null : null,
  };
});

const CHUNK = 150;
let upserted = 0;
for (let i = 0; i < paymentRows.length; i += CHUNK) {
  const { data, error } = await supabase
    .from("employee_payments")
    .upsert(paymentRows.slice(i, i + CHUNK), { onConflict: "notion_page_id" })
    .select("id");
  if (error) { console.error("Payments upsert failed:", error.message); process.exit(1); }
  upserted += data.length;
}
console.log(`Upserted ${upserted} employee_payments`);

console.log("\nDone.");
