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
  const icons = {};
  let cursor;
  do {
    const res = await notion.dataSources.query({ data_source_id: ds, page_size: 100, start_cursor: cursor });
    for (const p of res.results) {
      const ic = p.icon;
      let key = "none";
      if (ic?.type === "emoji") key = `emoji:${ic.emoji}`;
      else if (ic?.type === "icon") key = `icon:${ic.icon.name}/${ic.icon.color}`;
      else if (ic) key = `${ic.type}`;
      icons[key] = (icons[key] ?? 0) + 1;
    }
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  console.log(`\n=== ${name} ===`);
  for (const [k, c] of Object.entries(icons).sort((a, b) => b[1] - a[1])) console.log(`  ${c}x ${k}`);
}
