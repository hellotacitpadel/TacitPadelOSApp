import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import SalesFilters from "@/components/dashboard/sales-filters";
import SalesSections from "@/components/dashboard/sales-sections";
import SalesDirectory, {
  type DirectorySale,
} from "@/components/dashboard/sales-directory";

const PAGE_SIZE = 50;
const TZ = "Asia/Jakarta";

const TYPE_LABELS: Record<string, string> = {
  private_lesson: "Private Lesson",
  hybrid_lesson: "Hybrid Lesson",
  clinic: "Clinic",
  match_with_coach: "Match with Coach",
  play_with_coach: "Play with Coach",
  player_academy: "Player Academy",
  coaches_academy: "Coaches Academy",
  tacit_socials: "Tacit Socials",
  mini_tournaments: "Mini Tournaments",
  beat_the_coach: "Beat the Coach",
  overseas_club: "Overseas Club",
};

function wibDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(iso));
}

export default async function SalesPage({
  searchParams,
}: {
  searchParams: {
    q?: string;
    status?: string;
    filter?: string;
    role?: string;
    type?: string;
    channel?: string;
    paidto?: string;
    processing?: string;
    sort?: string;
    page?: string;
  };
}) {
  const { supabase } = await requireRole("staff");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const status = searchParams.status ?? "";
  const filter = searchParams.filter ?? "";
  const role = searchParams.role ?? "";
  const type = searchParams.type ?? "";
  const channel = searchParams.channel ?? "";
  const paidto = searchParams.paidto ?? "";
  const processing = searchParams.processing ?? "";
  const sort = searchParams.sort ?? "recent";
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const { data: sales } = await supabase
    .from("sales")
    .select(
      "id, title, sale_ref, status, sale_type, sale_role, revenue_date, payment_channel, paid_to, payment_processing_status, final_charged_price_idr, total_income_idr, icon_name, icon_color, created_at"
    );
  const all = sales ?? [];

  // ---- Analytics ----
  const now = new Date();
  const monthKey = wibDay(now.toISOString()).slice(0, 7);
  const thisMonth = all.filter(
    (s) => s.revenue_date && wibDay(s.revenue_date).startsWith(monthKey)
  );
  const statusCount = (s: string) => all.filter((x) => x.status === s).length;
  const roleCount = (r: string) => all.filter((x) => x.sale_role === r).length;
  const statusBreakdown = ["confirmed", "cancelled", "late_cancellation", "no_show"]
    .map((s) => ({ label: s, count: statusCount(s) }))
    .filter((b) => b.count > 0);
  const typeBreakdown = Object.keys(TYPE_LABELS)
    .map((t) => ({ label: t, count: all.filter((s) => s.sale_type === t).length }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);
  const channelBreakdown = [
    ...new Set(all.map((s) => s.payment_channel).filter(Boolean)),
  ]
    .map((c) => ({ label: c as string, count: all.filter((s) => s.payment_channel === c).length }))
    .sort((a, b) => b.count - a.count);
  const incomeByType = Object.keys(TYPE_LABELS)
    .map((t) => ({
      label: t,
      count: all
        .filter((s) => s.sale_type === t && s.sale_role === "revenue")
        .reduce((sum, s) => sum + (s.total_income_idr ?? 0), 0),
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);
  const incomeTotal = incomeByType.reduce((s, b) => s + b.count, 0);

  // ---- Filters ----
  let rows = all;
  if (status) rows = rows.filter((s) => s.status === status);
  if (role) rows = rows.filter((s) => s.sale_role === role);
  if (type) rows = rows.filter((s) => s.sale_type === type);
  if (channel) rows = rows.filter((s) => s.payment_channel === channel);
  if (paidto) rows = rows.filter((s) => s.paid_to === paidto);
  if (processing) rows = rows.filter((s) => s.payment_processing_status === processing);
  if (filter === "month")
    rows = rows.filter(
      (s) => s.revenue_date && wibDay(s.revenue_date).startsWith(monthKey)
    );
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((s) =>
      words.every((w) =>
        [s.title, s.sale_ref].filter(Boolean).join(" ").toLowerCase().includes(w)
      )
    );
  }

  // ---- Sort ----
  const ts = (s: (typeof all)[number]) =>
    s.revenue_date ? new Date(s.revenue_date).getTime() : null;
  rows = [...rows].sort((a, b) => {
    if (sort === "value")
      return (b.final_charged_price_idr ?? -Infinity) - (a.final_charged_price_idr ?? -Infinity);
    if (sort === "newest")
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    const ta = ts(a), tb = ts(b);
    if (sort === "oldest") return (ta ?? Infinity) - (tb ?? Infinity);
    return (tb ?? -Infinity) - (ta ?? -Infinity); // recent (default)
  });

  // ---- Paginate ----
  const count = rows.length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const pageRows: DirectorySale[] = rows
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    .map((s) => ({
      id: s.id,
      title: s.title,
      sale_ref: s.sale_ref,
      status: s.status,
      sale_type: s.sale_type,
      sale_role: s.sale_role,
      revenue_date: s.revenue_date,
      payment_channel: s.payment_channel,
      final_charged_price_idr: s.final_charged_price_idr,
      icon_name: s.icon_name,
      icon_color: s.icon_color,
    }));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, status, filter, role, type, channel, paidto, processing }))
      if (v) params.set(k, v);
    if (sort !== "recent") params.set("sort", sort);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `/admin-panel/sales${qs ? `?${qs}` : ""}`;
  };

  return (
    <ModulePage
      title="Sales"
      subtitle="Per-student transactions — revenue, costs, and wallets."
      icon="sales"
      emptyText="No sales recorded yet."
    >
      <SalesSections
        stats={[
          { key: "total", label: "Total", value: all.length },
          { key: "confirmed", label: "Confirmed", value: statusCount("confirmed") },
          { key: "revenue", label: "Revenue", value: roleCount("revenue") },
          { key: "cost", label: "Cost", value: roleCount("cost") },
          { key: "wallet", label: "Wallet", value: roleCount("wallet") },
          { key: "month", label: "This month", value: thisMonth.length },
        ]}
        statusBreakdown={statusBreakdown}
        typeBreakdown={typeBreakdown}
        channelBreakdown={channelBreakdown}
        incomeBreakdown={incomeByType}
        incomeTotal={incomeTotal}
        total={all.length}
      >
        <SalesFilters status={status} q={q} />

        {(status || filter || role || type || channel || paidto || processing) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[
              status,
              role,
              filter === "month" ? "this month" : filter,
              TYPE_LABELS[type] ?? "",
              channel,
              paidto,
              processing,
            ]
              .filter(Boolean)
              .map((f) => (
                <span
                  key={f}
                  className="font-body text-xs px-2.5 py-1 rounded-full capitalize
                    bg-brand-burgundy/10 text-brand-burgundy"
                >
                  {f.replace(/_/g, " ")}
                </span>
              ))}
            <Link
              href="/admin-panel/sales"
              className="font-body text-xs text-brand-burgundy underline underline-offset-2"
            >
              clear
            </Link>
          </div>
        )}

        {pageRows.length > 0 ? (
          <SalesDirectory sales={pageRows} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No sales match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {status && <span> in {status.replace(/_/g, " ")}</span>}
            </p>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            {page > 1 ? (
              <Link
                href={pageHref(page - 1)}
                className="min-h-[44px] px-5 rounded-full bg-white border border-brand-grey/15
                  font-body text-sm text-brand-navy flex items-center gap-1.5
                  hover:border-brand-burgundy/40 active:scale-95 transition-all"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
                Prev
              </Link>
            ) : (
              <span className="min-h-[44px] px-5 rounded-full bg-brand-grey/[0.06]
                font-body text-sm text-brand-grey/40 flex items-center">Prev</span>
            )}
            <span className="font-body text-sm text-brand-grey tabular-nums">
              {page} / {totalPages}
            </span>
            {page < totalPages ? (
              <Link
                href={pageHref(page + 1)}
                className="min-h-[44px] px-5 rounded-full bg-brand-burgundy
                  font-body text-sm text-brand-off-white flex items-center gap-1.5
                  hover:bg-brand-burgundy/90 active:scale-95 transition-all shadow-sm"
              >
                Next
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            ) : (
              <span className="min-h-[44px] px-5 rounded-full bg-brand-grey/[0.06]
                font-body text-sm text-brand-grey/40 flex items-center">Next</span>
            )}
          </div>
        )}
      </SalesSections>
    </ModulePage>
  );
}
