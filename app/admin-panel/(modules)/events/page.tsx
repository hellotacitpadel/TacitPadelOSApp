import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import EventsFilters from "@/components/dashboard/events-filters";
import EventsSections from "@/components/dashboard/events-sections";
import EventActivityList from "@/components/dashboard/event-activity";
import EventsDirectory, {
  TablePrefsProvider,
  TableViewMenu,
  LayoutSwitcher,
  LayoutMenu,
  type DirectoryEvent,
} from "@/components/dashboard/events-directory";
import EventNew from "@/components/dashboard/event-new";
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
  padel_foundations: "Padel Foundations",
  racquet_transition: "Racquet Transition Programmes",
  childrens_programme: "Children's Programme",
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
    coach?: string;
    area?: string;
    club?: string;
    month?: string;
    period?: string;
    sort?: string;
  };
}) {
  const { supabase, user } = await requireRole("staff");

  const { data: me } = await supabase
    .from("people")
    .select("first_name, last_name")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  const creatorName = [me?.first_name, me?.last_name].filter(Boolean).join(" ").trim() || null;

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const status = searchParams.status ?? "";
  const filter = searchParams.filter ?? "";
  const kind = searchParams.kind ?? "";
  const type = searchParams.type ?? "";
  const code = searchParams.code ?? "";
  const facility = searchParams.facility ?? "";
  const coach = searchParams.coach ?? "";
  const area = searchParams.area ?? "";
  const club = searchParams.club ?? "";
  const month = searchParams.month ?? "";
  const period = searchParams.period ?? "all";
  const sort = searchParams.sort ?? "upcoming";

  // Full fetch — the hierarchy (container/session/enrollment) needs the whole
  // parent map, and ~750 rows is small enough to filter in memory.
  const [{ data: events }, { data: studentLinks }, { data: clubs }, { data: courts },
    { data: coachLinks }, { data: orgLinks }, { data: areaLinks }, { data: clubLinks },
    { data: saleLinks }, { data: peopleNames },
    { data: auditAll }] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title, status, scheduled_start, scheduled_end, event_type, product_code, facility, court_name, capacity, parent_event_id, icon_name, icon_color, created_at, updated_at, created_by, updated_by"
      ),
    supabase.from("event_students").select("event_id, people(first_name, last_name)"),
    supabase.from("clubs").select("id, acronym, name").order("acronym"),
    supabase.from("courts").select("id, club_id, name").order("name"),
    supabase.from("event_coaches").select("event_id, people(first_name, last_name, coach_level)"),
    supabase.from("event_organisations").select("event_id, organisations(name)"),
    supabase.from("event_areas").select("event_id, areas(name)"),
    supabase.from("event_clubs").select("event_id, clubs(acronym)"),
    supabase.from("sales_events").select("event_id, sales(id, title, status)"),
    supabase.from("people").select("auth_user_id, first_name, last_name")
      .not("auth_user_id", "is", null),
    supabase.from("event_audit").select("id, event_id, actor, action, changes, created_at")
      .order("created_at", { ascending: false }).limit(100),
  ]);
  const all = events ?? [];

  // Junction name maps for the table view
  const nameOf = (p: { first_name: string | null; last_name: string | null } | null) =>
    [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();
  const studentCount = new Map<string, number>();
  const studentNames = new Map<string, string[]>();
  for (const l of (studentLinks ?? []) as any[]) {
    studentCount.set(l.event_id, (studentCount.get(l.event_id) ?? 0) + 1);
    const n = nameOf(l.people);
    if (n) studentNames.set(l.event_id, [...(studentNames.get(l.event_id) ?? []), n]);
  }

  const childrenCount = new Map<string, number>();
  const titleById = new Map<string, string>();
  const iconById = new Map<string, { name: string | null; color: string | null }>();
  for (const e of all) {
    titleById.set(e.id, e.title);
    iconById.set(e.id, { name: e.icon_name, color: e.icon_color });
    if (e.parent_event_id)
      childrenCount.set(e.parent_event_id, (childrenCount.get(e.parent_event_id) ?? 0) + 1);
  }

  const coachNames = new Map<string, string[]>();
  const coachLevels = new Map<string, string[]>();
  for (const l of (coachLinks ?? []) as any[]) {
    const n = nameOf(l.people);
    if (n) coachNames.set(l.event_id, [...(coachNames.get(l.event_id) ?? []), n]);
    const lv = l.people?.coach_level as string | undefined;
    if (lv) {
      const arr = coachLevels.get(l.event_id) ?? [];
      if (!arr.includes(lv)) coachLevels.set(l.event_id, [...arr, lv]);
    }
  }
  const userNameByUid = new Map<string, string>();
  for (const p of (peopleNames ?? []) as any[]) {
    const n = nameOf(p);
    if (p.auth_user_id && n) userNameByUid.set(p.auth_user_id, n);
  }
  const updates = (auditAll ?? []).map((a) => ({
    ...a,
    link: titleById.has(a.event_id)
      ? { href: `/admin-panel/events/${a.event_id}`, title: titleById.get(a.event_id)! }
      : null,
  }));
  const orgNames = new Map<string, string[]>();
  for (const l of (orgLinks ?? []) as any[]) {
    const n = l.organisations?.name as string | undefined;
    if (n) orgNames.set(l.event_id, [...(orgNames.get(l.event_id) ?? []), n]);
  }
  const areaNames = new Map<string, string[]>();
  for (const l of (areaLinks ?? []) as any[]) {
    const n = l.areas?.name as string | undefined;
    if (n) areaNames.set(l.event_id, [...(areaNames.get(l.event_id) ?? []), n]);
  }
  const clubAcronyms = new Map<string, string[]>();
  for (const l of (clubLinks ?? []) as any[]) {
    const n = l.clubs?.acronym as string | undefined;
    if (n) clubAcronyms.set(l.event_id, [...(clubAcronyms.get(l.event_id) ?? []), n]);
  }
  const salesByEvent = new Map<string, { id: string; title: string; status: string | null }[]>();
  for (const l of (saleLinks ?? []) as any[]) {
    const s = l.sales;
    const arr = Array.isArray(s) ? s : s ? [s] : [];
    for (const sale of arr)
      salesByEvent.set(l.event_id, [...(salesByEvent.get(l.event_id) ?? []), sale]);
  }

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

  // Dashboard period scope — all stats/charts reslice to the window
  const inPeriod = (e: (typeof all)[number]) => {
    if (period === "all") return true;
    if (!e.scheduled_start) return false;
    const day = wibDay(e.scheduled_start);
    if (period === "today") return day === todayKey;
    if (period === "week") return day >= todayKey && new Date(e.scheduled_start) <= weekEnd;
    if (period === "month") return day.slice(0, 7) === todayKey.slice(0, 7);
    return true;
  };
  const scoped = all.filter(inPeriod);
  const scopedIds = new Set(scoped.map((e) => e.id));
  const scopedMap = (m: Map<string, string[]>) => {
    if (period === "all") return m;
    const out = new Map<string, string[]>();
    for (const [id, names] of m) if (scopedIds.has(id)) out.set(id, names);
    return out;
  };

  const upcoming = scoped.filter((e) => e.scheduled_start && wibDay(e.scheduled_start) >= todayKey);
  const thisWeek = upcoming.filter((e) => new Date(e.scheduled_start!) <= weekEnd);
  const statusCount = (s: string) => scoped.filter((e) => e.status === s).length;
  const statusBreakdown = ALL_STATUSES.map((s) => ({ label: s, count: statusCount(s) })).filter((b) => b.count > 0);
  const typeBreakdown = Object.keys(TYPE_LABELS)
    .map((t) => ({ label: t, count: scoped.filter((e) => e.event_type === t).length }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count);

  // Junction breakdowns — count events per linked entity name
  const countFromMap = (m: Map<string, string[]>) => {
    const c = new Map<string, number>();
    for (const names of m.values())
      for (const n of names) c.set(n, (c.get(n) ?? 0) + 1);
    return [...c.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  };
  const coachBreakdown = countFromMap(scopedMap(coachNames)).slice(0, 10);
  const coachOptions = [...new Set([...coachNames.values()].flat())].sort();
  const areaBreakdown = countFromMap(scopedMap(areaNames));
  const clubBreakdown = countFromMap(scopedMap(clubAcronyms));
  const facilityBreakdown = [...new Set(scoped.map((e) => e.facility).filter(Boolean) as string[])]
    .map((f) => ({ label: f, count: scoped.filter((e) => e.facility === f).length }))
    .sort((a, b) => b.count - a.count);
  const kindBreakdown = (["standalone", "session", "enrollment", "container"] as const)
    .map((k) => ({ label: k, count: scoped.filter((e) => kindOf(e) === k).length }))
    .filter((b) => b.count > 0);

  // Events per WIB month, stacked by type — column chart series
  const monthTypes = new Map<string, Map<string, number>>();
  for (const e of all)
    if (e.scheduled_start) {
      const key = wibDay(e.scheduled_start).slice(0, 7);
      const bucket = monthTypes.get(key) ?? new Map<string, number>();
      if (e.event_type) bucket.set(e.event_type, (bucket.get(e.event_type) ?? 0) + 1);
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
  const statuses = status.split(",").filter(Boolean);
  if (statuses.length) rows = rows.filter((e) => statuses.includes(e.status));
  const types = type.split(",").filter(Boolean);
  if (types.length) rows = rows.filter((e) => e.event_type && types.includes(e.event_type));
  if (code) rows = rows.filter((e) => e.product_code === code);
  if (facility) rows = rows.filter((e) => e.facility === facility);
  if (kind) rows = rows.filter((e) => kindOf(e) === kind);
  if (coach) rows = rows.filter((e) => (coachNames.get(e.id) ?? []).includes(coach));
  if (area) rows = rows.filter((e) => (areaNames.get(e.id) ?? []).includes(area));
  if (club) rows = rows.filter((e) => (clubAcronyms.get(e.id) ?? []).includes(club));
  if (month)
    rows = rows.filter(
      (e) => e.scheduled_start && wibDay(e.scheduled_start).slice(0, 7) === month
    );
  if (filter === "today") rows = rows.filter((e) => e.scheduled_start && wibDay(e.scheduled_start) === todayKey);
  if (filter === "upcoming") rows = rows.filter((e) => e.scheduled_start && wibDay(e.scheduled_start) >= todayKey);
  if (filter === "week")
    rows = rows.filter(
      (e) => e.scheduled_start && wibDay(e.scheduled_start) >= todayKey && new Date(e.scheduled_start) <= weekEnd
    );
  if (filter === "month")
    rows = rows.filter(
      (e) => e.scheduled_start && wibDay(e.scheduled_start).slice(0, 7) === todayKey.slice(0, 7)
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

  // ---- Attach sub-items ----
  // Sub-items never render top-level (Notion semantics): every displayed
  // parent gets its children attached underneath it. The directory paginates
  // client-side (50 at a time) so the URL stays free of ?page=.
  const rowIds = new Set(rows.map((e) => e.id));
  const topRows = rows.filter(
    (e) => !(e.parent_event_id && rowIds.has(e.parent_event_id))
  );
  const included = new Set(topRows.map((e) => e.id));
  const withChildren = [...topRows];
  let grew = true;
  while (grew) {
    grew = false;
    for (const e of rows) {
      if (e.parent_event_id && included.has(e.parent_event_id) && !included.has(e.id)) {
        included.add(e.id);
        withChildren.push(e);
        grew = true;
      }
    }
  }
  const pageRows: DirectoryEvent[] = withChildren
    .map((e) => ({
      id: e.id,
      title: e.title,
      status: e.status,
      scheduled_start: e.scheduled_start,
      scheduled_end: e.scheduled_end,
      event_type: e.event_type,
      product_code: e.product_code,
      court_name: e.court_name,
      kind: kindOf(e),
      children: childrenCount.get(e.id) ?? 0,
      students: studentCount.get(e.id) ?? 0,
      student_names: studentNames.get(e.id) ?? [],
      icon_name: e.icon_name,
      icon_color: e.icon_color,
      coaches: coachNames.get(e.id) ?? [],
      organisations: orgNames.get(e.id) ?? [],
      areas: areaNames.get(e.id) ?? [],
      club_acronyms: clubAcronyms.get(e.id) ?? [],
      parent_id: e.parent_event_id ?? null,
      parent_title: e.parent_event_id ? titleById.get(e.parent_event_id) ?? null : null,
      parent_icon_name: e.parent_event_id ? iconById.get(e.parent_event_id)?.name ?? null : null,
      parent_icon_color: e.parent_event_id ? iconById.get(e.parent_event_id)?.color ?? null : null,
      created_at: e.created_at,
      updated_at: e.updated_at,
      created_by_name: e.created_by ? userNameByUid.get(e.created_by) ?? null : null,
      updated_by_name: e.updated_by ? userNameByUid.get(e.updated_by) ?? null : null,
      coach_levels: coachLevels.get(e.id) ?? [],
      sales: salesByEvent.get(e.id) ?? [],
    }));

  return (
    <ModulePage
      title="Events"
      subtitle="Lessons, academies, and social & promotional events — schedule view."
      icon="calendar"
      emptyText="No events yet."
      action={<EventNew clubs={clubs ?? []} courts={courts ?? []} creatorName={creatorName} />}
    >
      <TablePrefsProvider>
      <EventsSections
        controls={
          <>
            <LayoutSwitcher />
            <EventsFilters coaches={coachOptions} />
            <TableViewMenu />
          </>
        }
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
        coachBreakdown={coachBreakdown}
        areaBreakdown={areaBreakdown}
        clubBreakdown={clubBreakdown}
        facilityBreakdown={facilityBreakdown}
        kindBreakdown={kindBreakdown}
        monthSeries={monthSeries}
        period={period}
        total={scoped.length}
        updates={
          updates.length > 0 ? (
            <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
              <EventActivityList items={updates} actorName={userNameByUid} />
            </div>
          ) : undefined
        }
      >
        {/* Mobile: compact controls row — layout lives under ⋯ (desktop lives in the table toolbar) */}
        <div className="sm:hidden flex items-center justify-end gap-2">
          <LayoutMenu />
          <EventsFilters coaches={coachOptions} />
        </div>

        {/* Active filter indicator */}
        {(status || filter || kind || type || code || facility || coach || area || club || month) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[
              ...statuses,
              { today: "today", week: "this week", month: "this month", upcoming: "upcoming" }[filter] ?? filter,
              kind,
              ...types.map((t) => TYPE_LABELS[t] ?? t.replace(/_/g, " ")),
              code ? code.toUpperCase() : "",
              facility,
              coach && `coach: ${coach}`,
              area && `area: ${area}`,
              club && `club: ${club}`,
              month && `month: ${month}`,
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
          <>
            {q && (
              <p className="px-1 pb-3 font-body text-[13px] text-brand-grey">
                {pageRows.length} result{pageRows.length === 1 ? "" : "s"} for &ldquo;{q}&rdquo;
              </p>
            )}
            <EventsDirectory events={pageRows} q={q} />
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No events match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {status && <span> in {status.replace(/_/g, " ")}</span>}
            </p>
          </div>
        )}

      </EventsSections>
      </TablePrefsProvider>
    </ModulePage>
  );
}
