import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter(l => l.includes("=")).map(l => {
    const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
  })
);
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY);

const { data: missing, error: selErr } = await sb
  .from("sales")
  .select("id, title, sale_ref")
  .is("icon_name", null);
if (selErr) { console.error(selErr); process.exit(1); }
console.log(`missing icon_name: ${missing.length}`);
missing.forEach(r => console.log(` - ${r.sale_ref ?? r.id}  ${r.title}`));

const { error: updErr } = await sb
  .from("sales")
  .update({ icon_name: "barcode", icon_color: "brown" })
  .is("icon_name", null);
if (updErr) { console.error(updErr); process.exit(1); }
console.log("updated: barcode|brown applied");
