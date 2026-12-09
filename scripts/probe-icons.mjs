import "dotenv/config";
import { Client } from "@notionhq/client";
import { readFileSync } from "fs";

const notion = new Client({ auth: process.env.NOTION_API_TOKEN });
const DSS = { events: "261afdfb-c3c7-8178-98cd-000b29cdbb16" };
for (const [k, file] of Object.entries({ sales: "migrate-sales", ledger: "migrate-ledger", invoices: "migrate-invoices" })) {
  const m = readFileSync(`scripts/${file}.mjs`, "utf8").match(/const \w*_DS = "([0-9a-f-]+)"/);
  DSS[k] = m?.[1];
}

for (const [name, ds] of Object.entries(DSS)) {
  if (!ds) { console.log(name, "NO DS"); continue; }
  const res = await notion.dataSources.query({ data_source_id: ds, page_size: 30 });
  const icons = {};
  for (const p of res.results) {
    const ic = p.icon;
    const key = ic ? (ic.type === "emoji" ? ic.emoji : ic.type === "external" ? ic.external.url : ic.type === "file" ? ic.file.url : ic.type) : "none";
    icons[key] = (icons[key] ?? 0) + 1;
  }
  console.log(`\n=== ${name} (${ds}) sample ${res.results.length} ===`);
  for (const [k, c] of Object.entries(icons)) console.log(`  ${c}x ${String(k).slice(0, 90)}`);
}
