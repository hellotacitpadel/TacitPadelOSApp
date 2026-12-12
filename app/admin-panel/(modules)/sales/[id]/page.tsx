import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill } from "@/components/dashboard/detail";
import SaleActions from "@/components/dashboard/sale-actions";
import NotionIcon from "@/components/dashboard/notion-icon";
import CalcHint from "@/components/dashboard/calc-hint";
import EventActivityList, { SALE_FIELD_LABELS } from "@/components/dashboard/event-activity";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});
const dtLong = (d: Date) => `${dateFmt.format(d)} · ${timeFmt.format(d)}`;
const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const pctSuffix = (n: number | null) => (n ? ` · ${Math.round(n * 100)}%` : "");
const cap = (s: string | null) => s?.replace(/_/g, " ") ?? null;
const titleCase = (s: string) =>
  s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const personName = (p: { first_name: string | null; last_name: string | null }) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";

export default async function SaleDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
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
    { data: auditRows },
    { data: priceList },
    { data: group },
    { data: item },
    { data: wallet2 },
    { data: wallet2Item },
  ] = await Promise.all([
    supabase.from("sales_events").select("events(id, title, status, scheduled_start, icon_name, icon_color)").eq("sale_id", sale.id),
    supabase.from("sales_students").select("people(id, first_name, last_name, title_role, coach_level, person_types)").eq("sale_id", sale.id),
    supabase.from("sales_people").select("people(id, first_name, last_name, title_role, coach_level, person_types)").eq("sale_id", sale.id),
    supabase.from("sales_coaches").select("people(id, first_name, last_name, title_role, coach_level, person_types)").eq("sale_id", sale.id),
    supabase.from("sales_organisations").select("organisations(id, name)").eq("sale_id", sale.id),
    supabase.from("sales_areas").select("areas(id, name)").eq("sale_id", sale.id),
    supabase.from("sales_payment_verified_by").select("people(id, first_name, last_name, coach_level)").eq("sale_id", sale.id),
    supabase.from("ledger_sales").select("ledger(id, item, direction, payment_status, signed_amount_idr, icon_name, icon_color)").eq("sale_id", sale.id),
    supabase.from("invoice_sales").select("invoices(id, title, invoice_ref, status, net_payable_idr)").eq("sale_id", sale.id),
    supabase.from("sale_audit").select("id, actor, action, changes, created_at").eq("sale_id", sale.id).order("created_at", { ascending: false }).limit(50),
    sale.price_list_id
      ? supabase.from("pricing").select("id, period, framework_version").eq("id", sale.price_list_id).single()
      : Promise.resolve({ data: null }),
    sale.group_sale_id
      ? supabase.from("sales").select("id, title, sale_ref, icon_name, icon_color").eq("id", sale.group_sale_id).single()
      : Promise.resolve({ data: null }),
    sale.item_sale_id
      ? supabase.from("sales").select("id, title, sale_ref, icon_name, icon_color").eq("id", sale.item_sale_id).single()
      : Promise.resolve({ data: null }),
    sale.wallet2_sale_id
      ? supabase.from("sales").select("id, title, sale_ref, icon_name, icon_color").eq("id", sale.wallet2_sale_id).single()
      : Promise.resolve({ data: null }),
    sale.wallet2_item_sale_id
      ? supabase.from("sales").select("id, title, sale_ref, icon_name, icon_color").eq("id", sale.wallet2_item_sale_id).single()
      : Promise.resolve({ data: null }),
  ]);

  const rel = <T extends { id: string }>(links: { [k: string]: unknown }[] | null, key: string) =>
    (links ?? []).flatMap((l) => {
      const v = l[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });

  const events = rel<{ id: string; title: string; status: string; scheduled_start: string | null; icon_name: string | null; icon_color: string | null }>(eventLinks, "events");
  type SalePerson = {
    id: string;
    first_name: string | null;
    last_name: string | null;
    title_role: string | null;
    coach_level: string | null;
    person_types: string[] | null;
  };
  // Merge every person junction into one list, tagged with their role in this sale
  const peopleMerged = new Map<string, { p: SalePerson; roles: Set<string> }>();
  const addPerson = (p: SalePerson, role?: string) => {
    const e = peopleMerged.get(p.id) ?? { p, roles: new Set<string>() };
    e.p = p;
    if (role) e.roles.add(role);
    peopleMerged.set(p.id, e);
  };
  for (const p of rel<SalePerson>(studentLinks, "people")) addPerson(p, "Student");
  for (const p of rel<SalePerson>(coachLinks, "people")) addPerson(p, "Coach");
  for (const p of rel<SalePerson>(peopleLinks, "people")) addPerson(p);
  const people = [...peopleMerged.values()];
  const orgs = rel<{ id: string; name: string }>(orgLinks, "organisations");
  const verifiedBy = rel<{ id: string; first_name: string | null; last_name: string | null; coach_level: string | null }>(verifiedLinks, "people");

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

  // Wallet sales — running balance computed live from linked draw sales
  const isWallet = sale.sale_role === "wallet";
  const { data: drawRows } = isWallet
    ? await supabase
        .from("sales")
        .select("id, title, sale_ref, status, revenue_date, icon_name, icon_color, group_sale_id, wallet2_sale_id, wallet_1_draw_idr, wallet_2_draw_idr")
        .or(`group_sale_id.eq.${sale.id},wallet2_sale_id.eq.${sale.id}`)
        .order("revenue_date", { ascending: true })
    : { data: null };
  const draws = (drawRows ?? []).map((d) => ({
    ...d,
    drawn:
      (d.group_sale_id === sale.id ? d.wallet_1_draw_idr : d.wallet_2_draw_idr) ?? 0,
  }));
  const walletValue = sale.wallet_value_idr ?? 0;
  const walletBonus = sale.wallet_bonus_credit_idr ?? 0;
  const openingCredit = sale.wallet_opening_credit_idr ?? walletValue + walletBonus;
  const creditUsed = draws.reduce((sum, d) => sum + d.drawn, 0);
  // Wallet credit can fund multiple product areas — union of the draws' areas
  const drawIds = draws.map((d) => d.id);
  const { data: drawAreaLinks } = isWallet && drawIds.length
    ? await supabase
        .from("sales_areas")
        .select("areas(id, name)")
        .in("sale_id", drawIds)
    : { data: null };

  // Areas — the wallet's own plus every area its draws spent in
  const areaMap = new Map<string, { id: string; name: string }>();
  for (const a of rel<{ id: string; name: string }>(areaLinks, "areas")) areaMap.set(a.id, a);
  for (const a of rel<{ id: string; name: string }>(drawAreaLinks, "areas")) areaMap.set(a.id, a);
  const areas = [...areaMap.values()];

  const balance = openingCredit - creditUsed;
  const balancePct =
    openingCredit > 0 ? Math.round((balance / openingCredit) * 100) : null;

  // Other wallets — same customer (any wallet type), with live balances
  const walletStudentIds = isWallet
    ? rel<SalePerson>(studentLinks, "people").map((p) => p.id)
    : [];
  const { data: custLinks } = isWallet && walletStudentIds.length
    ? await supabase.from("sales_students").select("sale_id").in("person_id", walletStudentIds)
    : { data: null };
  const custSaleIds = ((custLinks ?? []) as { sale_id: string }[])
    .map((l) => l.sale_id)
    .filter((id) => id !== sale.id);
  const { data: custRows } = custSaleIds.length
    ? await supabase
        .from("sales")
        .select("id, title, status, icon_name, icon_color, wallet_type, wallet_opening_credit_idr, wallet_value_idr, wallet_bonus_credit_idr")
        .eq("sale_role", "wallet")
        .in("id", custSaleIds)
    : { data: null };
  const otherWallets = custRows ?? [];
  // Live balance for each linked wallet — same draw math as the main one
  const otherIds = otherWallets.map((w) => w.id);
  const { data: otherDraws } = otherIds.length
    ? await supabase
        .from("sales")
        .select("group_sale_id, wallet2_sale_id, wallet_1_draw_idr, wallet_2_draw_idr")
        .or(`group_sale_id.in.(${otherIds.join(",")}),wallet2_sale_id.in.(${otherIds.join(",")})`)
    : { data: null };
  const usedBy = new Map<string, number>();
  for (const d of otherDraws ?? []) {
    if (d.group_sale_id)
      usedBy.set(d.group_sale_id, (usedBy.get(d.group_sale_id) ?? 0) + (d.wallet_1_draw_idr ?? 0));
    if (d.wallet2_sale_id)
      usedBy.set(d.wallet2_sale_id, (usedBy.get(d.wallet2_sale_id) ?? 0) + (d.wallet_2_draw_idr ?? 0));
  }
  const otherWalletList = otherWallets.map((w) => ({
    ...w,
    opening:
      w.wallet_opening_credit_idr ??
      (w.wallet_value_idr ?? 0) + (w.wallet_bonus_credit_idr ?? 0),
    balance:
      (w.wallet_opening_credit_idr ??
        (w.wallet_value_idr ?? 0) + (w.wallet_bonus_credit_idr ?? 0)) -
      (usedBy.get(w.id) ?? 0),
  }));
  const ledgerEntries = rel<{ id: string; item: string; direction: string | null; payment_status: string | null; signed_amount_idr: number | null; icon_name: string | null; icon_color: string | null }>(ledgerLinks, "ledger");
  const invoices = rel<{ id: string; title: string; invoice_ref: string | null; status: string | null; net_payable_idr: number | null }>(invoiceLinks, "invoices");

  // P&L waterfall — revenue → split → costs → gross profit → allocation
  const hasPL =
    !isWallet &&
    (sale.tacit_list_price_idr != null ||
      sale.total_income_idr != null ||
      sale.tacit_net_sales_idr != null);
  const marginPct =
    sale.tacit_gross_profit_idr != null && sale.tacit_net_sales_idr
      ? Math.round((sale.tacit_gross_profit_idr / sale.tacit_net_sales_idr) * 100)
      : null;
  const retainedIdr =
    sale.tacit_gross_profit_idr != null &&
    [sale.opex_idr, sale.social_impact_idr, sale.dividends_idr].some((v) => v != null)
      ? sale.tacit_gross_profit_idr -
        (sale.opex_idr ?? 0) -
        (sale.social_impact_idr ?? 0) -
        (sale.dividends_idr ?? 0)
      : null;

  const PL = {
    Section: ({ label }: { label: string }) => (
      <p className="px-4 sm:px-5 pt-4 pb-1.5 font-body text-[11px] font-semibold text-brand-grey uppercase tracking-widest">
        {label}
      </p>
    ),
    Group: ({ label, children }: { label: string; children: React.ReactNode }) => (
      <details open className="group/pl">
        <summary
          className="px-4 sm:px-5 pt-4 pb-1.5 flex items-center gap-1.5 cursor-pointer select-none list-none
            [&::-webkit-details-marker]:hidden font-body text-[11px] font-semibold text-brand-grey
            uppercase tracking-widest active:opacity-60"
        >
          <svg
            width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
            className="transition-transform duration-200 group-open/pl:rotate-90"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
          {label}
        </summary>
        {children}
      </details>
    ),
    Line: ({
      label,
      sub,
      tag,
      value,
      sign,
      hint,
    }: {
      label: string;
      sub?: string;
      tag?: React.ReactNode;
      value: number | null;
      sign?: "+" | "−";
      hint?: string;
    }) => (
      <div className="px-4 sm:px-5 py-2 flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-body text-sm text-brand-navy">{label}</p>
            {tag}
            {hint && <CalcHint text={hint} />}
          </div>
          {sub && <p className="font-body text-xs text-brand-grey">{sub}</p>}
        </div>
        <span
          className={`font-body text-sm tabular-nums shrink-0 ${
            sign ? "text-brand-grey" : "text-brand-navy"
          }`}
        >
          {value == null
            ? "—"
            : sign === "−"
              ? `(Rp ${(value * 1000).toLocaleString("id-ID")})`
              : `${sign ?? ""}Rp ${(value * 1000).toLocaleString("id-ID")}`}
        </span>
      </div>
    ),
    Total: ({
      label,
      value,
      sub,
      highlight,
      danger,
      badge,
    }: {
      label: string;
      value: number | null;
      sub?: string;
      highlight?: boolean;
      danger?: boolean;
      badge?: string;
    }) => (
      <div
        className={`px-4 sm:px-5 py-2.5 mt-1 border-t border-brand-navy/15 flex items-baseline justify-between gap-4 ${
          highlight ? "bg-brand-green/[0.06]" : danger ? "bg-red-500/[0.05]" : ""
        }`}
      >
        <div className="min-w-0 flex items-baseline gap-2 flex-wrap">
          <p
            className={`font-body text-sm font-semibold ${
              highlight ? "text-brand-green" : danger ? "text-red-600" : "text-brand-navy"
            }`}
          >
            {label}
          </p>
          {sub && <p className="font-body text-xs text-brand-grey">{sub}</p>}
        </div>
        <span className="flex items-center gap-2 shrink-0">
          {badge && (
            <span className="font-body text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-green/10 text-brand-green">
              {badge}
            </span>
          )}
          <span
            className={`font-body text-[15px] font-semibold tabular-nums ${
              highlight ? "text-brand-green" : danger ? "text-red-600" : "text-brand-navy"
            }`}
          >
            {value == null ? "—" : `Rp ${(value * 1000).toLocaleString("id-ID")}`}
          </span>
        </span>
      </div>
    ),
  };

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

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/sales">Sales</BackLink>
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-heading text-xl text-brand-navy flex items-center gap-2"><NotionIcon name={sale.icon_name} color={sale.icon_color} size={20} className="shrink-0" /><span>{sale.title}</span></h3>
          <StatusPill status={sale.status} />
          {events[0] && (
            <div className="ml-auto">
              <SaleActions
                saleId={sale.id}
                saleTitle={sale.title}
                prefill={{
                  id: sale.id,
                  eventId: events[0].id,
                  studentIds: rel<SalePerson>(studentLinks, "people").map((p) => p.id),
                  amountIdr: sale.final_charged_price_idr ?? sale.total_income_idr ?? 0,
                  paymentChannel: sale.payment_channel,
                  paidTo: sale.paid_to,
                  paymentDate: sale.payment_date
                    ? new Date(sale.payment_date).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })
                    : null,
                  discountReason: sale.discount_reasons?.[0] ?? sale.discount_explanation ?? null,
                  verified: !!sale.payment_verified_at,
                  verifier: verifiedBy[0] ?? null,
                  verificationNote: sale.payment_verification_note,
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Profit & loss statement */}
      {hasPL && (
        <Card title="Profit & Loss" collapsible>
          <div className="pb-2">
            <PL.Group label="Revenue">
            <PL.Line
              label="List price"
              tag={
                priceList ? (
                  <Link
                    href="/admin-panel/pricing"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md
                      bg-[#9F6B53]/10 text-[#9F6B53] font-body text-[10px] font-medium
                      hover:bg-[#9F6B53]/20 transition-colors"
                  >
                    <NotionIcon name="cash-register" color="brown" size={11} />
                    {[priceList.framework_version, priceList.period]
                      .filter(Boolean)
                      .join(" · ")}
                  </Link>
                ) : undefined
              }
              value={sale.tacit_list_price_idr}
            />
            {sale.academy_fees_idr != null && (
              <PL.Line label="Academy fees" value={sale.academy_fees_idr} />
            )}
            {sale.shared_discount_idr != null && (
              <PL.Line
                label={`Shared discount · ${Math.round((sale.shared_discount_pct ?? 0) * 100)}%`}
                value={sale.shared_discount_idr}
                sign="−"
              />
            )}
            {sale.tacit_discount_idr != null && (
              <PL.Line
                label={`Tacit discount · ${Math.round((sale.tacit_discount_pct ?? 0) * 100)}%`}
                value={sale.tacit_discount_idr}
                sign="−"
              />
            )}
            {sale.court_rental_idr != null && (
              <PL.Line
                label="Court rental"
                sub={
                  sale.court_hourly_rate_idr != null
                    ? `${idr(sale.court_hourly_rate_idr)}/hr`
                    : undefined
                }
                value={sale.court_rental_idr}
                sign="+"
              />
            )}
            {sale.vat_idr != null && (
              <PL.Line label={`VAT${pctSuffix(sale.vat_pct)}`} value={sale.vat_idr} sign="+" />
            )}
            </PL.Group>
            <PL.Total
              label="Total income"
              value={sale.total_income_idr ?? sale.final_charged_price_idr}
              sub={
                sale.price_per_student_idr != null
                  ? `${idr(sale.price_per_student_idr)} per student`
                  : sale.paid_to
                    ? `collected by ${cap(sale.paid_to)}`
                    : undefined
              }
            />

            {(sale.shared_net_sales_idr != null ||
              sale.coaches_fee_idr != null ||
              sale.court_contribution_idr != null ||
              sale.tacit_gross_profit_idr != null) && (
              <>
                <PL.Group label="Costs">
                {sale.club_net_sales_idr != null && sale.club_net_sales_idr !== 0 && (
                  <PL.Line
                    label={`Club share${pctSuffix(sale.club_pct)}`}
                    hint={`${Math.round((sale.club_pct ?? 0) * 100)}% × ${idr(sale.shared_net_sales_idr)} = ${idr(sale.club_net_sales_idr)}`}
                    value={sale.club_net_sales_idr}
                    sign="−"
                  />
                )}
                {sale.tacit_net_sales_idr != null && (
                  <PL.Total
                    label="Tacit net sales"
                    value={sale.tacit_net_sales_idr}
                    sub={pctSuffix(sale.tacit_pct).replace(" · ", "") + " of shared"}
                  />
                )}
                {sale.coaches_fee_idr != null && (
                  <PL.Line label="Coaches fee" value={sale.coaches_fee_idr} sign="−" />
                )}
                <PL.Line
                  label="Court contribution"
                  sub={
                    sale.court_hourly_rate_idr != null
                      ? `${idr(sale.court_hourly_rate_idr)}/hr · owed to club`
                      : "owed to club"
                  }
                  value={
                    sale.court_contribution_idr ??
                    (sale.paid_to === "tacit" ? sale.court_rental_idr : 0)
                  }
                  sign="−"
                />
                </PL.Group>
                <PL.Total
                  label="Gross profit"
                  value={sale.tacit_gross_profit_idr}
                  highlight
                  badge={marginPct != null ? `${marginPct}% margin` : undefined}
                />
              </>
            )}

            {(sale.opex_idr != null ||
              sale.social_impact_idr != null ||
              sale.dividends_idr != null) && (
              <>
                <PL.Section label="Profit allocation" />
                {sale.opex_idr != null && (
                  <PL.Line
                    label="OPEX · 30%"
                    hint={`30% × ${idr(sale.tacit_gross_profit_idr)} = ${idr(sale.opex_idr)}`}
                    value={sale.opex_idr}
                  />
                )}
                {sale.social_impact_idr != null && (
                  <PL.Line
                    label="Social impact · 10%"
                    hint={`10% × ${idr(sale.tacit_gross_profit_idr)} = ${idr(sale.social_impact_idr)}`}
                    value={sale.social_impact_idr}
                  />
                )}
                {sale.dividends_idr != null && (
                  <PL.Line
                    label="Dividends · 60%"
                    hint={`60% × ${idr(sale.tacit_gross_profit_idr)} = ${idr(sale.dividends_idr)}`}
                    value={sale.dividends_idr}
                  />
                )}
                {retainedIdr != null && retainedIdr !== 0 && (
                  <PL.Line label="Retained" value={retainedIdr} />
                )}
              </>
            )}
          </div>
        </Card>
      )}

      {/* Wallet statement — live running balance from linked draw sales */}
      {isWallet ? (
        <Card title="Wallet" collapsible>
          {sale.wallet_type && (
            <div className="px-4 sm:px-5 pt-3 pb-1 flex items-center justify-between gap-4">
              <p className="font-body text-sm text-brand-navy">Type</p>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-brand-navy/[0.06] font-body text-xs font-medium text-brand-navy capitalize">
                {cap(sale.wallet_type)}
              </span>
            </div>
          )}
          <PL.Line label="Customer paid" value={walletValue} />
          <PL.Line label="Bonus credit" value={walletBonus} sign="+" />
          <PL.Total label="Opening credit" value={openingCredit} />

          <PL.Group label={`Draws (${draws.length})`}>
            {draws.length === 0 ? (
              <p className="px-4 sm:px-5 py-2 font-body text-xs text-brand-grey">
                No draws yet — full credit available
              </p>
            ) : (
              draws.map((d) => (
                <Link
                  key={d.id}
                  href={`/admin-panel/sales/${d.id}`}
                  className="px-4 sm:px-5 py-2 flex items-center justify-between gap-3
                    hover:bg-brand-navy/[0.03] transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <NotionIcon name={d.icon_name} color={d.icon_color} size={15} className="shrink-0" />
                    <span className="min-w-0">
                      <span className="block font-body text-sm text-brand-navy line-clamp-1">
                        {d.title}
                      </span>
                      <span className="block font-body text-[11px] text-brand-grey capitalize">
                        {d.revenue_date ? dateFmt.format(new Date(d.revenue_date)) : (d.status ?? "")}
                      </span>
                    </span>
                  </span>
                  <span className="font-body text-sm tabular-nums text-brand-grey shrink-0">
                    (Rp {(d.drawn * 1000).toLocaleString("id-ID")})
                  </span>
                </Link>
              ))
            )}
          </PL.Group>
          <PL.Line label="Credit used" value={creditUsed} sign="−" />
          <PL.Total
            label="Balance remaining"
            value={balance}
            highlight={balance > 0}
            danger={balance <= 0}
            badge={balancePct != null ? `${balancePct}% left` : undefined}
          />

          {otherWalletList.length > 0 && (
            <PL.Group label={`Other wallets (${otherWalletList.length})`}>
              {otherWalletList.map((w) => (
                <Link
                  key={w.id}
                  href={`/admin-panel/sales/${w.id}`}
                  className="px-4 sm:px-5 py-2 flex items-center justify-between gap-3
                    hover:bg-brand-navy/[0.03] transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <NotionIcon name={w.icon_name} color={w.icon_color} size={15} className="shrink-0" />
                    <span className="min-w-0">
                      <span className="block font-body text-sm text-brand-navy line-clamp-1">
                        {w.title}
                      </span>
                      <span className="block font-body text-[11px] text-brand-grey capitalize">
                        {cap(w.wallet_type)}
                      </span>
                    </span>
                  </span>
                  <span className="font-body text-sm tabular-nums shrink-0">
                    <span className={`${w.balance > 0 ? "text-brand-green" : "text-brand-grey"}`}>
                      Rp {(w.balance * 1000).toLocaleString("id-ID")}
                    </span>
                  </span>
                </Link>
              ))}
            </PL.Group>
          )}
        </Card>
      ) : (
        walletRows.length > 0 && (
          <Card title="Wallet">
            {walletRows.map(([l, v]) => (
              <Row key={l} label={l}>{v}</Row>
            ))}
          </Card>
        )
      )}

      {/* Payment */}
      <Card title="Payment" collapsible>
        {sale.payment_channel && <Row label="Channel"><span className="capitalize">{cap(sale.payment_channel)}</span></Row>}
        {sale.paid_to && <Row label="Paid to"><span className="capitalize">{cap(sale.paid_to)}</span></Row>}
        {sale.revenue_date && <Row label="Revenue date">{dtLong(new Date(sale.revenue_date))} WIB</Row>}
        {sale.payment_date && <Row label="Payment date">{dateFmt.format(new Date(sale.payment_date))}</Row>}
        {sale.confirmed_at && <Row label="Confirmed">{dtLong(new Date(sale.confirmed_at))}</Row>}
        {sale.payment_verified_at && <Row label="Verified">{dtLong(new Date(sale.payment_verified_at))}</Row>}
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

      {/* All related records under one heading */}
      {(ledgerEntries.length > 0 ||
        invoices.length > 0 ||
        events.length > 0 ||
        people.length > 0 ||
        orgs.length > 0 ||
        areas.length > 0 ||
        group ||
        item ||
        wallet2 ||
        wallet2Item) && (
        <Card title="Related" collapsible>
          {ledgerEntries.length > 0 && (
            <div>
              <p className="px-4 sm:px-5 pt-3 pb-1 font-body text-[10px] font-semibold text-brand-grey uppercase tracking-widest">
                Ledger ({ledgerEntries.length})
              </p>
              <div className="divide-y divide-brand-grey/10">
                {ledgerEntries.map((e) => (
                  <ListRow
                    key={e.id}
                    href={`/admin-panel/ledger/${e.id}`}
                    title={
                      <span className="flex items-center gap-2">
                        <NotionIcon name={e.icon_name} color={e.icon_color} size={15} className="shrink-0" />
                        <span className="truncate">{e.item}</span>
                      </span>
                    }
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
              </div>
            </div>
          )}

          {invoices.length > 0 && (
            <div>
              <p className="px-4 sm:px-5 pt-3 pb-1 font-body text-[10px] font-semibold text-brand-grey uppercase tracking-widest">
                Invoices ({invoices.length})
              </p>
              <div className="divide-y divide-brand-grey/10">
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
              </div>
            </div>
          )}

          {events.length > 0 && (
            <div>
              <p className="px-4 sm:px-5 pt-3 pb-1 font-body text-[10px] font-semibold text-brand-grey uppercase tracking-widest">
                Events ({events.length})
              </p>
              <div className="divide-y divide-brand-grey/10">
                {events.map((e) => (
                  <ListRow
                    key={e.id}
                    href={`/admin-panel/events/${e.id}`}
                    title={
                      <span className="flex items-center gap-2">
                        <NotionIcon name={e.icon_name} color={e.icon_color} size={15} className="shrink-0" />
                        <span className="truncate">{e.title}</span>
                      </span>
                    }
                    sub={e.scheduled_start ? dtLong(new Date(e.scheduled_start)) : "Unscheduled"}
                    right={<StatusPill status={e.status} />}
                  />
                ))}
              </div>
            </div>
          )}

          {people.length > 0 && (
            <div>
              <p className="px-4 sm:px-5 pt-3 pb-1 font-body text-[10px] font-semibold text-brand-grey uppercase tracking-widest">
                People ({people.length})
              </p>
              <div className="divide-y divide-brand-grey/10">
                {people.map(({ p, roles }) => (
                  <ListRow
                    key={p.id}
                    href={`/admin-panel/people/${p.id}`}
                    title={
                      <span className="flex items-center gap-2">
                        <NotionIcon name="person" color="orange" size={15} className="shrink-0" />
                        <span className="truncate">{personName(p)}</span>
                      </span>
                    }
                    sub={
                      [
                        ...roles,
                        ...(p.coach_level
                          ? [titleCase(p.coach_level)]
                          : p.title_role
                            ? [p.title_role]
                            : []),
                        ...(p.person_types ?? []).map(titleCase),
                      ]
                        .filter((v) => !["n/a", "person", ""].includes(v.toLowerCase()))
                        .filter(
                          (v, i, a) =>
                            a.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i
                        )
                        .join(" · ") || undefined
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {orgs.length > 0 && (
            <div>
              <p className="px-4 sm:px-5 pt-3 pb-1 font-body text-[10px] font-semibold text-brand-grey uppercase tracking-widest">
                Organisations ({orgs.length})
              </p>
              <div className="divide-y divide-brand-grey/10">
                {orgs.map((o) => (
                  <ListRow
                    key={o.id}
                    href={`/admin-panel/organisations/${o.id}`}
                    title={
                      <span className="flex items-center gap-2">
                        <NotionIcon name="building" color="orange" size={15} className="shrink-0" />
                        <span className="truncate">{o.name}</span>
                      </span>
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {areas.length > 0 && (
            <div>
              <p className="px-4 sm:px-5 pt-3 pb-1 font-body text-[10px] font-semibold text-brand-grey uppercase tracking-widest">
                Areas ({areas.length})
              </p>
              <div className="divide-y divide-brand-grey/10">
                {areas.map((a) => (
                  <ListRow
                    key={a.id}
                    href={`/admin-panel/areas/${a.id}`}
                    title={
                      <span className="flex items-center gap-2">
                        <NotionIcon name="puzzle" color="orange" size={15} className="shrink-0" />
                        <span className="truncate">{a.name}</span>
                      </span>
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {/* Linked Sales — backref pointers; wallets already list all draws above */}
          {!isWallet && (group || item || wallet2 || wallet2Item) && (
            <div className="pb-1">
              <p className="px-4 sm:px-5 pt-3 pb-1 font-body text-[10px] font-semibold text-brand-grey uppercase tracking-widest">
                Linked Sales
              </p>
              <div className="divide-y divide-brand-grey/10">
                {group && (
                  <ListRow href={`/admin-panel/sales/${group.id}`} icon={<NotionIcon name={group.icon_name} color={group.icon_color} size={15} className="shrink-0" />} title={group.title} sub={`Group · ${group.sale_ref ?? ""}`} />
                )}
                {item && (
                  <ListRow href={`/admin-panel/sales/${item.id}`} icon={<NotionIcon name={item.icon_name} color={item.icon_color} size={15} className="shrink-0" />} title={item.title} sub={`Item · ${item.sale_ref ?? ""}`} />
                )}
                {wallet2 && (
                  <ListRow href={`/admin-panel/sales/${wallet2.id}`} icon={<NotionIcon name={wallet2.icon_name} color={wallet2.icon_color} size={15} className="shrink-0" />} title={wallet2.title} sub={`Wallet 2 · ${wallet2.sale_ref ?? ""}`} />
                )}
                {wallet2Item && (
                  <ListRow href={`/admin-panel/sales/${wallet2Item.id}`} icon={<NotionIcon name={wallet2Item.icon_name} color={wallet2Item.icon_color} size={15} className="shrink-0" />} title={wallet2Item.title} sub={`Wallet 2 item · ${wallet2Item.sale_ref ?? ""}`} />
                )}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Audit activity — Notion "Updates" equivalent */}
      {audit.length > 0 && (
        <Card title={`Activity (${audit.length})`}>
          <EventActivityList items={audit} actorName={actorName} fieldLabels={SALE_FIELD_LABELS} />
        </Card>
      )}
    </div>
  );
}
