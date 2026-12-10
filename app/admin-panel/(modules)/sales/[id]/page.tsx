import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill } from "@/components/dashboard/detail";
import NotionIcon from "@/components/dashboard/notion-icon";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", year: "numeric",
});
const dtFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false,
});
const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const pct = (n: number | null) => (n == null ? null : `${Math.round(n * 100)}%`);
const cap = (s: string | null) => s?.replace(/_/g, " ") ?? null;
const personName = (p: { first_name: string | null; last_name: string | null }) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";

export default async function SaleDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { supabase } = await requireRole("staff");

  const { data: sale } = await supabase.from("sales").select("*").eq("id", params.id).single();
  if (!sale) notFound();

  const [
    { data: eventLinks },
    { data: studentLinks },
    { data: peopleLinks },
    { data: coachLinks },
    { data: orgLinks },
    { data: areaLinks },
    { data: verifiedLinks },
    { data: ledgerLinks },
    { data: invoiceLinks },
    { data: priceList },
    { data: group },
    { data: item },
    { data: wallet2 },
    { data: wallet2Item },
  ] = await Promise.all([
    supabase.from("sales_events").select("events(id, title, status, scheduled_start)").eq("sale_id", sale.id),
    supabase.from("sales_students").select("people(id, first_name, last_name)").eq("sale_id", sale.id),
    supabase.from("sales_people").select("people(id, first_name, last_name)").eq("sale_id", sale.id),
    supabase.from("sales_coaches").select("people(id, first_name, last_name)").eq("sale_id", sale.id),
    supabase.from("sales_organisations").select("organisations(id, name)").eq("sale_id", sale.id),
    supabase.from("sales_areas").select("areas(id, name)").eq("sale_id", sale.id),
    supabase.from("sales_payment_verified_by").select("people(id, first_name, last_name)").eq("sale_id", sale.id),
    supabase.from("ledger_sales").select("ledger(id, item, direction, payment_status, signed_amount_idr)").eq("sale_id", sale.id),
    supabase.from("invoice_sales").select("invoices(id, title, invoice_ref, status, net_payable_idr)").eq("sale_id", sale.id),
    sale.price_list_id
      ? supabase.from("pricing").select("id, period, framework_version").eq("id", sale.price_list_id).single()
      : Promise.resolve({ data: null }),
    sale.group_sale_id
      ? supabase.from("sales").select("id, title, sale_ref").eq("id", sale.group_sale_id).single()
      : Promise.resolve({ data: null }),
    sale.item_sale_id
      ? supabase.from("sales").select("id, title, sale_ref").eq("id", sale.item_sale_id).single()
      : Promise.resolve({ data: null }),
    sale.wallet2_sale_id
      ? supabase.from("sales").select("id, title, sale_ref").eq("id", sale.wallet2_sale_id).single()
      : Promise.resolve({ data: null }),
    sale.wallet2_item_sale_id
      ? supabase.from("sales").select("id, title, sale_ref").eq("id", sale.wallet2_item_sale_id).single()
      : Promise.resolve({ data: null }),
  ]);

  const rel = <T extends { id: string }>(links: { [k: string]: unknown }[] | null, key: string) =>
    (links ?? []).flatMap((l) => {
      const v = l[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });

  const events = rel<{ id: string; title: string; status: string; scheduled_start: string | null }>(eventLinks, "events");
  const students = rel<{ id: string; first_name: string | null; last_name: string | null }>(studentLinks, "people");
  const people = rel<{ id: string; first_name: string | null; last_name: string | null }>(peopleLinks, "people");
  const coaches = rel<{ id: string; first_name: string | null; last_name: string | null }>(coachLinks, "people");
  const orgs = rel<{ id: string; name: string }>(orgLinks, "organisations");
  const areas = rel<{ id: string; name: string }>(areaLinks, "areas");
  const verifiedBy = rel<{ id: string; first_name: string | null; last_name: string | null }>(verifiedLinks, "people");
  const ledgerEntries = rel<{ id: string; item: string; direction: string | null; payment_status: string | null; signed_amount_idr: number | null }>(ledgerLinks, "ledger");
  const invoices = rel<{ id: string; title: string; invoice_ref: string | null; status: string | null; net_payable_idr: number | null }>(invoiceLinks, "invoices");

  const money = [
    ["Charged", sale.final_charged_price_idr],
    ["List price", sale.tacit_list_price_idr],
    ["Shared discount", sale.shared_discount_idr],
    ["Tacit discount", sale.tacit_discount_idr],
    ["Academy fees", sale.academy_fees_idr],
    ["Court rental", sale.court_rental_idr],
    ["VAT", sale.vat_idr],
    ["Total income", sale.total_income_idr],
  ].filter(([, v]) => v != null) as [string, number][];

  const splits = [
    ["Tacit", sale.tacit_pct],
    ["Club", sale.club_pct],
    ["Shared discount", sale.shared_discount_pct],
    ["Tacit discount", sale.tacit_discount_pct],
    ["VAT", sale.vat_pct],
    ["Platform commission", sale.platform_commission_pct],
    ["Transaction fee", sale.transaction_fee_pct],
  ].filter(([, v]) => v != null) as [string, number][];

  const nets = [
    ["Shared net sales", sale.shared_net_sales_idr],
    ["Club net sales", sale.club_net_sales_idr],
    ["Tacit net sales", sale.tacit_net_sales_idr],
    ["Coaches fee", sale.coaches_fee_idr],
    ["Court contribution", sale.court_contribution_idr],
    ["OPEX", sale.opex_idr],
    ["Social impact", sale.social_impact_idr],
    ["Dividends", sale.dividends_idr],
    ["Tacit gross profit", sale.tacit_gross_profit_idr],
  ].filter(([, v]) => v != null) as [string, number][];

  const walletRows = [
    ["Wallet type", cap(sale.wallet_type)],
    ["Value", idr(sale.wallet_value_idr)],
    ["Opening credit", idr(sale.wallet_opening_credit_idr)],
    ["Credit used", idr(sale.wallet_credit_used_idr)],
    ["Credit remaining", idr(sale.wallet_credit_remaining_idr)],
    ["Credit draw", idr(sale.wallet_credit_draw_idr)],
    ["Bonus credit", idr(sale.wallet_bonus_credit_idr)],
    ["Wallet 1 draw", idr(sale.wallet_1_draw_idr)],
    ["Wallet 1 used", idr(sale.wallet_1_used_idr)],
    ["Wallet 2 draw", idr(sale.wallet_2_draw_idr)],
    ["Wallet 2 used", idr(sale.wallet_2_used_idr)],
  ].filter(([, v]) => v != null && v !== "Rp 0") as [string, string][];

  const hasUsage = sale.total_hours != null || sale.on_court_hours != null ||
    sale.event_capacity != null || sale.resolved_coaching_rate_idr != null;

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/sales">Sales</BackLink>
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-heading text-xl text-brand-navy flex items-center gap-2"><NotionIcon name={sale.icon_name} color={sale.icon_color} size={20} className="shrink-0" /><span>{sale.title}</span></h3>
          <StatusPill status={sale.status} />
          {sale.sale_ref && (
            <span className="font-body text-[11px] px-2 py-0.5 rounded-md bg-brand-navy/[0.07] text-brand-navy font-semibold">
              {sale.sale_ref}
            </span>
          )}
          {sale.sale_role && (
            <span className="font-body text-[11px] px-2.5 py-1 rounded-full capitalize bg-brand-navy/10 text-brand-navy">
              {sale.sale_role}
            </span>
          )}
          {sale.sale_type && (
            <span className="font-body text-[11px] px-2.5 py-1 rounded-full capitalize bg-brand-burgundy/10 text-brand-burgundy">
              {sale.sale_type.replace(/_/g, " ")}
            </span>
          )}
        </div>
      </div>

      {/* Financial waterfall */}
      {money.length > 0 && (
        <Card title="Money In">
          {money.map(([l, v]) => (
            <Row key={l} label={l}>{idr(v)}</Row>
          ))}
          {sale.price_per_student_idr != null && (
            <Row label="Per student">{idr(sale.price_per_student_idr)}</Row>
          )}
        </Card>
      )}

      {splits.length > 0 && (
        <Card title="Splits & Rates">
          {splits.map(([l, v]) => (
            <Row key={l} label={l}>{pct(v)}</Row>
          ))}
          {sale.court_hourly_rate_idr != null && (
            <Row label="Court rate">{idr(sale.court_hourly_rate_idr)}/hr</Row>
          )}
          {sale.resolved_coaching_rate_idr != null && (
            <Row label="Coach rate">{idr(sale.resolved_coaching_rate_idr)}/hr</Row>
          )}
        </Card>
      )}

      {nets.length > 0 && (
        <Card title="Distribution">
          {nets.map(([l, v]) => (
            <Row key={l} label={l}>{idr(v)}</Row>
          ))}
        </Card>
      )}

      {hasUsage && (
        <Card title="Usage">
          {sale.event_capacity != null && <Row label="Capacity">{sale.event_capacity}</Row>}
          {sale.paid_students != null && <Row label="Paid students">{sale.paid_students}</Row>}
          {sale.total_hours != null && <Row label="Total hours">{sale.total_hours}</Row>}
          {sale.on_court_hours != null && <Row label="On court">{sale.on_court_hours}</Row>}
          {sale.effective_coaching_rate_idr != null && (
            <Row label="Effective coach rate">{idr(sale.effective_coaching_rate_idr)}/hr</Row>
          )}
        </Card>
      )}

      {walletRows.length > 0 && (
        <Card title="Wallet">
          {walletRows.map(([l, v]) => (
            <Row key={l} label={l}>{v}</Row>
          ))}
        </Card>
      )}

      {/* Payment */}
      <Card title="Payment">
        {sale.financial_route && <Row label="Route"><span className="capitalize">{cap(sale.financial_route)}</span></Row>}
        {sale.payment_channel && <Row label="Channel"><span className="capitalize">{cap(sale.payment_channel)}</span></Row>}
        {sale.paid_to && <Row label="Paid to"><span className="capitalize">{cap(sale.paid_to)}</span></Row>}
        {sale.payment_processing_status && (
          <Row label="Processing"><span className="capitalize">{cap(sale.payment_processing_status)}</span></Row>
        )}
        {sale.revenue_date && <Row label="Revenue date">{dtFmt.format(new Date(sale.revenue_date))} WIB</Row>}
        {sale.payment_date && <Row label="Payment date">{dateFmt.format(new Date(sale.payment_date))}</Row>}
        {sale.confirmed_at && <Row label="Confirmed">{dtFmt.format(new Date(sale.confirmed_at))}</Row>}
        {sale.payment_verified_at && <Row label="Verified">{dtFmt.format(new Date(sale.payment_verified_at))}</Row>}
        {sale.payment_key && <Row label="Payment key"><span className="font-mono text-xs">{sale.payment_key}</span></Row>}
        {sale.payment_v1_ledger_eligible && <Row label="V1 ledger">Eligible</Row>}
        {sale.payment_verification_note && <Row label="Note">{sale.payment_verification_note}</Row>}
        {verifiedBy.map((p) => (
          <Row key={p.id} label="Verified by">
            <Link href={`/admin-panel/people/${p.id}`} className="text-brand-burgundy">{personName(p)}</Link>
          </Row>
        ))}
      </Card>

      {(sale.cancelled_by || sale.discount_reasons?.length || sale.discount_explanation) && (
        <Card title="Adjustments">
          {sale.cancelled_by && <Row label="Cancelled by"><span className="capitalize">{sale.cancelled_by}</span></Row>}
          {sale.discount_reasons?.length > 0 && (
            <Row label="Discount">
              <span className="flex gap-1.5 flex-wrap">
                {sale.discount_reasons.map((r: string) => (
                  <span key={r} className="px-2 py-0.5 rounded-full bg-brand-yellow/20 text-brand-burgundy text-xs">
                    {r}
                  </span>
                ))}
              </span>
            </Row>
          )}
          {sale.discount_explanation && <Row label="Explanation">{sale.discount_explanation}</Row>}
        </Card>
      )}

      {sale.shadow_validation_state && (
        <Card title="Validation">
          <Row label="Shadow state"><span className="capitalize">{sale.shadow_validation_state}</span></Row>
          {sale.shadow_expected_coach_fee_idr != null && (
            <Row label="Expected fee">{idr(sale.shadow_expected_coach_fee_idr)}</Row>
          )}
          {sale.shadow_expected_coach_fee_2_idr != null && (
            <Row label="Expected fee 2">{idr(sale.shadow_expected_coach_fee_2_idr)}</Row>
          )}
        </Card>
      )}

      {/* Ledger entries */}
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
                    {idr(e.signed_amount_idr) ?? "—"}
                  </span>
                  {e.payment_status && <StatusPill status={e.payment_status} />}
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Invoices */}
      {invoices.length > 0 && (
        <Card title={`Invoices (${invoices.length})`}>
          {invoices.map((v) => (
            <ListRow
              key={v.id}
              href={`/admin-panel/invoices/${v.id}`}
              title={v.title.replace(/_/g, " — ")}
              sub={v.invoice_ref ?? undefined}
              right={
                <>
                  <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                    {idr(v.net_payable_idr) ?? "—"}
                  </span>
                  {v.status && <StatusPill status={v.status} />}
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Related */}
      {events.length > 0 && (
        <Card title={`Events (${events.length})`}>
          {events.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/events/${e.id}`}
              title={e.title}
              sub={e.scheduled_start ? dtFmt.format(new Date(e.scheduled_start)) : "Unscheduled"}
              right={<StatusPill status={e.status} />}
            />
          ))}
        </Card>
      )}

      {students.length > 0 && (
        <Card title={`Students (${students.length})`}>
          {students.map((p) => (
            <ListRow key={p.id} href={`/admin-panel/people/${p.id}`} title={personName(p)} />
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

      {coaches.length > 0 && (
        <Card title={`Coaches (${coaches.length})`}>
          {coaches.map((p) => (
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

      {(priceList || group || item || wallet2 || wallet2Item) && (
        <Card title="Links">
          {priceList && (
            <Row label="Rate card">
              {[priceList.framework_version, priceList.period].filter(Boolean).join(" · ")}
            </Row>
          )}
          {group && (
            <ListRow href={`/admin-panel/sales/${group.id}`} title={group.title} sub={`Group · ${group.sale_ref ?? ""}`} />
          )}
          {item && (
            <ListRow href={`/admin-panel/sales/${item.id}`} title={item.title} sub={`Item · ${item.sale_ref ?? ""}`} />
          )}
          {wallet2 && (
            <ListRow href={`/admin-panel/sales/${wallet2.id}`} title={wallet2.title} sub={`Wallet 2 · ${wallet2.sale_ref ?? ""}`} />
          )}
          {wallet2Item && (
            <ListRow href={`/admin-panel/sales/${wallet2Item.id}`} title={wallet2Item.title} sub={`Wallet 2 item · ${wallet2Item.sale_ref ?? ""}`} />
          )}
        </Card>
      )}
    </div>
  );
}
