import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import InvoicesFilters from "@/components/dashboard/invoices-filters";
import InvoicesSections from "@/components/dashboard/invoices-sections";
import InvoicesDirectory, {
  type DirectoryInvoice,
} from "@/components/dashboard/invoices-directory";

const PAGE_SIZE = 50;

export default async function InvoicesPage(
  props: {
    searchParams: Promise<{
      q?: string;
      status?: string;
      filter?: string;
      sort?: string;
      page?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const { supabase } = await requireRole("supervisor");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const status = searchParams.status ?? "";
  const filter = searchParams.filter ?? "";
  const sort = searchParams.sort ?? "recent";
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const { data: invoices } = await supabase
    .from("invoices")
    .select(
      "id, title, invoice_ref, status, period, invoice_date, due_date, payment_date, net_payable_idr, icon_name, icon_color, created_at"
    )
    .order("invoice_date", { ascending: false })
    .limit(5000);
  const all = invoices ?? [];

  // ---- Analytics ----
  const monthKey = new Date().toISOString().slice(0, 7);
  const thisMonth = all.filter((s) => s.invoice_date?.startsWith(monthKey));
  const statusCount = (s: string) => all.filter((x) => x.status === s).length;
  const statusBreakdown = ["paid", "sent", "draft"]
    .map((s) => ({ label: s, count: statusCount(s) }))
    .filter((b) => b.count > 0);
  const periodBreakdown = [
    ...new Set(all.map((s) => s.period).filter(Boolean)),
  ]
    .map((p) => ({ label: p as string, count: all.filter((s) => s.period === p).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const payableBreakdown = [...new Set(all.map((s) => s.period).filter(Boolean))]
    .map((p) => ({
      label: p as string,
      count: all
        .filter((s) => s.period === p)
        .reduce((sum, s) => sum + (s.net_payable_idr ?? 0), 0),
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const payableTotal = payableBreakdown.reduce((s, b) => s + b.count, 0);

  // ---- Filters ----
  let rows = all;
  if (status) rows = rows.filter((s) => s.status === status);
  if (filter === "month")
    rows = rows.filter((s) => s.invoice_date?.startsWith(monthKey));
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((s) =>
      words.every((w) =>
        [s.title, s.invoice_ref, s.period].filter(Boolean).join(" ").toLowerCase().includes(w)
      )
    );
  }

  // ---- Sort ----
  rows = [...rows].sort((a, b) => {
    if (sort === "value")
      return (b.net_payable_idr ?? -Infinity) - (a.net_payable_idr ?? -Infinity);
    if (sort === "newest")
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    const ta = a.invoice_date ? new Date(a.invoice_date).getTime() : null;
    const tb = b.invoice_date ? new Date(b.invoice_date).getTime() : null;
    if (sort === "oldest") return (ta ?? Infinity) - (tb ?? Infinity);
    return (tb ?? -Infinity) - (ta ?? -Infinity); // recent (default)
  });

  // ---- Paginate ----
  const count = rows.length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const pageRows: DirectoryInvoice[] = rows
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    .map((s) => ({
      id: s.id,
      title: s.title,
      invoice_ref: s.invoice_ref,
      status: s.status,
      period: s.period,
      invoice_date: s.invoice_date,
      due_date: s.due_date,
      net_payable_idr: s.net_payable_idr,
      icon_name: s.icon_name,
      icon_color: s.icon_color,
    }));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, status, filter }))
      if (v) params.set(k, v);
    if (sort !== "recent") params.set("sort", sort);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `/admin-panel/invoices${qs ? `?${qs}` : ""}`;
  };

  return (
    <ModulePage
      title="Invoices"
      subtitle="Customer invoices — INV-TP refs, periods, and payment status."
      icon="receipt"
      emptyText="No invoices yet."
    >
      <InvoicesSections
        stats={[
          { key: "total", label: "Total", value: all.length },
          { key: "paid", label: "Paid", value: statusCount("paid") },
          { key: "sent", label: "Sent", value: statusCount("sent") },
          { key: "draft", label: "Draft", value: statusCount("draft"), sub: "needs review" },
          { key: "month", label: "This month", value: thisMonth.length },
        ]}
        statusBreakdown={statusBreakdown}
        periodBreakdown={periodBreakdown}
        payableBreakdown={payableBreakdown}
        payableTotal={payableTotal}
        total={all.length}
      >
        <InvoicesFilters status={status} q={q} />

        {(status || filter) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[status, filter === "month" ? "this month" : filter]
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
              href="/admin-panel/invoices"
              className="font-body text-xs text-brand-burgundy underline underline-offset-2"
            >
              clear
            </Link>
          </div>
        )}

        {pageRows.length > 0 ? (
          <InvoicesDirectory invoices={pageRows} q={q} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No invoices match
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
      </InvoicesSections>
    </ModulePage>
  );
}
