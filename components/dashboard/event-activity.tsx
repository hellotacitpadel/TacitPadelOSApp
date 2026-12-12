import Link from "next/link";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});
const idr = (n: number) => `Rp ${(n * 1000).toLocaleString("id-ID")}`;

export const FIELD_LABELS: Record<string, string> = {
  title: "Event", status: "Status", event_type: "Type", product_code: "Product",
  scheduled_start: "Scheduled", scheduled_end: "End", court_name: "Court",
  facility: "Facility", capacity: "Capacity", parent_event_id: "Parent",
  financial_route: "Route", paid_to: "Paid to", payment_channel: "Channel",
  payment_verified_at: "Verified at", published_price_per_student_idr: "Price pp",
  clinic_level: "Level", clinic_format: "Format", player_academy_tier: "PA Tier",
  cancelled_by: "Cancelled by", cancellation_notes: "Cancel notes", notes: "Notes",
};

export const SALE_FIELD_LABELS: Record<string, string> = {
  title: "Sale", sale_ref: "Ref", status: "Status", sale_type: "Type",
  sale_role: "Role", revenue_scope: "Revenue scope", clinic_level: "Level",
  player_academy_tier: "PA Tier", financial_route: "Route", paid_to: "Paid to",
  payment_channel: "Channel", payment_processing_status: "Processing",
  wallet_type: "Wallet type", created_via: "Created via",
  cancelled_by: "Cancelled by", discount_reasons: "Discounts",
  discount_explanation: "Discount note",
  tacit_pct: "Tacit %", club_pct: "Club %",
  shared_discount_pct: "Shared discount %", tacit_discount_pct: "Tacit discount %",
  vat_pct: "VAT %", court_hourly_rate_idr: "Court hourly rate",
  resolved_coaching_rate_idr: "Coaching rate",
  final_charged_price_idr: "Charged", price_per_student_idr: "Price pp",
  total_income_idr: "Total income", tacit_list_price_idr: "List price",
  court_rental_idr: "Court rental", shared_discount_idr: "Shared discount",
  tacit_discount_idr: "Tacit discount", academy_fees_idr: "Academy fees",
  vat_idr: "VAT", shared_net_sales_idr: "Shared net",
  club_net_sales_idr: "Club net", tacit_net_sales_idr: "Tacit net",
  coaches_fee_idr: "Coaches fee", court_contribution_idr: "Court contribution",
  opex_idr: "OPEX", social_impact_idr: "Social impact",
  dividends_idr: "Dividends", tacit_gross_profit_idr: "Gross profit",
  total_hours: "Hours", on_court_hours: "On-court hours",
  effective_coaching_rate_idr: "Effective coach rate",
  wallet_value_idr: "Wallet value", wallet_1_draw_idr: "Wallet 1 draw",
  wallet_2_draw_idr: "Wallet 2 draw", wallet_bonus_credit_idr: "Bonus credit",
  wallet_opening_credit_idr: "Opening credit",
  wallet_credit_remaining_idr: "Credit remaining",
  wallet_credit_used_idr: "Credit used",
  event_capacity: "Capacity", paid_students: "Paid students",
  payment_verification_note: "Verification note",
  revenue_date: "Revenue date", payment_date: "Payment date",
  confirmed_at: "Confirmed at", payment_verified_at: "Verified at",
  price_list_id: "Price list", group_sale_id: "Group", item_sale_id: "Item",
  wallet2_sale_id: "Wallet 2", wallet2_item_sale_id: "Wallet 2 item",
  icon_name: "Icon", icon_color: "Icon color",
};

export const LEDGER_FIELD_LABELS: Record<string, string> = {
  item: "Item", sale_ref: "Sale ref", record_type: "Record type",
  direction: "Direction", budget_categories: "Budget categories",
  audit_batch: "Audit batch", audit_status: "Audit status",
  payment_status: "Payment", reimbursement_status: "Reimbursement",
  reimbursement_date: "Reimbursed", recurring: "Recurring",
  recurring_status: "Recurring status", review: "Review",
  price_idr: "Price", fx_currency_used: "FX quoted",
  fx_source_currency: "FX source", fx_source_amount: "FX amount",
  fx_rate_used: "FX rate", fx_timestamp: "FX at",
  signed_amount_idr: "Signed amount", revenue_idr: "Revenue",
  cost_idr: "Cost", tacit_net_sales_idr: "Tacit net sales",
  outstanding_owed_idr: "Outstanding owed", sub_item_total_idr: "Sub-item total",
  owed_to: "Owed to", owed_type: "Owed type", owed_date: "Owed date",
  event_status: "Event status", sale_status_context: "Sale context",
  invoice_number: "Invoice", bank_reference: "Bank ref",
  note: "Note", audit_note: "Audit note",
  transaction_date: "Transacted", billing_period_start: "Billing start",
  billing_period_end: "Billing end",
  parent_ledger_id: "Parent", person_id: "Person",
  icon_name: "Icon", icon_color: "Icon color",
};

