import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill } from "@/components/dashboard/detail";
import NotionIcon from "@/components/dashboard/notion-icon";
import EventActivityList, { LEDGER_FIELD_LABELS } from "@/components/dashboard/event-activity";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", year: "numeric",
});
const dtFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false,
});
const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const cap = (s: string | null) => s?.replace(/_/g, " ") ?? null;
const personName = (p: { first_name: string | null; last_name: string | null }) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";

export default async function LedgerDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase } = await requireRole("supervisor");

  const { data: entry } = await supabase.from("ledger").select("*").eq("id", params.id).single();
  if (!entry) notFound();

  const [
    { data: saleLinks },
    { data: peopleLinks },
    { data: orgLinks },
    { data: areaLinks },
    { data: parent },
    { data: children },
    { data: person },
    { data: auditRows },
  ] = await Promise.all([
    supabase.from("ledger_sales").select("sales(id, title, sale_ref, status)").eq("ledger_id", entry.id),
    supabase.from("ledger_people").select("people(id, first_name, last_name)").eq("ledger_id", entry.id),
    supabase.from("ledger_organisations").select("organisations(id, name)").eq("ledger_id", entry.id),
    supabase.from("ledger_areas").select("areas(id, name)").eq("ledger_id", entry.id),
    entry.parent_ledger_id
      ? supabase.from("ledger").select("id, item").eq("id", entry.parent_ledger_id).single()
      : Promise.resolve({ data: null }),
    supabase.from("ledger").select("id, item, signed_amount_idr, payment_status").eq("parent_ledger_id", entry.id).order("transaction_date", { ascending: false }),
    entry.person_id
      ? supabase.from("people").select("id, first_name, last_name").eq("id", entry.person_id).single()
      : Promise.resolve({ data: null }),
    supabase.from("ledger_audit").select("id, actor, action, changes, created_at").eq("ledger_id", entry.id).order("created_at", { ascending: false }).limit(50),
  ]);

  const rel = <T extends { id: string }>(links: { [k: string]: unknown }[] | null, key: string) =>
    (links ?? []).flatMap((l) => {
      const v = l[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });

  const sales = rel<{ id: string; title: string; sale_ref: string | null; status: string }>(saleLinks, "sales");
  const people = rel<{ id: string; first_name: string | null; last_name: string | null }>(peopleLinks, "people");
  const orgs = rel<{ id: string; name: string }>(orgLinks, "organisations");
  const areas = rel<{ id: string; name: string }>(areaLinks, "areas");

  // Audit activity — same feed as the directory Audit Log tab
  const audit = auditRows ?? [];
  const actorIds = [...new Set(audit.map((a) => a.actor).filter(Boolean))] as string[];
  const { data: actorPeople } = actorIds.length
    ? await supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
    : { data: [] };
  const actorName = new Map<string, string>();
  for (const p of actorPeople ?? []) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (p.auth_user_id && n) actorName.set(p.auth_user_id, n);
  }

  const prices = (entry.prices ?? {}) as Record<string, number>;
  const pricesList = Object.entries(prices);
  const incoming = entry.direction === "incoming";

  const amounts = [
    ["Signed amount", entry.signed_amount_idr],
    ["Price (IDR)", entry.price_idr],
    ["Revenue", entry.revenue_idr],
    ["Cost", entry.cost_idr],
    ["Tacit net sales", entry.tacit_net_sales_idr],
    ["Outstanding owed", entry.outstanding_owed_idr],
    ["Sub-item total", entry.sub_item_total_idr],
  ].filter(([, v]) => v != null) as [string, number][];

  const hasFx = entry.fx_source_currency || entry.fx_rate_used != null || entry.fx_source_amount != null;
  const hasWorkflow = entry.payment_status || entry.audit_status || entry.audit_batch ||
    entry.reimbursement_status || entry.recurring || entry.recurring_status || entry.review;
  const hasOwed = entry.owed_to || entry.owed_type || entry.owed_date || person;

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/ledger">Ledger</BackLink>
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-heading text-xl text-brand-navy flex items-center gap-2"><NotionIcon name={entry.icon_name} color={entry.icon_color} size={20} className="shrink-0" /><span>{entry.item}</span></h3>
          {entry.payment_status && <StatusPill status={entry.payment_status} />}
          {entry.direction && (
            <span className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
              incoming ? "bg-brand-green/10 text-brand-green" : "bg-red-500/10 text-red-600"
            }`}>
              {entry.direction}
            </span>
          )}
          {entry.record_type && entry.record_type !== "transaction" && (
            <span className="font-body text-[11px] px-2.5 py-1 rounded-full capitalize bg-brand-navy/10 text-brand-navy">
              {entry.record_type}
            </span>
          )}
        </div>
      </div>

      {amounts.length > 0 && (
        <Card title="Amounts">
          {amounts.map(([l, v]) => (
            <Row key={l} label={l}>
              <span className={l === "Signed amount" ? (incoming ? "text-brand-green font-semibold" : "text-red-600 font-semibold") : ""}>
                {idr(v)}
              </span>
            </Row>
          ))}
        </Card>
      )}

      {entry.budget_categories?.length > 0 && (
        <Card title="Budget Categories">
          <div className="px-4 sm:px-5 py-3 flex flex-wrap gap-1.5">
            {entry.budget_categories.map((c: string) => (
              <span key={c} className="font-body text-xs px-2.5 py-1 rounded-full bg-brand-burgundy/10 text-brand-burgundy">
                {c}
              </span>
            ))}
          </div>
        </Card>
      )}

      {hasFx && (
        <Card title="FX">
          {entry.fx_source_currency && (
            <Row label="Source">{entry.fx_source_amount != null ? `${entry.fx_source_amount.toLocaleString("id-ID")} ` : ""}{entry.fx_source_currency.toUpperCase()}</Row>
          )}
          {entry.fx_currency_used && <Row label="Quoted in">{entry.fx_currency_used.toUpperCase()}</Row>}
          {entry.fx_rate_used != null && <Row label="Rate">{entry.fx_rate_used}</Row>}
          {entry.fx_timestamp && <Row label="FX at">{dtFmt.format(new Date(entry.fx_timestamp))} WIB</Row>}
          {pricesList.length > 0 && (
            <Row label="All prices">
              <span className="flex flex-wrap gap-1.5">
                {pricesList.map(([cur, v]) => (
                  <span key={cur} className="font-body text-xs px-2 py-0.5 rounded-md bg-brand-navy/[0.06] text-brand-navy tabular-nums">
                    {cur.toUpperCase()} {v.toLocaleString("id-ID", { maximumFractionDigits: 2 })}
                  </span>
                ))}
              </span>
            </Row>
          )}
        </Card>
      )}

      {hasWorkflow && (
        <Card title="Workflow">
          {entry.payment_status && <Row label="Payment"><span className="capitalize">{entry.payment_status}</span></Row>}
          {entry.audit_status && <Row label="Audit"><span className="capitalize">{cap(entry.audit_status)}</span></Row>}
          {entry.audit_batch && <Row label="Batch">{entry.audit_batch}</Row>}
          {entry.reimbursement_status && (
            <Row label="Reimbursement"><span className="capitalize">{entry.reimbursement_status}</span></Row>
          )}
          {entry.reimbursement_date && <Row label="Reimbursed">{dateFmt.format(new Date(entry.reimbursement_date))}</Row>}
          {entry.recurring && <Row label="Recurring"><span className="capitalize">{entry.recurring === "na" ? "N/A" : entry.recurring}</span></Row>}
          {entry.recurring_status && <Row label="Recurring status"><span className="capitalize">{cap(entry.recurring_status)}</span></Row>}
          {entry.review && <Row label="Review">Flagged for review</Row>}
          {entry.event_status && <Row label="Event status">{entry.event_status}</Row>}
          {entry.sale_status_context && <Row label="Sale context">{entry.sale_status_context}</Row>}
        </Card>
      )}

      {hasOwed && (
        <Card title="Owed">
          {entry.owed_to && <Row label="Owed to">{entry.owed_to}</Row>}
          {entry.owed_type && <Row label="Type">{entry.owed_type}</Row>}
          {entry.owed_date && <Row label="Owed date">{dtFmt.format(new Date(entry.owed_date))} WIB</Row>}
          {person && (
            <Row label="Person">
              <Link href={`/admin-panel/people/${person.id}`} className="text-brand-burgundy">
                {personName(person)}
              </Link>
            </Row>
          )}
        </Card>
      )}

      {(entry.invoice_number || entry.bank_reference || entry.note || entry.audit_note ||
        entry.transaction_date || entry.billing_period_start) && (
        <Card title="Details">
          {entry.transaction_date && <Row label="Transacted">{dtFmt.format(new Date(entry.transaction_date))} WIB</Row>}
          {entry.billing_period_start && (
            <Row label="Billing period">
              {dateFmt.format(new Date(entry.billing_period_start))}
              {entry.billing_period_end && ` → ${dateFmt.format(new Date(entry.billing_period_end))}`}
            </Row>
          )}
          {entry.invoice_number && <Row label="Invoice">{entry.invoice_number}</Row>}
          {entry.bank_reference && <Row label="Bank ref"><span className="font-mono text-xs">{entry.bank_reference}</span></Row>}
          {entry.note && <Row label="Note">{entry.note}</Row>}
          {entry.audit_note && <Row label="Audit note">{entry.audit_note}</Row>}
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
              right={<StatusPill status={s.status} />}
            />
          ))}
        </Card>
      )}

      {people.length > 0 && (
        <Card title={`People (${people.length})`}>
          {people.map((p) => (
            <ListRow key={p.id} href={`/admin-panel/people/${p.id}`} title={personName(p)} />
          ))}
        </Card>
      )}

      {orgs.length > 0 && (
        <Card title="Organisations">
          {orgs.map((o) => (
            <ListRow key={o.id} href={`/admin-panel/organisations/${o.id}`} title={o.name} />
          ))}
        </Card>
      )}

      {areas.length > 0 && (
        <Card title="Functional Areas">
          {areas.map((a) => (
            <ListRow key={a.id} href={`/admin-panel/areas/${a.id}`} title={a.name} />
          ))}
        </Card>
      )}

      {parent && (
        <Card title="Parent">
          <ListRow href={`/admin-panel/ledger/${parent.id}`} title={parent.item} />
        </Card>
      )}

      {(children?.length ?? 0) > 0 && (
        <Card title={`Sub-items (${children!.length})`}>
          {children!.map((c) => (
            <ListRow
              key={c.id}
              href={`/admin-panel/ledger/${c.id}`}
              title={c.item}
              right={
                <>
                  <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                    {idr(c.signed_amount_idr) ?? "—"}
                  </span>
                  {c.payment_status && <StatusPill status={c.payment_status} />}
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Audit activity — Notion "Updates" equivalent */}
      {audit.length > 0 && (
        <Card title={`Activity (${audit.length})`}>
          <EventActivityList items={audit} actorName={actorName} fieldLabels={LEDGER_FIELD_LABELS} />
        </Card>
      )}
    </div>
  );
}
