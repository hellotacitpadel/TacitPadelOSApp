import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill } from "@/components/dashboard/detail";
import NotionIcon from "@/components/dashboard/notion-icon";

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric",
});
const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const personName = (p: { first_name: string | null; last_name: string | null }) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";

export default async function InvoiceDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase } = await requireRole("supervisor");

  const { data: invoice } = await supabase.from("invoices").select("*").eq("id", params.id).single();
  if (!invoice) notFound();

  const [
    { data: saleLinks },
    { data: peopleLinks },
    { data: orgLinks },
  ] = await Promise.all([
    supabase.from("invoice_sales").select("sales(id, title, sale_ref, status, final_charged_price_idr)").eq("invoice_id", invoice.id),
    supabase.from("invoice_people").select("people(id, first_name, last_name)").eq("invoice_id", invoice.id),
    supabase.from("invoice_organisations").select("organisations(id, name)").eq("invoice_id", invoice.id),
  ]);

  const rel = <T extends { id: string }>(links: { [k: string]: unknown }[] | null, key: string) =>
    (links ?? []).flatMap((l) => {
      const v = l[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });

  const sales = rel<{ id: string; title: string; sale_ref: string | null; status: string; final_charged_price_idr: number | null }>(saleLinks, "sales");
  const people = rel<{ id: string; first_name: string | null; last_name: string | null }>(peopleLinks, "people");
  const orgs = rel<{ id: string; name: string }>(orgLinks, "organisations");

  const financials = [
    ["Net payable", invoice.net_payable_idr],
    ["TNS gross", invoice.tns_gross_idr],
    ["Paid to club", invoice.tns_paid_to_club_idr],
    ["Paid to Tacit", invoice.tns_paid_to_tacit_idr],
    ["Club credit", invoice.club_credit_idr],
  ].filter(([, v]) => v != null) as [string, number][];

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/invoices">Invoices</BackLink>
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-heading text-xl text-brand-navy flex items-center gap-2"><NotionIcon name={invoice.icon_name} color={invoice.icon_color} size={20} className="shrink-0" /><span>{invoice.title.replace(/_/g, " — ")}</span></h3>
          {invoice.status && <StatusPill status={invoice.status} />}
          {invoice.invoice_ref && (
            <span className="font-body text-[11px] px-2 py-0.5 rounded-md bg-brand-navy/[0.07] text-brand-navy font-semibold">
              {invoice.invoice_ref}
            </span>
          )}
        </div>
      </div>

      {financials.length > 0 && (
        <Card title="Amounts">
          {financials.map(([l, v]) => (
            <Row key={l} label={l}>
              <span className={l === "Net payable" ? "font-semibold" : ""}>{idr(v)}</span>
            </Row>
          ))}
        </Card>
      )}

      <Card title="Details">
        {invoice.period && <Row label="Period">{invoice.period}</Row>}
        {invoice.invoice_date && <Row label="Invoiced">{dateFmt.format(new Date(invoice.invoice_date))}</Row>}
        {invoice.due_date && <Row label="Due">{dateFmt.format(new Date(invoice.due_date))}</Row>}
        {invoice.payment_date && <Row label="Paid">{dateFmt.format(new Date(invoice.payment_date))}</Row>}
        {invoice.notes && <Row label="Notes">{invoice.notes}</Row>}
      </Card>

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
                    {idr(s.final_charged_price_idr) ?? "—"}
                  </span>
                  <StatusPill status={s.status} />
                </>
              }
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
    </div>
  );
}
