#!/usr/bin/env node
// Backfill clubs + courts from events.court_name
// Parses "<acronym> · <court>" labels, creates club/court rows,
// links clubs -> organisations, sets events.court_id + event_clubs
// Usage:  node scripts/backfill-courts.mjs [--dry-run]

import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false } }
);

// Club acronym -> organisation name (venue lookup)
const CLUB_ORGS = {
  WEP: "wePADL",
  "ELP-P": "Elite Padel Club: Puri",
  "ELP-F": "Elite Padel Academy: Fatmawati",
  "ELP-A": "Elite Padel Club: Arandra",
  MVP: "The MVP Padel",
};

console.log(DRY_RUN ? "DRY RUN — no writes\n" : "LIVE RUN\n");

// ---- 1. Distinct court labels from events ----
// PostgREST caps at 1000 rows — paginate
const events = [];
for (let from = 0; ; from += 1000) {
  const { data: batch, error: evErr } = await supabase
    .from("events")
    .select("id, court_name")
    .not("court_name", "is", null)
    .range(from, from + 999);
  if (evErr) throw new Error(evErr.message);
  events.push(...batch);
  if (batch.length < 1000) break;
}

const labels = [...new Set(events.map((e) => e.court_name))];
console.log(`${labels.length} distinct court labels across ${events.length} events`);

// Parse "<acronym> · <court name>"
const parsed = labels.map((label) => {
  const m = label.match(/^([^·]+)\s*·\s*(.+)$/);
  return m ? { label, acronym: m[1].trim(), name: m[2].trim() } : { label, acronym: null, name: label.trim() };
});
const acronyms = [...new Set(parsed.map((p) => p.acronym).filter(Boolean))];
console.log("Club acronyms:", acronyms.join(", "));

// ---- 2. Resolve organisations ----
const { data: orgs } = await supabase.from("organisations").select("id, name");
const orgByName = new Map((orgs ?? []).map((o) => [o.name, o.id]));
for (const [acr, name] of Object.entries(CLUB_ORGS)) {
  if (!orgByName.get(name)) console.warn(`  ! org not found for ${acr} -> "${name}"`);
}

// ---- 3. Upsert clubs ----
const clubByAcr = new Map();
for (const acr of acronyms) {
  const orgName = CLUB_ORGS[acr];
  const orgId = orgName ? orgByName.get(orgName) ?? null : null;
  if (DRY_RUN) { console.log(`club ${acr} -> ${orgName ?? "(no org)"}`); clubByAcr.set(acr, "dry"); continue; }
  const { data, error } = await supabase
    .from("clubs")
    .upsert({ acronym: acr, name: orgName ?? acr, organisation_id: orgId }, { onConflict: "acronym" })
    .select("id")
    .single();
  if (error) { console.error(`club ${acr} failed:`, error.message); continue; }
  clubByAcr.set(acr, data.id);
}

// ---- 4. Upsert courts ----
const courtByLabel = new Map();
for (const p of parsed) {
  const clubId = p.acronym ? clubByAcr.get(p.acronym) : null;
  if (!clubId) { console.warn(`  ! no club for "${p.label}"`); continue; }
  if (DRY_RUN) { courtByLabel.set(p.label, "dry"); continue; }
  const { data, error } = await supabase
    .from("courts")
    .upsert({ club_id: clubId === "dry" ? null : clubId, name: p.name, notion_label: p.label }, { onConflict: "club_id,name" })
    .select("id")
    .single();
  if (error) { console.error(`court "${p.label}" failed:`, error.message); continue; }
  courtByLabel.set(p.label, data.id);
}
console.log(`${courtByLabel.size} courts resolved`);

if (DRY_RUN) {
  for (const p of parsed) console.log(`  ${p.acronym ?? "?"} | ${p.name}`);
  process.exit(0);
}

// ---- 5. events.court_id + event_clubs ----
let linked = 0;
for (const e of events) {
  const courtId = courtByLabel.get(e.court_name);
  if (!courtId || courtId === "dry") continue;
  const { error } = await supabase.from("events").update({ court_id: courtId }).eq("id", e.id);
  if (!error) linked++;
}
console.log(`events.court_id set on ${linked} events`);

// event_clubs junction (derived from the event's court -> club)
const { data: courts } = await supabase.from("courts").select("id, club_id");
const clubByCourt = new Map((courts ?? []).map((c) => [c.id, c.club_id]));
const pairs = [];
for (const e of events) {
  const courtId = courtByLabel.get(e.court_name);
  const clubId = courtId && clubByCourt.get(courtId);
  if (clubId) pairs.push({ event_id: e.id, club_id: clubId });
}
if (pairs.length) {
  await supabase.from("event_clubs").delete().in("event_id", pairs.map((p) => p.event_id));
  for (let i = 0; i < pairs.length; i += 200) {
    const { error } = await supabase.from("event_clubs").upsert(pairs.slice(i, i + 200), { ignoreDuplicates: true });
    if (error) { console.error("event_clubs failed:", error.message); break; }
  }
}
console.log(`event_clubs: ${pairs.length} rows`);

console.log("\nDone.");
