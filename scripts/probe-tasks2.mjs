import { Client } from "@notionhq/client";
import { readFileSync } from "fs";
const env = Object.fromEntries(readFileSync(".env","utf8").split("\n").filter(l=>l.includes("=")&&!l.startsWith("#")).map(l=>{const i=l.indexOf("=");return[l.slice(0,i).trim(),l.slice(i+1).trim()];}));
const notion = new Client({ auth: env.NOTION_API_TOKEN });
const DS = "261afdfb-c3c7-8138-abaa-000b0706f18b";
const relProps = ["People","Events","Areas","Organisations","Sales","Projects","Resources","Social Posts","Parent Task","Sub Task"];
const userProps = ["Responsible","Informed","FAO","Author","Verifiers","Can Comment","Can View","Can Edit"];
const count = {}, rel = {}, users = {}, grp = {};
let total = 0, cursor;
const stat = {}, prio = {}, tt = {}, dl = {deadline:0,scheduled:0,completed:0};
do {
  const q = await notion.dataSources.query({ data_source_id: DS, start_cursor: cursor, page_size: 100 });
  for (const pg of q.results) {
    total++;
    const p = pg.properties;
    const s = p["Status"]?.status?.name ?? "(none)"; stat[s]=(stat[s]??0)+1;
    const pr = p["Priority"]?.select?.name ?? "(none)"; prio[pr]=(prio[pr]??0)+1;
    const t = p["Task Type"]?.select?.name ?? "(none)"; tt[t]=(tt[t]??0)+1;
    const g = p["Database Group"]?.select?.name ?? "(none)"; grp[g]=(grp[g]??0)+1;
    for (const d of ["Deadline","Scheduled","Completed"]) if (p[d]?.date) dl[d.toLowerCase()]++;
    for (const r of relProps) rel[r]=(rel[r]??0)+(p[r]?.relation?.length??0);
    for (const u of userProps) users[u]=(users[u]??0)+(p[u]?.people?.length??0);
  }
  cursor = q.has_more ? q.next_cursor : null;
} while (cursor);
console.log("TOTAL:", total);
console.log("Status:", stat);
console.log("Type:", tt);
console.log("Priority:", prio);
console.log("Group:", grp);
console.log("Dates:", dl);
console.log("Relations:", rel);
console.log("User fields:", users);
