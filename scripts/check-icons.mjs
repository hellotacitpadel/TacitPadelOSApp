import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
for (const t of ["events", "sales", "ledger", "invoices"]) {
  const { data, error } = await supabase.from(t).select("id, icon_name, icon_color").limit(2);
  console.log(t, error ? `ERR: ${error.message}` : `OK — ${data.length} sample rows`);
}
