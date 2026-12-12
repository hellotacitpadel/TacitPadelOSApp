// Backfills place.lat/place.lon on organisations that have an address or
// place name but no coordinates, using free geocoders (Photon + Nominatim).
// Run: node --env-file=.env scripts/geocode-places.mjs [--dry-run]
const SUPABASE_URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SECRET_KEY;
const DRY_RUN = process.argv.includes("--dry-run");

const h = {
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  "Content-Type": "application/json",
};
const UA = { "User-Agent": "tacit-padel-admin-geocoder/1.0" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function photon(q) {
  const r = await fetch(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=1`,
    { headers: UA }
  );
  const j = await r.json();
  const f = j.features?.[0];
  return f ? { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] } : null;
}

async function nominatim(q) {
  const r = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&countrycodes=id`,
    { headers: UA }
  );
  const j = await r.json();
  return j[0] ? { lat: +j[0].lat, lon: +j[0].lon } : null;
}

// Not real locations — skip entirely
const NON_ADDRESS =
  /no fixed venue|community group|various|multiple locations|tbd\b|n\/a|none/i;

// Indonesia bounding box (rough)
const IN_ID = (p) => p.lat >= -11.5 && p.lat <= 6.5 && p.lon >= 94 && p.lon <= 142;
const FOREIGN_COUNTRY =
  /spain|usa|united states|australia|singapore|malaysia|japan|korea|uk\b|united kingdom|germany|netherlands|thailand|vietnam|philippines|china|hong kong|india|uae|dubai|qatar/i;

// Progressively looser query forms for messy Indonesian addresses
function queries(raw) {
  const qs = [raw];
  const simplified = raw
    .replace(/\(.*?\)/g, "")
    .replace(/RT\.?\s*\d+\s*\/\s*RW\.?\s*\d+|RT\.?\s*\d+|RW\.?\s*\d+/gi, "")
    .replace(/No\.?\s*[\w-]+/gi, "")
    .replace(/\b\d{5}\b/g, "")
    .replace(/Kec\.?\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*,/g, ",")
    .trim();
  if (simplified !== raw) qs.push(simplified);
  const tail = simplified.split(",").map((s) => s.trim()).filter(Boolean).slice(-3).join(", ");
  if (tail && tail !== simplified) qs.push(`${tail}, Indonesia`);
  return [...new Set(qs)];
}

const res = await fetch(
  `${SUPABASE_URL}/rest/v1/organisations?select=id,address,place&order=id&limit=2000`,
  { headers: h }
);
const orgs = await res.json();
if (!Array.isArray(orgs)) {
  console.error("Fetch failed:", orgs);
  process.exit(1);
}

const targets = orgs.filter(
  (o) =>
    !(o.place && o.place.lat != null && o.place.lon != null) &&
    ((o.place && o.place.name) || o.address)
);
console.log(`${orgs.length} orgs, ${targets.length} need geocoding`);

let ok = 0,
  miss = 0;
for (const o of targets) {
  const raw = ((o.place && o.place.name) || o.address || "").trim();
  if (NON_ADDRESS.test(raw)) {
    miss++;
    console.log(`SKIP ${raw}`);
    continue;
  }
  const allowForeign = FOREIGN_COUNTRY.test(raw);
  let hit = null;
  for (const q of queries(raw)) {
    try {
      for (const fn of [photon, nominatim]) {
        const p = await fn(q);
        if (p && (allowForeign || IN_ID(p))) {
          hit = p;
          break;
        }
        await sleep(300);
      }
    } catch (e) {
      console.log(`ERR ${q} -> ${e.message}`);
    }
    if (hit) break;
    await sleep(600);
  }
  if (hit) {
    const place = {
      ...(o.place || {}),
      name: (o.place && o.place.name) || o.address,
      lat: +hit.lat.toFixed(7),
      lon: +hit.lon.toFixed(7),
    };
    if (!DRY_RUN) {
      const pr = await fetch(`${SUPABASE_URL}/rest/v1/organisations?id=eq.${o.id}`, {
        method: "PATCH",
        headers: { ...h, Prefer: "return=minimal" },
        body: JSON.stringify({ place }),
      });
      if (!pr.ok) {
        console.log(`ERR ${o.id} ${raw} -> PATCH ${pr.status}`);
        await sleep(600);
        continue;
      }
    }
    ok++;
    console.log(`OK  ${raw} -> ${hit.lat},${hit.lon}`);
  } else {
    miss++;
    console.log(`MISS ${raw}`);
  }
  await sleep(600);
}
console.log(`done: ${ok} geocoded, ${miss} unresolved${DRY_RUN ? " (dry run)" : ""}`);
