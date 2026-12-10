import { Client } from "@notionhq/client";
import { readFileSync } from "fs";
const env = Object.fromEntries(readFileSync(".env","utf8").split("\n").filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>{const i=l.indexOf("=");return[l.slice(0,i).trim(),l.slice(i+1).trim()];}));
const notion = new Client({ auth: env.NOTION_API_TOKEN });
const r = await notion.search({ filter: { property: "object", value: "data_source" }, page_size: 100 });
for (const ds of r.results) {
  const t = (ds.title ?? []).map(x => x.plain_text).join("");
  console.log(ds.id, "|", t);
}