const auditValue = (col: string, v: unknown): string => {
  if (v === null || v === undefined || v === "") return "Empty";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return /_idr$/.test(col) ? idr(v) : String(v);
  if (typeof v === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
      const d = new Date(v);
      return `${dateFmt.format(d)} ${timeFmt.format(d)}`;
    }
    return v.replace(/_/g, " ");
  }
  return String(v);
};

const REL_LABELS: Record<string, string> = {
  payment_verified_by: "payment verifier",
  responsible: "assignee",
  fao: "FAO",
};
const relLabel = (r: string) => REL_LABELS[r] ?? r.replace(/_/g, " ");

export interface AuditEntry {
  id: string;
  actor: string | null;
  action: string;
  changes: Record<string, unknown> | null;
  created_at: string;
  link?: { href: string; title: string } | null;
}

export default function EventActivityList({
  items,
  actorName,
  fieldLabels = FIELD_LABELS,
}: {
  items: AuditEntry[];
  actorName: Map<string, string>;
  fieldLabels?: Record<string, string>;
}) {
  return (
    <div className="divide-y divide-brand-grey/10">
      {items.map((a) => {
        const who = (a.actor && actorName.get(a.actor)) || "Someone";
        const initial = who.trim()[0]?.toUpperCase() ?? "?";
        const ch = (a.changes ?? {}) as { relation?: string; op?: string; name?: string };
        const diffs = ch as Record<string, { old?: unknown; new?: unknown }>;
        const when = `${dateFmt.format(new Date(a.created_at))} · ${timeFmt.format(new Date(a.created_at))}`;
        return (
          <div key={a.id} className="px-4 sm:px-5 py-3 flex gap-3">
            <span className="mt-0.5 h-7 w-7 shrink-0 rounded-full bg-brand-navy/[0.07] text-brand-navy flex items-center justify-center font-body text-[11px] font-semibold">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-body text-[13px] text-brand-navy">
                <span className="font-semibold">{who}</span>
                {a.action === "relation" ? (
                  <>
                    {` ${ch.op ?? "changed"} ${relLabel(ch.relation ?? "relation")} `}
                    <span className="font-semibold">{ch.name ?? "—"}</span>
                    {a.link && " on "}
                  </>
                ) : (
                  a.action === "insert" ? " created " : " edited "
                )}
                {a.action !== "relation" && !a.link && "this record"}
                {a.link && (
                  <Link href={a.link.href} className="font-semibold text-brand-burgundy hover:underline underline-offset-2">
                    {a.link.title}
                  </Link>
                )}
              </p>
              {a.action === "update" && (
                <div className="mt-1 space-y-0.5">
                  {Object.entries(diffs).map(([col, d]) => {
                    // auth_user_id is an internal link flag — render the
                    // semantic change, not the raw UUID
                    if (col === "auth_user_id") {
                      return (
                        <p key={col} className="font-body text-xs text-brand-navy/70">
                          <span className="font-medium">Account</span>
                          {" · "}
                          <span className="line-through opacity-60">{d.old ? "Linked" : "Not linked"}</span>
                          {" → "}
                          <span>{d.new ? "Linked" : "Not linked"}</span>
                        </p>
                      );
                    }
                    return (
                      <p key={col} className="font-body text-xs text-brand-navy/70">
                        <span className="font-medium">{fieldLabels[col] ?? col.replace(/_/g, " ")}</span>
                        {" · "}
                        <span className="line-through opacity-60">{auditValue(col, d.old)}</span>
                        {" → "}
                        <span>{auditValue(col, d.new)}</span>
                      </p>
                    );
                  })}
                </div>
              )}
              <p className="mt-1 font-body text-[11px] text-brand-navy/45">{when}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
