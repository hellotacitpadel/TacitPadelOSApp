import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import LedgerFilters from "@/components/dashboard/ledger-filters";
import LedgerSections from "@/components/dashboard/ledger-sections";
import LedgerDirectory, {
  type DirectoryEntry,
} from "@/components/dashboard/ledger-directory";

const PAGE_SIZE = 50;
const TZ = "Asia/Jakarta";

function wibDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(iso));
}

interface LedgerRow {
  id: string;
  item: string;
  sale_ref: string | null;
  record_type: string | null;
  direction: string | null;
  payment_status: string | null;
  audit_status: string | null;
  audit_batch: string | null;
  budget_categories: string[] | null;
  fx_source_currency: string | null;
  transaction_date: string | null;
  signed_amount_idr: number | null;
  icon_name: string | null;
  icon_color: string | null;
  created_at: string;
}

async function fetchAll(
  supabase: Awaited<ReturnType<typeof requireRole>>["supabase"],
  cols: string
): Promise<LedgerRow[]> {
  const out: LedgerRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase.from("ledger").select(cols).range(from, from + 999);
    out.push(...((data ?? []) as unknown as LedgerRow[]));
    if (!data || data.length < 1000) return out;
  }
}

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: {
    q?: string;
    status?: string;
    filter?: string;
    direction?: string;
    rectype?: string;
    audit?: string;
    category?: string;
    fx?: string;
    sort?: string;
    page?: string;
  };
}) {
  const { supabase } = await requireRole("supervisor");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const status = searchParams.status ?? "";
  const filter = searchParams.filter ?? "";
  const direction = searchParams.direction ?? "";
  const rectype = searchParams.rectype ?? "";
  const audit = searchParams.audit ?? "";
  const category = searchParams.category ?? "";
  const fx = searchParams.fx ?? "";
  const sort = searchParams.sort ?? "recent";
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const all = await fetchAll(
    supabase,
    "id, item, sale_ref, record_type, direction, payment_status, audit_status, audit_batch, budget_categories, fx_source_currency, transaction_date, signed_amount_idr, icon_name, icon_color, created_at"
  );

  // ---- Analytics ----
  const monthKey = wibDay(new Date().toISOString()).slice(0, 7);
  const thisMonth = all.filter(
    (e) => e.transaction_date && wibDay(e.transaction_date).startsWith(monthKey)
  );
  const count = (fn: (e: (typeof all)[number]) => boolean) => all.filter(fn).length;
  const statusCount = (s: string) => count((e) => e.payment_status === s);
  const dirCount = (d: string) => count((e) => e.direction === d);

  const statusBreakdown = ["paid", "reconciled", "unpaid", "deferred"]
    .map((s) => ({ label: s, count: statusCount(s) }))
    .filter((b) => b.count > 0);
  const directionBreakdown = ["incoming", "outgoing"]
    .map((d) => ({ label: d, count: dirCount(d) }))
    .filter((b) => b.count > 0);
  const typeBreakdown = ["transaction", "forecast", "container"]
    .map((t) => ({ label: t, count: count((e) => e.record_type === t) }))
    .filter((b) => b.count > 0);
  const categoryBreakdown = Object.entries(
    all.reduce<Record<string, number>>((acc, e) => {
      for (const c of e.budget_categories ?? []) acc[c] = (acc[c] ?? 0) + 1;
      return acc;
    }, {})
  )
    .map(([label, c]) => ({ label, count: c }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const moneyBreakdown = ["incoming", "outgoing"]
    .map((d) => ({
      label: d,
      count: all
        .filter((e) => e.direction === d)
        .reduce((s, e) => s + Math.abs(e.signed_amount_idr ?? 0), 0),
    }))
    .filter((b) => b.count > 0);
  const moneyTotal = moneyBreakdown.reduce((s, b) => s + b.count, 0);

  // ---- Filters ----
  let rows = all;
  if (status) rows = rows.filter((e) => e.payment_status === status);
  if (direction) rows = rows.filter((e) => e.direction === direction);
  if (rectype) rows = rows.filter((e) => e.record_type === rectype);
  if (audit) rows = rows.filter((e) => e.audit_status === audit);
  if (category) rows = rows.filter((e) => (e.budget_categories ?? []).includes(category));
  if (fx) rows = rows.filter((e) => e.fx_source_currency === fx);
  if (filter === "month")
    rows = rows.filter(
      (e) => e.transaction_date && wibDay(e.transaction_date).startsWith(monthKey)
    );
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((e) =>
      words.every((w) =>
        [e.item, e.sale_ref, e.audit_batch].filter(Boolean).join(" ").toLowerCase().includes(w)
      )
    );
  }

  // ---- Sort ----
  const ts = (e: (typeof all)[number]) =>
    e.transaction_date ? new Date(e.transaction_date).getTime() : null;
  rows = [...rows].sort((a, b) => {
    if (sort === "value")
      return Math.abs(b.signed_amount_idr ?? 0) - Math.abs(a.signed_amount_idr ?? 0);
    if (sort === "newest")
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    const ta = ts(a), tb = ts(b);
    if (sort === "oldest") return (ta ?? Infinity) - (tb ?? Infinity);
    return (tb ?? -Infinity) - (ta ?? -Infinity); // recent (default)
  });

  // ---- Paginate ----
  const rowCount = rows.length;
  const totalPages = Math.max(1, Math.ceil(rowCount / PAGE_SIZE));
  const pageRows: DirectoryEntry[] = rows
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    .map((e) => ({
      id: e.id,
      item: e.item,
      sale_ref: e.sale_ref,
      record_type: e.record_type,
      direction: e.direction,
      payment_status: e.payment_status,
      audit_batch: e.audit_batch,
      transaction_date: e.transaction_date,
      signed_amount_idr: e.signed_amount_idr,
      icon_name: e.icon_name,
      icon_color: e.icon_color,
    }));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, status, filter, direction, rectype, audit, category, fx }))
      if (v) params.set(k, v);
    if (sort !== "recent") params.set("sort", sort);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `/admin-panel/ledger${qs ? `?${qs}` : ""}`;
  };

  return (
    <ModulePage
      title="Ledger"
      subtitle="Balance sheet — income, expenses, and audit."
      icon="chart"
      emptyText="No ledger entries yet."
    >
      <LedgerSections
        stats={[
          { key: "total", label: "Total", value: all.length },
          { key: "incoming", label: "Incoming", value: dirCount("incoming") },
          { key: "outgoing", label: "Outgoing", value: dirCount("outgoing") },
          { key: "paid", label: "Paid", value: statusCount("paid") },
          { key: "unpaid", label: "Unpaid", value: statusCount("unpaid"), sub: "needs attention" },
          { key: "month", label: "This month", value: thisMonth.length },
        ]}
        statusBreakdown={statusBreakdown}
        directionBreakdown={directionBreakdown}
        typeBreakdown={typeBreakdown}
        categoryBreakdown={categoryBreakdown}
        moneyBreakdown={moneyBreakdown}
        moneyTotal={moneyTotal}
        total={all.length}
      >
        <LedgerFilters status={status} q={q} />

        {(status || filter || direction || rectype || audit || category || fx) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[
              status,
              direction,
              rectype,
              audit,
              category,
              fx && `FX ${fx.toUpperCase()}`,
              filter === "month" ? "this month" : filter,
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
              href="/admin-panel/ledger"
              className="font-body text-xs text-brand-burgundy underline underline-offset-2"
            >
              clear
            </Link>
          </div>
        )}

        {pageRows.length > 0 ? (
          <LedgerDirectory entries={pageRows} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No entries match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {status && <span> in {status}</span>}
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
      </LedgerSections>
    </ModulePage>
  );
}
