import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import EventsFilters from "@/components/dashboard/events-filters";
import EventsSections from "@/components/dashboard/events-sections";
import EventsDirectory, {
  type DirectoryEvent,
} from "@/components/dashboard/events-directory";

const PAGE_SIZE = 50;
const TZ = "Asia/Jakarta";

const ALL_STATUSES = [
  "inbox",
  "rearrange",
  "pending",
  "payment_processing",
  "confirmed",
  "cancelled",
];

const TYPE_LABELS: Record<string, string> = {
  private_lesson: "Private Lesson",
  hybrid_lesson: "Hybrid Lesson",
  clinic: "Clinic",
  match_with_coach: "Match with Coach",
  play_with_coach: "Play with Coach",
  player_academy: "Player Academy",
  coaches_academy: "Coaches Academy",
  overseas_club: "Overseas Club",
  promo: "Promo",
};

function wibDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(iso));
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: {
    q?: string;
    status?: string;
    filter?: string;
    kind?: string;
    type?: string;
    code?: string;
    facility?: string;
    sort?: string;
    page?: string;
  };
}) {
  const { supabase } = await requireRole("staff");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const status = searchParams.status ?? "";
  const filter = searchParams.filter ?? "";
  const kind = searchParams.kind ?? "";
  const type = searchParams.type ?? "";
  const code = searchParams.code ?? "";
  const facility = searchParams.facility ?? "";
  const sort = searchParams.sort ?? "upcoming";
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  // Full fetch — the hierarchy (container/session/enrollment) needs the whole
  // parent map, and ~750 rows is small enough to filter in memory.
  const [{ data: events }, { data: studentLinks }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title, status, scheduled_start, event_type, product_code, facility, court_name, capacity, parent_event_id, icon_name, icon_color, created_at"
      ),
    supabase.from("event_students").select("event_id"),
  ]);
  const all = events ?? [];

  const studentCount = new Map<string, number>();
  for (const l of studentLinks ?? [])
    studentCount.set(l.event_id, (studentCount.get(l.event_id) ?? 0) + 1);

  const childrenCount = new Map<string, number>();
  for (const e of all)
    if (e.parent_event_id)
      childrenCount.set(e.parent_event_id, (childrenCount.get(e.parent_event_id) ?? 0) + 1);

  const kindOf = (e: (typeof all)[number]): DirectoryEvent["kind"] =>
    childrenCount.has(e.id)
      ? "container"
      : e.parent_event_id
        ? e.scheduled_start
          ? "session"
          : "enrollment"
        : "standalone";

  // ---- Analytics ----
  const todayKey = wibDay(new Date().toISOString());
  const weekEnd = new Date(Date.now() + 7 * 86400000);
  const upcoming = all.filter((e) => e.scheduled_start && wibDay(e.scheduled_start) >= todayKey);
  const thisWeek = upcoming.filter((e) => new Date(e.scheduled_start!) <= weekEnd);
  const statusCount = (s: string) => all.filter((e) => e.status === s).length;
  const statusBreakdown = ALL_STATUSES.map((s) => ({ label: s, count: statusCount(s) })).filter((b) => b.count > 0);
  const typeBreakdown = Object.keys(TYPE_LABELS)
    .map((t) => ({ label: t, count: all.filter((e) => e.event_type === t).length }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);

  // ---- Filters ----
  let rows = all;
  if (status) rows = rows.filter((e) => e.status === status);
  if (type) rows = rows.filter((e) => e.event_type === type);
  if (code) rows = rows.filter((e) => e.product_code === code);
  if (facility) rows = rows.filter((e) => e.facility === facility);
  if (kind) rows = rows.filter((e) => kindOf(e) === kind);
  if (filter === "upcoming") rows = rows.filter((e) => e.scheduled_start && wibDay(e.scheduled_start) >= todayKey);
  if (filter === "week")
    rows = rows.filter(
      (e) => e.scheduled_start && wibDay(e.scheduled_start) >= todayKey && new Date(e.scheduled_start) <= weekEnd
    );
  if (filter === "containers") rows = rows.filter((e) => kindOf(e) === "container");
  if (filter === "enrollments") rows = rows.filter((e) => kindOf(e) === "enrollment");
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((e) =>
      words.every((w) =>
        [e.title, e.court_name].filter(Boolean).join(" ").toLowerCase().includes(w)
      )
    );
  }

  // ---- Sort ----
  const ts = (e: (typeof all)[number]) =>
    e.scheduled_start ? new Date(e.scheduled_start).getTime() : null;
  const now = Date.now();
  rows = [...rows].sort((a, b) => {
    const ta = ts(a), tb = ts(b);
    if (sort === "recent") return (tb ?? -Infinity) - (ta ?? -Infinity);
    if (sort === "oldest") return (ta ?? Infinity) - (tb ?? Infinity);
    if (sort === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    // upcoming: future asc, then past desc, unscheduled last
    if (ta === null) return 1;
    if (tb === null) return -1;
    const fa = ta >= now, fb = tb >= now;
    if (fa !== fb) return fa ? -1 : 1;
    return fa ? ta - tb : tb - ta;
  });

  // ---- Paginate ----
  const count = rows.length;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const pageRows: DirectoryEvent[] = rows
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    .map((e) => ({
      id: e.id,
      title: e.title,
      status: e.status,
      scheduled_start: e.scheduled_start,
      event_type: e.event_type,
      product_code: e.product_code,
      court_name: e.court_name,
      kind: kindOf(e),
      children: childrenCount.get(e.id) ?? 0,
      students: studentCount.get(e.id) ?? 0,
      icon_name: e.icon_name,
      icon_color: e.icon_color,
    }));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, status, filter, kind, type, code, facility }))
      if (v) params.set(k, v);
    if (sort !== "upcoming") params.set("sort", sort);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `/admin-panel/events${qs ? `?${qs}` : ""}`;
  };

  return (
    <ModulePage
      title="Events"
      subtitle="Lessons, academies, and promos — schedule view."
      icon="calendar"
      emptyText="No events yet."
    >
      <EventsSections
        stats={[
          { key: "total", label: "Total", value: all.length },
          { key: "upcoming", label: "Upcoming", value: upcoming.length },
          { key: "week", label: "This week", value: thisWeek.length },
          { key: "confirmed", label: "Confirmed", value: statusCount("confirmed") },
          { key: "inbox", label: "Inbox", value: statusCount("inbox"), sub: "needs triage" },
          { key: "cancelled", label: "Cancelled", value: statusCount("cancelled") },
        ]}
        statusBreakdown={statusBreakdown}
        typeBreakdown={typeBreakdown}
        total={all.length}
      >
        <EventsFilters status={status} q={q} />

        {/* Active filter indicator */}
        {(status || filter || kind || type || code || facility) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[
              status,
              filter === "week" ? "this week" : filter,
              kind,
              TYPE_LABELS[type] ?? "",
              code ? code.toUpperCase() : "",
              facility,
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
              href="/admin-panel/events"
              className="font-body text-xs text-brand-burgundy underline underline-offset-2"
            >
              clear
            </Link>
          </div>
        )}

        {pageRows.length > 0 ? (
          <EventsDirectory events={pageRows} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No events match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {status && <span> in {status.replace(/_/g, " ")}</span>}
            </p>
          </div>
        )}

        {/* Pagination */}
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
      </EventsSections>
    </ModulePage>
  );
}
