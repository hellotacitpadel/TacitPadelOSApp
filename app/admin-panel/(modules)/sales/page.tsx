import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import SalesFilters from "@/components/dashboard/sales-filters";
import SalesSections from "@/components/dashboard/sales-sections";
import SalesDirectory, {
  SalesTablePrefsProvider,
  type DirectorySale,
} from "@/components/dashboard/sales-directory";
import SaleNew from "@/components/dashboard/sale-new";
import EventActivityList, { SALE_FIELD_LABELS } from "@/components/dashboard/event-activity";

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
    area?: string;
    month?: string;
    period?: string;
    sort?: string;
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
  const area = searchParams.area ?? "";
  const month = searchParams.month ?? "";
  const period = searchParams.period ?? "all";
  const sort = searchParams.sort ?? "recent";

  const { data: sales } = await supabase
    .from("sales")
    .select(
      "id, title, sale_ref, status, sale_type, sale_role, revenue_date, payment_channel, paid_to, payment_processing_status, final_charged_price_idr, total_income_idr, icon_name, icon_color, created_at, group_sale_id, item_sale_id, tacit_pct, club_pct, coaches_fee_idr, court_rental_idr, created_by, updated_by, updated_at, payment_date, discount_reasons, discount_explanation, payment_verified_at"
    );
  const all = sales ?? [];

  // Resolve Group/Item self-relations to their sale titles + icons
  const saleTitles = new Map(
    all.map((s) => [
      s.id,
      {
        title: s.title as string,
        icon_name: s.icon_name as string | null,
        icon_color: s.icon_color as string | null,
      },
    ])
  );
  const relIds = [
    ...new Set(
      all.flatMap((s) => [s.group_sale_id, s.item_sale_id]).filter(Boolean) as string[]
    ),
  ].filter((id) => !saleTitles.has(id));
  for (let i = 0; i < relIds.length; i += 200) {
    const { data: rels } = await supabase
      .from("sales")
      .select("id, title, icon_name, icon_color")
      .in("id", relIds.slice(i, i + 200));
    for (const r of rels ?? [])
      saleTitles.set(r.id, {
        title: r.title,
        icon_name: r.icon_name,
        icon_color: r.icon_color,
      });
  }

  // Payment Verified By → junction to people
  const { data: pvb } = await supabase
    .from("sales_payment_verified_by")
    .select("sale_id, person_id");
  const personIds = [...new Set((pvb ?? []).map((r) => r.person_id))];
  const { data: persons } = personIds.length
    ? await supabase
        .from("people")
        .select("id, first_name, last_name")
        .in("id", personIds)
    : { data: [] };
  const nameByPid = new Map(
    (persons ?? []).map((p) => [
      p.id,
      [p.first_name, p.last_name].filter(Boolean).join(" "),
    ])
  );
  const verifiedByNames: Record<string, string[]> = {};
  for (const r of pvb ?? []) {
    const n = nameByPid.get(r.person_id);
    if (n) (verifiedByNames[r.sale_id] ??= []).push(n);
  }

  // Linked events per sale (sales_events → events)
  const { data: evLinks } = await supabase
    .from("sales_events")
    .select("sale_id, events(id, title, icon_name, icon_color)");
  const eventsBySale = new Map<
    string,
    { id: string; title: string; icon_name: string | null; icon_color: string | null }[]
  >();
  for (const l of (evLinks ?? []) as any[]) {
    const e = l.events;
    const arr = Array.isArray(e) ? e : e ? [e] : [];
    for (const ev of arr)
      eventsBySale.set(l.sale_id, [...(eventsBySale.get(l.sale_id) ?? []), ev]);
  }

  // Functional areas per sale (sales_areas → areas), same source as events
  const { data: areaLinks } = await supabase
    .from("sales_areas")
    .select("sale_id, areas(name)");
  const areasBySale = new Map<string, string[]>();
  for (const l of (areaLinks ?? []) as any[]) {
    const a = l.areas;
    const arr = Array.isArray(a) ? a : a ? [a] : [];
    for (const ar of arr)
      areasBySale.set(l.sale_id, [...(areasBySale.get(l.sale_id) ?? []), ar.name]);
  }

  // Global audit feed — latest sale changes across the directory
  const [{ data: auditAll }, { data: peopleNames }] = await Promise.all([
    supabase.from("sale_audit").select("id, sale_id, actor, action, changes, created_at")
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
    link: saleTitles.has(a.sale_id)
      ? { href: `/admin-panel/sales/${a.sale_id}`, title: saleTitles.get(a.sale_id)!.title }
      : null,
  }));

  // ---- Analytics ----
  const now = new Date();
  const todayKey = wibDay(now.toISOString());
  const monthKey = todayKey.slice(0, 7);
  const weekEnd = new Date(Date.now() + 7 * 86400000);
  const thisMonth = all.filter(
    (s) => s.revenue_date && wibDay(s.revenue_date).startsWith(monthKey)
  );

  // Dashboard period scope — all stats/charts reslice to the window
  const inPeriod = (s: (typeof all)[number]) => {
    if (period === "all") return true;
    if (!s.revenue_date) return false;
    const day = wibDay(s.revenue_date);
    if (period === "today") return day === todayKey;
    if (period === "week") return day >= todayKey && new Date(s.revenue_date) <= weekEnd;
    if (period === "month") return day.slice(0, 7) === monthKey;
    return true;
  };
  const scoped = all.filter(inPeriod);

  const statusCount = (s: string) => scoped.filter((x) => x.status === s).length;
  const roleCount = (r: string) => scoped.filter((x) => x.sale_role === r).length;
  const statusBreakdown = ["confirmed", "draft", "cancelled", "late_cancellation", "no_show"]
    .map((s) => ({ label: s, count: statusCount(s) }))
    .filter((b) => b.count > 0);
  const roleBreakdown = ["revenue", "cost", "wallet"]
    .map((r) => ({ label: r, count: roleCount(r) }))
    .filter((b) => b.count > 0);
  const typeBreakdown = Object.keys(TYPE_LABELS)
    .map((t) => ({ label: t, count: scoped.filter((s) => s.sale_type === t).length }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);
  const channelBreakdown = [
    ...new Set(scoped.map((s) => s.payment_channel).filter(Boolean)),
  ]
    .map((c) => ({ label: c as string, count: scoped.filter((s) => s.payment_channel === c).length }))
    .sort((a, b) => b.count - a.count);
  const paidToBreakdown = [
    ...new Set(scoped.map((s) => s.paid_to).filter(Boolean)),
  ]
    .map((v) => ({ label: v as string, count: scoped.filter((s) => s.paid_to === v).length }))
    .sort((a, b) => b.count - a.count);
  const incomeByType = Object.keys(TYPE_LABELS)
    .map((t) => ({
      label: t,
      count: scoped
        .filter((s) => s.sale_type === t && s.sale_role === "revenue")
        .reduce((sum, s) => sum + (s.total_income_idr ?? 0), 0),
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);
  const incomeTotal = incomeByType.reduce((s, b) => s + b.count, 0);
  // Sales per functional area, scoped to the window
  const areaCounts = new Map<string, number>();
  const scopedIds = new Set(scoped.map((s) => s.id));
  for (const [id, names] of areasBySale)
    if (scopedIds.has(id)) for (const n of names) areaCounts.set(n, (areaCounts.get(n) ?? 0) + 1);
  const areaBreakdown = [...areaCounts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  // Income per WIB month, stacked by type — column chart series (all time)
  const monthTypes = new Map<string, Map<string, number>>();
  for (const s of all)
    if (s.revenue_date && s.sale_role === "revenue") {
      const key = wibDay(s.revenue_date).slice(0, 7);
      const bucket = monthTypes.get(key) ?? new Map<string, number>();
      const income = s.total_income_idr ?? s.final_charged_price_idr ?? 0;
      if (s.sale_type) bucket.set(s.sale_type, (bucket.get(s.sale_type) ?? 0) + income);
      monthTypes.set(key, bucket);
    }
  const monthSeries = [...monthTypes.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, types]) => ({
      key,
      label: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(
        new Date(`${key}-15T00:00:00Z`)
      ),
      sub: `'${key.slice(2, 4)}`,
      count: [...types.values()].reduce((s, n) => s + n, 0),
      parts: Object.keys(TYPE_LABELS)
        .map((t) => ({ label: t, count: types.get(t) ?? 0 }))
        .filter((p) => p.count > 0),
    }));

  // ---- Filters ----
  let rows = all;
  if (status) rows = rows.filter((s) => s.status === status);
  if (role) rows = rows.filter((s) => s.sale_role === role);
  if (type) rows = rows.filter((s) => s.sale_type === type);
  if (channel) rows = rows.filter((s) => s.payment_channel === channel);
  if (paidto) rows = rows.filter((s) => s.paid_to === paidto);
  if (processing) rows = rows.filter((s) => s.payment_processing_status === processing);
  if (area)
    rows = rows.filter((s) => (areasBySale.get(s.id) ?? []).includes(area));
  if (month)
    rows = rows.filter(
      (s) => s.revenue_date && wibDay(s.revenue_date).startsWith(month)
    );
  if (filter === "month")
    rows = rows.filter(
      (s) => s.revenue_date && wibDay(s.revenue_date).startsWith(monthKey)
    );
  if (filter === "today")
    rows = rows.filter((s) => s.revenue_date && wibDay(s.revenue_date) === todayKey);
  if (filter === "week")
    rows = rows.filter(
      (s) =>
        s.revenue_date &&
        wibDay(s.revenue_date) >= todayKey &&
        new Date(s.revenue_date) <= weekEnd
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

  // The directory paginates client-side (50 at a time) so the URL stays free of ?page=.
  const pageRows: DirectorySale[] = rows.map((s) => ({
    id: s.id,
    title: s.title,
    sale_ref: s.sale_ref,
    status: s.status,
    sale_type: s.sale_type,
    sale_role: s.sale_role,
    revenue_date: s.revenue_date,
    payment_channel: s.payment_channel,
    paid_to: s.paid_to,
    payment_processing_status: s.payment_processing_status,
    final_charged_price_idr: s.final_charged_price_idr,
    icon_name: s.icon_name,
    icon_color: s.icon_color,
    created_at: s.created_at,
    group_sale_id: s.group_sale_id,
    item_sale_id: s.item_sale_id,
    tacit_pct: s.tacit_pct,
    club_pct: s.club_pct,
    coaches_fee_idr: s.coaches_fee_idr,
    court_rental_idr: s.court_rental_idr,
    created_by: s.created_by,
    updated_by: s.updated_by,
    updated_at: s.updated_at,
    payment_date: s.payment_date,
    discount_reasons: s.discount_reasons,
    discount_explanation: s.discount_explanation,
    payment_verified_at: s.payment_verified_at,
    events: eventsBySale.get(s.id) ?? [],
    areas: areasBySale.get(s.id) ?? [],
  }));

  return (
    <ModulePage
      title="Sales"
      subtitle="Per-student transactions — revenue, costs, and wallets."
      icon="sales"
      emptyText="No sales recorded yet."
      action={<SaleNew />}
    >
      <SalesTablePrefsProvider>
      <SalesSections
        controls={<SalesFilters />}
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
        roleBreakdown={roleBreakdown}
        channelBreakdown={channelBreakdown}
        paidToBreakdown={paidToBreakdown}
        areaBreakdown={areaBreakdown}
        incomeBreakdown={incomeByType}
        incomeTotal={incomeTotal}
        monthSeries={monthSeries}
        period={period}
        total={scoped.length}
        updates={
          updates.length > 0 ? (
            <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
              <EventActivityList items={updates} actorName={userNameByUid} fieldLabels={SALE_FIELD_LABELS} />
            </div>
          ) : undefined
        }
      >
        {/* Mobile: compact controls row (desktop lives in the tabs toolbar) */}
        <div className="sm:hidden flex items-center justify-end">
          <SalesFilters />
        </div>

        {(status || filter || role || type || channel || paidto || processing || area || month) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[
              status,
              role,
              filter === "month"
                ? "this month"
                : filter === "week"
                  ? "this week"
                  : filter === "today"
                    ? "today"
                    : filter,
              month &&
                new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" }).format(
                  new Date(`${month}-15T00:00:00Z`)
                ),
              TYPE_LABELS[type] ?? "",
              channel,
              paidto,
              processing,
              area,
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
          <SalesDirectory
            sales={pageRows}
            saleTitles={Object.fromEntries(saleTitles)}
            verifiedByNames={verifiedByNames}
            q={q}
          />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No sales match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {status && <span> in {status.replace(/_/g, " ")}</span>}
            </p>
          </div>
        )}
      </SalesSections>
      </SalesTablePrefsProvider>
    </ModulePage>
  );
}
