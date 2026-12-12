import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import LedgerFilters from "@/components/dashboard/ledger-filters";
import LedgerSections from "@/components/dashboard/ledger-sections";
import LedgerDirectory, {
  LedgerTablePrefsProvider,
  type DirectoryEntry,
} from "@/components/dashboard/ledger-directory";
import EventActivityList, { LEDGER_FIELD_LABELS } from "@/components/dashboard/event-activity";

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
  updated_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  person_id: string | null;
  parent_ledger_id: string | null;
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
    month?: string;
    period?: string;
    sort?: string;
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
  const month = searchParams.month ?? "";
  const period = searchParams.period ?? "all";
  const sort = searchParams.sort ?? "recent";

  const all = await fetchAll(
    supabase,
    "id, item, sale_ref, record_type, direction, payment_status, audit_status, audit_batch, budget_categories, fx_source_currency, transaction_date, signed_amount_idr, icon_name, icon_color, created_at, updated_at, created_by, updated_by, person_id, parent_ledger_id"
  );

  // Junction maps — linked sales + areas per entry (mirrors the sales table)
  const itemById = new Map(all.map((e) => [e.id, e.item]));
  const [{ data: saleLinks }, { data: areaLinks }, { data: peopleByIds }] = await Promise.all([
    supabase.from("ledger_sales").select("ledger_id, sales(id, title, icon_name, icon_color)"),
    supabase.from("ledger_areas").select("ledger_id, areas(name)"),
    supabase.from("people").select("id, first_name, last_name"),
  ]);
  const salesByEntry = new Map<
    string,
    { id: string; title: string; icon_name: string | null; icon_color: string | null }[]
  >();
  for (const l of (saleLinks ?? []) as any[]) {
    const s = l.sales;
    const arr = Array.isArray(s) ? s : s ? [s] : [];
    for (const sale of arr)
      salesByEntry.set(l.ledger_id, [...(salesByEntry.get(l.ledger_id) ?? []), sale]);
  }
  const areasByEntry = new Map<string, string[]>();
  for (const l of (areaLinks ?? []) as any[]) {
    const a = l.areas;
    const arr = Array.isArray(a) ? a : a ? [a] : [];
    for (const ar of arr)
      areasByEntry.set(l.ledger_id, [...(areasByEntry.get(l.ledger_id) ?? []), ar.name]);
  }
  const personNameById = new Map<string, string>();
  for (const p of (peopleByIds ?? []) as any[]) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (n) personNameById.set(p.id, n);
  }

  // ---- Analytics ----
  const todayKey = wibDay(new Date().toISOString());
  const monthKey = todayKey.slice(0, 7);
  const weekEnd = new Date(Date.now() + 7 * 86400000);
  const thisMonth = all.filter(
    (e) => e.transaction_date && wibDay(e.transaction_date).startsWith(monthKey)
  );

  // Dashboard period scope — all stats/charts reslice to the window
  const inPeriod = (e: (typeof all)[number]) => {
    if (period === "all") return true;
    if (!e.transaction_date) return false;
    const day = wibDay(e.transaction_date);
    if (period === "today") return day === todayKey;
    if (period === "week") return day >= todayKey && new Date(e.transaction_date) <= weekEnd;
    if (period === "month") return day.slice(0, 7) === monthKey;
    return true;
  };
  const scoped = all.filter(inPeriod);

  const count = (fn: (e: (typeof all)[number]) => boolean) => scoped.filter(fn).length;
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
    scoped.reduce<Record<string, number>>((acc, e) => {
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
      count: scoped
        .filter((e) => e.direction === d)
        .reduce((s, e) => s + Math.abs(e.signed_amount_idr ?? 0), 0),
    }))
    .filter((b) => b.count > 0);
  const moneyTotal = moneyBreakdown.reduce((s, b) => s + b.count, 0);

  // Money per WIB month, stacked by direction — column chart series (all time)
  const monthDirs = new Map<string, Map<string, number>>();
  for (const e of all)
    if (e.transaction_date) {
      const key = wibDay(e.transaction_date).slice(0, 7);
      const bucket = monthDirs.get(key) ?? new Map<string, number>();
      const dir = e.direction ?? "incoming";
      bucket.set(dir, (bucket.get(dir) ?? 0) + Math.abs(e.signed_amount_idr ?? 0));
      monthDirs.set(key, bucket);
    }
  const monthSeries = [...monthDirs.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, dirs]) => ({
      key,
      label: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
        new Date(`${key}-15T00:00:00Z`)
      ),
      sub: `'${key.slice(2, 4)}`,
      count: [...dirs.values()].reduce((s, n) => s + n, 0),
      parts: (["incoming", "outgoing"] as const)
        .map((d) => ({ label: d, count: dirs.get(d) ?? 0 }))
        .filter((p) => p.count > 0),
    }));

  // Global audit feed — latest ledger changes across the directory
  const [{ data: auditAll }, { data: peopleNames }] = await Promise.all([
    supabase.from("ledger_audit").select("id, ledger_id, actor, action, changes, created_at")
      .order("created_at", { ascending: false }).limit(100),
    supabase.from("people").select("auth_user_id, first_name, last_name")
      .not("auth_user_id", "is", null),
  ]);
  const userNameByUid = new Map<string, string>();
  for (const p of (peopleNames ?? []) as any[]) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (p.auth_user_id && n) userNameByUid.set(p.auth_user_id, n);
  }
  const updates = (auditAll ?? []).map((a) => ({
    ...a,
    link: itemById.has(a.ledger_id)
      ? { href: `/admin-panel/ledger/${a.ledger_id}`, title: itemById.get(a.ledger_id)! }
      : null,
  }));

  // ---- Filters ----
  let rows = all;
  if (status) rows = rows.filter((e) => e.payment_status === status);
  if (direction) rows = rows.filter((e) => e.direction === direction);
  if (rectype) rows = rows.filter((e) => e.record_type === rectype);
  if (audit) rows = rows.filter((e) => e.audit_status === audit);
  if (category) rows = rows.filter((e) => (e.budget_categories ?? []).includes(category));
  if (fx) rows = rows.filter((e) => e.fx_source_currency === fx);
  if (month)
    rows = rows.filter(
      (e) => e.transaction_date && wibDay(e.transaction_date).startsWith(month)
    );
  if (filter === "month")
    rows = rows.filter(
      (e) => e.transaction_date && wibDay(e.transaction_date).startsWith(monthKey)
    );
  if (filter === "today")
    rows = rows.filter((e) => e.transaction_date && wibDay(e.transaction_date) === todayKey);
  if (filter === "week")
    rows = rows.filter(
      (e) =>
        e.transaction_date &&
        wibDay(e.transaction_date) >= todayKey &&
        new Date(e.transaction_date) <= weekEnd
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

  // The directory paginates client-side (50 at a time) so the URL stays free of ?page=.
  const pageRows: DirectoryEntry[] = rows.map((e) => ({
    id: e.id,
    item: e.item,
    sale_ref: e.sale_ref,
    record_type: e.record_type,
    direction: e.direction,
    payment_status: e.payment_status,
    audit_status: e.audit_status,
    audit_batch: e.audit_batch,
    budget_categories: e.budget_categories,
    transaction_date: e.transaction_date,
    signed_amount_idr: e.signed_amount_idr,
    icon_name: e.icon_name,
    icon_color: e.icon_color,
    created_at: e.created_at,
    updated_at: e.updated_at,
    created_by_name: e.created_by ? userNameByUid.get(e.created_by) ?? null : null,
    updated_by_name: e.updated_by ? userNameByUid.get(e.updated_by) ?? null : null,
    person_name: e.person_id ? personNameById.get(e.person_id) ?? null : null,
    parent_id: e.parent_ledger_id,
    parent_item: e.parent_ledger_id ? itemById.get(e.parent_ledger_id) ?? null : null,
    sales: salesByEntry.get(e.id) ?? [],
    areas: areasByEntry.get(e.id) ?? [],
  }));

  return (
    <ModulePage
      title="Ledger"
      subtitle="Balance sheet — income, expenses, and audit."
      icon="chart"
      emptyText="No ledger entries yet."
    >
      <LedgerTablePrefsProvider>
      <LedgerSections
        controls={<LedgerFilters />}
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
        monthSeries={monthSeries}
        period={period}
        total={scoped.length}
        updates={
          updates.length > 0 ? (
            <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
              <EventActivityList items={updates} actorName={userNameByUid} fieldLabels={LEDGER_FIELD_LABELS} />
            </div>
          ) : undefined
        }
      >
        {/* Mobile: compact controls row (desktop lives in the tabs toolbar) */}
        <div className="sm:hidden flex items-center justify-end">
          <LedgerFilters />
        </div>

        {(status || filter || direction || rectype || audit || category || fx || month) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[
              status,
              direction,
              rectype,
              audit,
              category,
              fx && `FX ${fx.toUpperCase()}`,
              month &&
                new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" }).format(
                  new Date(`${month}-15T00:00:00Z`)
                ),
              { today: "today", week: "this week", month: "this month" }[filter] ?? filter,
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
          <LedgerDirectory entries={pageRows} q={q} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No entries match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {status && <span> in {status}</span>}
            </p>
          </div>
        )}

      </LedgerSections>
      </LedgerTablePrefsProvider>
    </ModulePage>
  );
}
