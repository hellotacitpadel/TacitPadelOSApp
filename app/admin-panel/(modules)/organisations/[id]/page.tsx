import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill, statusColors } from "@/components/dashboard/detail";

const initials = (name: string) =>
  name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

const pct = (n: number) => `${Math.round(n * 100)}%`;
const idr = (n: number) => `Rp ${(n * 1000).toLocaleString("id-ID")}`;

export default async function OrganisationDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase } = await requireRole("staff");

  const { data: org } = await supabase
    .from("organisations")
    .select("*")
    .eq("id", params.id)
    .single();
  if (!org) notFound();

  const [
    { data: parent },
    { data: subs },
    { data: club },
    { data: orgEventLinks },
    { data: orgAreas },
    { data: orgSaleLinks },
    { data: orgLedgerLinks },
    { data: orgInvoiceLinks },
    { data: orgTaskLinks },
  ] = await Promise.all([
    org.parent_organisation_id
      ? supabase.from("organisations").select("id, name").eq("id", org.parent_organisation_id).single()
      : Promise.resolve({ data: null }),
    supabase.from("organisations").select("id, name, status").eq("parent_organisation_id", org.id).order("name"),
    supabase.from("clubs").select("id, acronym, name, courts(id, name)").eq("organisation_id", org.id).maybeSingle(),
    supabase.from("event_organisations").select("event_id").eq("organisation_id", org.id),
    supabase.from("organisation_areas").select("areas(name)").eq("organisation_id", org.id),
    supabase.from("sales_organisations").select("sale_id").eq("organisation_id", org.id),
    supabase.from("ledger_organisations").select("ledger_id").eq("organisation_id", org.id),
    supabase.from("invoice_organisations").select("invoice_id").eq("organisation_id", org.id),
    supabase.from("task_organisations").select("tasks(id, title, status, deadline, priority)").eq("organisation_id", org.id),
  ]);

  const orgTasks = (orgTaskLinks ?? []).flatMap((l: any) => {
    const t = l.tasks;
    return Array.isArray(t) ? t : t ? [t] : [];
  }) as { id: string; title: string; status: string; deadline: string | null; priority: string | null }[];

  const eventIds = (orgEventLinks ?? []).map((l) => l.event_id);
  const { data: events } = eventIds.length
    ? await supabase
        .from("events")
        .select("id, title, status, scheduled_start")
        .in("id", eventIds)
        .order("scheduled_start", { ascending: false, nullsFirst: false })
        .limit(10)
    : { data: [] };

  const saleIds = (orgSaleLinks ?? []).map((l) => l.sale_id);
  const { data: sales } = saleIds.length
    ? await supabase
        .from("sales")
        .select("id, title, sale_ref, status, final_charged_price_idr, revenue_date")
        .in("id", saleIds)
        .order("revenue_date", { ascending: false, nullsFirst: false })
        .limit(10)
    : { data: [] };

  const ledgerIds = (orgLedgerLinks ?? []).map((l) => l.ledger_id);
  const { data: ledgerEntries } = ledgerIds.length
    ? await supabase
        .from("ledger")
        .select("id, item, direction, payment_status, signed_amount_idr, transaction_date")
        .in("id", ledgerIds)
        .order("transaction_date", { ascending: false, nullsFirst: false })
        .limit(10)
    : { data: [] };

  const invoiceIds = (orgInvoiceLinks ?? []).map((l) => l.invoice_id);
  const { data: invoices } = invoiceIds.length
    ? await supabase
        .from("invoices")
        .select("id, title, invoice_ref, status, net_payable_idr, invoice_date")
        .in("id", invoiceIds)
        .order("invoice_date", { ascending: false, nullsFirst: false })
        .limit(10)
    : { data: [] };

  const courts = club?.courts ?? [];
  const place = org.place as { name?: string; lat?: number; lon?: number } | null;
  const revenue = (org.revenue_share ?? {}) as Record<
    string,
    { combined?: boolean; tacit?: number; club?: number; third_party?: number }
  >;
  const areas = (orgAreas ?? []).flatMap((a) => {
    const rel = a.areas as { name: string }[] | { name: string } | null;
    return Array.isArray(rel) ? rel.map((x) => x.name) : rel ? [rel.name] : [];
  });
  const fmtDate = (iso: string) =>
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" }).format(new Date(iso));

  return (
    <div className="space-y-5">
      {/* Back + header */}
      <div>
        <BackLink href="/admin-panel/organisations">Organisations</BackLink>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brand-navy/10 flex items-center justify-center shrink-0">
            <span className="font-heading text-lg text-brand-navy">{initials(org.name)}</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-xl text-brand-navy">{org.name}</h3>
              <StatusPill status={org.status} />
              {org.tacit_club && (
                <span className="font-body text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-brand-yellow/20 text-brand-burgundy">
                  Tacit Club
                </span>
              )}
            </div>
            {parent && (
              <Link href={`/admin-panel/organisations/${parent.id}`}
                className="font-body text-sm text-brand-grey hover:text-brand-burgundy transition-colors">
                Sub-org of {parent.name}
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Contact */}
      {(org.email || org.phone || org.instagram || org.website || org.booking_platform_url) && (
        <Card title="Contact">
          {org.email && <Row label="Email">{org.email}</Row>}
          {org.phone && <Row label="Phone">{org.phone}</Row>}
          {org.instagram && <Row label="Instagram">@{org.instagram.replace(/^@/, "")}</Row>}
          {org.website && (
            <Row label="Website">
              <a href={org.website} target="_blank" rel="noreferrer" className="text-brand-burgundy underline underline-offset-2">
                {org.website.replace(/^https?:\/\//, "")}
              </a>
            </Row>
          )}
          {org.booking_platform_url && (
            <Row label="Booking">
              <a href={org.booking_platform_url} target="_blank" rel="noreferrer" className="text-brand-burgundy underline underline-offset-2">
                {org.booking_platform_url.replace(/^https?:\/\//, "")}
              </a>
            </Row>
          )}
        </Card>
      )}

      {/* Location */}
      {(org.address || place || org.neighbourhoods?.length || org.business_hours) && (
        <Card title="Location">
          {org.address && <Row label="Address">{org.address}</Row>}
          {place?.name && place.name !== org.address && <Row label="Place">{place.name}</Row>}
          {place?.lat && place?.lon && (
            <Row label="Coords">{place.lat.toFixed(5)}, {place.lon.toFixed(5)}</Row>
          )}
          {org.neighbourhoods?.length > 0 && <Row label="Area">{org.neighbourhoods.join(", ")}</Row>}
          {org.business_hours && <Row label="Hours">{org.business_hours}</Row>}
        </Card>
      )}

      {/* Courts */}
      {courts.length > 0 && (
        <Card title={`Courts${club?.acronym ? ` · ${club.acronym}` : ""}`}>
          {courts.map((c) => (
            <div key={c.id} className="px-4 sm:px-5 py-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-brand-green/10 flex items-center justify-center shrink-0">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" className="text-brand-green">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M12 5v14M3 12h18" />
                </svg>
              </div>
              <span className="font-body text-sm text-brand-navy">{c.name}</span>
            </div>
          ))}
        </Card>
      )}
      {org.court_details && (
        <Card title="Court Details">
          <Row label="Notes">{org.court_details}</Row>
        </Card>
      )}

      {/* Commercial terms */}
      {(Object.keys(revenue).length > 0 || org.court_rate_standard_idr != null || org.booking_platforms?.length) && (
        <Card title="Commercial Terms">
          {org.court_rate_standard_idr != null && (
            <Row label="Court rate">{idr(org.court_rate_standard_idr)} /hr</Row>
          )}
          {org.booking_platforms?.length > 0 && (
            <Row label="Platforms">{org.booking_platforms.join(", ")}</Row>
          )}
          {Object.keys(revenue).length > 0 && (
            <div className="px-4 sm:px-5 py-3">
              <p className="font-body text-xs font-medium text-brand-grey uppercase tracking-wide mb-2">
                Revenue share
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {Object.entries(revenue).map(([code, s]) => (
                  <div key={code} className="rounded-xl bg-brand-off-white/70 px-3 py-2">
                    <p className="font-body text-[10px] font-semibold uppercase tracking-wide text-brand-navy">
                      {code}{s.combined && <span className="ml-1 text-brand-burgundy">· combined</span>}
                    </p>
                    <p className="font-body text-xs text-brand-grey mt-0.5 tabular-nums">
                      {[s.tacit != null && `T ${pct(s.tacit)}`, s.club != null && `C ${pct(s.club)}`, s.third_party ? `3P ${pct(s.third_party)}` : null]
                        .filter(Boolean).join(" · ")}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Areas */}
      {areas.length > 0 && (
        <Card title="Functional Areas">
          <div className="px-4 sm:px-5 py-3 flex flex-wrap gap-1.5">
            {areas.map((a) => (
              <span key={a} className="font-body text-xs px-2.5 py-1 rounded-full bg-brand-navy/[0.07] text-brand-navy">
                {a}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Sub-organisations */}
      {(subs?.length ?? 0) > 0 && (
        <Card title={`Sub-organisations (${subs!.length})`}>
          {subs!.map((s) => (
            <Link
              key={s.id}
              href={`/admin-panel/organisations/${s.id}`}
              className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3
                active:bg-brand-off-white transition-colors"
            >
              <span className="font-body text-sm text-brand-navy">{s.name}</span>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${statusColors[s.status] ?? statusColors.archived}`}>
                  {s.status}
                </span>
                <svg className="text-brand-grey/40" width="14" height="14" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </div>
            </Link>
          ))}
        </Card>
      )}

      {/* Events */}
      {(events?.length ?? 0) > 0 && (
        <Card title="Events">
          {events!.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/events/${e.id}`}
              title={e.title}
              sub={e.scheduled_start ? fmtDate(e.scheduled_start) : "Unscheduled"}
              right={<StatusPill status={e.status} />}
            />
          ))}
        </Card>
      )}

      {/* Sales */}
      {(sales?.length ?? 0) > 0 && (
        <Card title={`Sales (${saleIds.length})`}>
          {sales!.map((s) => (
            <ListRow
              key={s.id}
              href={`/admin-panel/sales/${s.id}`}
              title={s.title}
              sub={[s.sale_ref, s.revenue_date ? fmtDate(s.revenue_date) : null].filter(Boolean).join(" · ") || undefined}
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

      {/* Ledger */}
      {(ledgerEntries?.length ?? 0) > 0 && (
        <Card title={`Ledger (${ledgerIds.length})`}>
          {ledgerEntries!.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/ledger/${e.id}`}
              title={e.item}
              sub={[e.direction, e.transaction_date ? fmtDate(e.transaction_date) : null].filter(Boolean).join(" · ") || undefined}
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

      {/* Invoices */}
      {(invoices?.length ?? 0) > 0 && (
        <Card title={`Invoices (${invoiceIds.length})`}>
          {invoices!.map((v) => (
            <ListRow
              key={v.id}
              href={`/admin-panel/invoices/${v.id}`}
              title={v.title.replace(/_/g, " — ")}
              sub={[v.invoice_ref, v.invoice_date ? fmtDate(v.invoice_date) : null].filter(Boolean).join(" · ") || undefined}
              right={
                <>
                  <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                    {v.net_payable_idr != null ? `Rp ${(v.net_payable_idr * 1000).toLocaleString("id-ID")}` : "—"}
                  </span>
                  {v.status && <StatusPill status={v.status} />}
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Tasks */}
      {orgTasks.length > 0 && (
        <Card title={`Tasks (${orgTasks.length})`}>
          {orgTasks.map((t) => (
            <ListRow
              key={t.id}
              href={`/admin-panel/tasks/${t.id}`}
              title={t.title}
              sub={t.deadline ? `due ${fmtDate(t.deadline)}` : undefined}
              right={<StatusPill status={t.status} />}
            />
          ))}
        </Card>
      )}
    </div>
  );
}
