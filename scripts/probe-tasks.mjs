import { Client } from "@notionhq/client";
import { readFileSync } from "fs";
const env = Object.fromEntries(readFileSync(".env","utf8").split("\n").filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>{const i=l.indexOf("=");return[l.slice(0,i).trim(),l.slice(i+1).trim()];}));
const notion = new Client({ auth: env.NOTION_API_TOKEN });
const DS = "261afdfb-c3c7-8138-abaa-000b0706f18b";
const ds = await notion.dataSources.retrieve({ data_source_id: DS });
for (const [k,v] of Object.entries(ds.properties)) {
  let extra = "";
  if (v.type === "select" || v.type === "multi_select") extra = " [" + (v[v.type].options ?? []).map(o=>o.name).join(", ") + "]";
  if (v.type === "relation") extra = ` -> ${v.relation.data_source_id}`;
  if (v.type === "status") extra = " [" + v.status.options.map(o=>o.name).join(", ") + "]";
  console.log(`${k}: ${v.type}${extra}`);
}
console.log("\n--- sample page ---");
const q = await notion.dataSources.query({ data_source_id: DS, page_size: 1 });
console.log(JSON.stringify(q.results[0]?.properties ?? {}, null, 1).slice(0, 6000));
