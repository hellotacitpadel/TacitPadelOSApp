import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, StatusPill } from "@/components/dashboard/detail";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short",
});
const personName = (p: { first_name: string | null; last_name: string | null }) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";

export default async function AreaDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase } = await requireRole("staff");

  const { data: area } = await supabase.from("areas").select("*").eq("id", params.id).single();
  if (!area) notFound();

  const [{ data: peopleLinks }, { data: orgLinks }, { data: eventLinks }, { data: saleLinks }, { data: ledgerLinks }] = await Promise.all([
    supabase.from("people_areas").select("people(id, first_name, last_name, status)").eq("area_id", area.id).limit(30),
    supabase.from("organisation_areas").select("organisations(id, name, status)").eq("area_id", area.id).limit(30),
    supabase.from("event_areas").select("events(id, title, status, scheduled_start)").eq("area_id", area.id).limit(30),
    supabase.from("sales_areas").select("sales(id, title, sale_ref, status, final_charged_price_idr)").eq("area_id", area.id).limit(30),
    supabase.from("ledger_areas").select("ledger(id, item, direction, payment_status, signed_amount_idr)").eq("area_id", area.id).limit(30),
  ]);

  const rel = <T,>(links: { [key: string]: unknown }[] | null, key: string) =>
    (links ?? []).flatMap((l) => {
      const v = l[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });

  const people = rel<{ id: string; first_name: string | null; last_name: string | null; status: string }>(peopleLinks, "people");
  const orgs = rel<{ id: string; name: string; status: string }>(orgLinks, "organisations");
  const events = rel<{ id: string; title: string; status: string; scheduled_start: string | null }>(eventLinks, "events")
    .sort((a, b) => (b.scheduled_start ?? "").localeCompare(a.scheduled_start ?? ""));
  const sales = rel<{ id: string; title: string; sale_ref: string | null; status: string; final_charged_price_idr: number | null }>(saleLinks, "sales");
  const ledgerEntries = rel<{ id: string; item: string; direction: string | null; payment_status: string | null; signed_amount_idr: number | null }>(ledgerLinks, "ledger");

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/areas">Areas</BackLink>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brand-green/10 flex items-center justify-center shrink-0">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
              strokeLinejoin="round" className="text-brand-green">
              <path d="M12 21s-7-5.5-7-11a7 7 0 1114 0c0 5.5-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z" />
            </svg>
          </div>
          <h3 className="font-heading text-xl text-brand-navy">{area.name}</h3>
        </div>
      </div>

      {people.length > 0 && (
        <Card title={`People (${people.length})`}>
          {people.map((p) => (
            <ListRow
              key={p.id}
              href={`/admin-panel/people/${p.id}`}
              title={personName(p)}
              right={<StatusPill status={p.status} />}
            />
          ))}
        </Card>
      )}

      {orgs.length > 0 && (
        <Card title={`Organisations (${orgs.length})`}>
          {orgs.map((o) => (
            <ListRow
              key={o.id}
              href={`/admin-panel/organisations/${o.id}`}
              title={o.name}
              right={<StatusPill status={o.status} />}
            />
          ))}
        </Card>
      )}

      {events.length > 0 && (
        <Card title={`Events (${events.length})`}>
          {events.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/events/${e.id}`}
              title={e.title}
              sub={e.scheduled_start ? dateFmt.format(new Date(e.scheduled_start)) : "Unscheduled"}
              right={<StatusPill status={e.status} />}
            />
          ))}
        </Card>
      )}

      {sales.length > 0 && (
        <Card title={`Sales (${sales.length})`}>
          {sales.map((s) => (
            <ListRow
              key={s.id}
              href={`/admin-panel/sales/${s.id}`}
              title={s.title}
              sub={s.sale_ref ?? undefined}
              right={
                <>
                  <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                    {s.final_charged_price_idr != null ? `Rp ${(s.final_charged_price_idr * 1000).toLocaleString("id-ID")}` : "—"}
                  </span>
                  <StatusPill status={s.status} />
                </>
              }
            />
          ))}
        </Card>
      )}

      {ledgerEntries.length > 0 && (
        <Card title={`Ledger (${ledgerEntries.length})`}>
          {ledgerEntries.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/ledger/${e.id}`}
              title={e.item}
              sub={e.direction ?? undefined}
              right={
                <>
                  <span className={`font-body text-[13px] font-semibold tabular-nums ${
                    e.direction === "incoming" ? "text-brand-green" : e.direction === "outgoing" ? "text-red-600" : "text-brand-navy"
                  }`}>
                    {e.signed_amount_idr != null ? `Rp ${(e.signed_amount_idr * 1000).toLocaleString("id-ID")}` : "—"}
                  </span>
                  {e.payment_status && <StatusPill status={e.payment_status} />}
                </>
              }
            />
          ))}
        </Card>
      )}
    </div>
  );
}
