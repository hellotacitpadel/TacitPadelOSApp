import { Client } from "@notionhq/client";
import { readFileSync } from "fs";
const env = Object.fromEntries(readFileSync(".env", "utf8").split("\n").filter(l => l.includes("=") && !l.startsWith("#")).map(l => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const notion = new Client({ auth: env.NOTION_API_TOKEN });
const DS = "2c3afdfb-c3c7-8190-b5b8-000b10dabf36";
let cursor, total = 0;
const types = {}, positions = {}, peopleLinks = new Set();
const nameByType = {};
do {
  const q = await notion.dataSources.query({ data_source_id: DS, start_cursor: cursor, page_size: 100 });
  for (const pg of q.results) {
    total++;
    const p = pg.properties;
    const ht = p["HR Type"]?.select?.name ?? "(none)";
    types[ht] = (types[ht] ?? 0) + 1;
    const pos = p["Position Title"]?.rich_text?.map(t => t.plain_text).join("") ?? "";
    if (pos) positions[pos] = (positions[pos] ?? 0) + 1;
    for (const rel of p["People"]?.relation ?? []) peopleLinks.add(rel.id);
    const title = p["Name"]?.title?.map(t => t.plain_text).join("") ?? "?";
    if (!nameByType[ht]) nameByType[ht] = [];
    if (nameByType[ht].length < 4) nameByType[ht].push(title);
  }
  cursor = q.has_more ? q.next_cursor : null;
} while (cursor);
console.log("Total rows:", total, "| distinct linked people:", peopleLinks.size);
console.log("\nHR Type counts:", types);
console.log("\nSample names by type:");
for (const [t, names] of Object.entries(nameByType)) console.log(` ${t}: ${names.join(" | ")}`);
console.log("\nPosition Titles:", positions);
