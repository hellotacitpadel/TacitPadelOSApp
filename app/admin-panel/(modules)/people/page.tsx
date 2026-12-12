import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import PeopleFilters from "@/components/dashboard/people-filters";
import PeopleSections from "@/components/dashboard/people-sections";
import PeopleDirectory, {
  TablePrefsProvider,
} from "@/components/dashboard/people-directory";
import EventActivityList from "@/components/dashboard/event-activity";

const ALL_STATUSES = [
  "inbox",
  "prospect",
  "active",
  "dormant",
  "alumni",
  "revisit",
  "blocked",
  "archived",
];

const TZ = "Asia/Jakarta";
const wibDay = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(iso));

export default async function PeoplePage(
  props: {
    searchParams: Promise<{
      q?: string;
      status?: string;
      filter?: string;
      type?: string;
      level?: string;
      interest?: string;
      account?: string;
      gender?: string;
      period?: string;
      sort?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const { supabase, roles } = await requireRole("staff");
  const canSeeHR = roles.some((r) => r === "supervisor" || r === "admin");

  const q = (searchParams.q ?? "")
    .replace(/[(),'";\\%_“”]/g, "")
    .trim();
  const status = searchParams.status ?? "";
  const statuses = status.split(",").filter((s) => (ALL_STATUSES as string[]).includes(s));
  const filter = searchParams.filter ?? "";
  const type = searchParams.type ?? "";
  const level = searchParams.level ?? "";
  const interest = searchParams.interest ?? "";
  const account = searchParams.account ?? "";
  const gender = searchParams.gender ?? "";
  const period = searchParams.period ?? "all";

  const firstOfMonth = new Date();
  firstOfMonth.setDate(1);
  firstOfMonth.setHours(0, 0, 0, 0);

  // Period scope (WIB) — analytics show the cohort added in the window
  const nowDay = wibDay(new Date().toISOString());
  const weekStartDay = wibDay(new Date(Date.now() - 6 * 86400000).toISOString());
  const monthKey = nowDay.slice(0, 7);
  const inPeriod = (iso: string | null | undefined) => {
    if (period === "all") return true;
    if (!iso) return false;
    const d = wibDay(iso);
    if (period === "today") return d === nowDay;
    if (period === "week") return d >= weekStartDay;
    if (period === "month") return d.slice(0, 7) === monthKey;
    return true;
  };

  // Filtered directory — the full filtered set goes to the table, which
  // reveals rows in pages on scroll (same pattern as events/clubs).
  let listQuery = supabase
    .from("people")
    .select(
      "id, first_name, last_name, email, phone, status, coach_level, auth_user_id, person_types, dob, interests, notion_user_id, aka, title_role, instagram, preferred_communication, gender, languages, tribe_number, joined_tacit_tribe, tshirt_size, medical, additional_information"
    );

  if (statuses.length) listQuery = listQuery.in("status", statuses);
  if (filter === "coaches") listQuery = listQuery.not("coach_level", "is", null);
  if (filter === "accounts") listQuery = listQuery.not("auth_user_id", "is", null);
  if (filter === "new")
    listQuery = listQuery.gte("created_at", firstOfMonth.toISOString());

  // Filter-sheet params
  if (type === "Person") listQuery = listQuery.contains("person_types", ["Person"]);
  if (type === "AI")
    listQuery = listQuery.overlaps("person_types", [
      "AI: Creative", "AI: Governance", "AI: Knowledge", "AI: Leadership",
      "AI: Operations", "AI: Panel", "AI: Persona", "AI: Risk", "AI: Sport",
      "AI: Strategy", "AI: Systems", "AI: Team", "AI: Technology",
    ]);
  if (level) listQuery = listQuery.eq("coach_level", level);
  if (interest) listQuery = listQuery.contains("interests", [interest]);
  if (account === "yes") listQuery = listQuery.not("auth_user_id", "is", null);
  if (account === "no") listQuery = listQuery.is("auth_user_id", null);
  if (gender) listQuery = listQuery.eq("gender", gender);

  // Search is client-side (ModuleSearchProvider) — typing must not trigger
  // a server navigation; ?q= is only a URL-level bookmark.


  // Sort
  const sort = searchParams.sort ?? "name_asc";
  if (sort === "name_desc")
    listQuery = listQuery.order("first_name", { ascending: false });
  else if (sort === "newest")
    listQuery = listQuery.order("created_at", { ascending: false });
  else if (sort === "oldest")
    listQuery = listQuery.order("created_at", { ascending: true });
  else if (sort === "updated")
    listQuery = listQuery.order("updated_at", { ascending: false });
  else listQuery = listQuery.order("first_name", { ascending: true });

  const [
    { data: people },
    { data: allPeople },
    { data: evStudentLinks }, { data: evCoachLinks }, { data: evPeopleLinks },
    { data: saStudentLinks }, { data: saPeopleLinks }, { data: saCoachLinks }, { data: saVerifiedLinks },
    { data: ldPeopleLinks }, { data: ldOwnedLinks },
    { data: invPeopleLinks },
    { data: tkRespLinks }, { data: tkPeopleLinks },
    { data: areaPeopleLinks },
    { data: empProfiles },
  ] = await Promise.all([
    listQuery,
    supabase
      .from("people")
      .select("id, first_name, last_name, status, coach_level, auth_user_id, person_types, interests, gender, created_at"),
    supabase.from("event_students").select("person_id, events(id, title, icon_name, icon_color)"),
    supabase.from("event_coaches").select("person_id, events(id, title, icon_name, icon_color)"),
    supabase.from("event_people").select("person_id, events(id, title, icon_name, icon_color)"),
    supabase.from("sales_students").select("person_id, sales(id, title, icon_name, icon_color)"),
    supabase.from("sales_people").select("person_id, sales(id, title, icon_name, icon_color)"),
    supabase.from("sales_coaches").select("person_id, sales(id, title, icon_name, icon_color)"),
    supabase.from("sales_payment_verified_by").select("person_id, sales(id, title, icon_name, icon_color)"),
    supabase.from("ledger_people").select("person_id, ledger(id, item, icon_name, icon_color)"),
    supabase.from("ledger").select("id, person_id, item, icon_name, icon_color").not("person_id", "is", null),
    supabase.from("invoice_people").select("person_id, invoices(id, title, icon_name, icon_color)"),
    supabase.from("task_responsible").select("person_id, tasks(id, title, icon_name, icon_color)"),
    supabase.from("task_people").select("person_id, tasks(id, title, icon_name, icon_color)"),
    supabase.from("people_areas").select("person_id, areas(id, name)"),
    canSeeHR
      ? supabase.from("employee_profiles").select("id, person_id, name, icon_name, icon_color").not("person_id", "is", null)
      : Promise.resolve({ data: [] }),
  ]);

  // Linked-record maps — Notion relation columns on the people table
  const embed = <T,>(r: T | T[] | null): T[] =>
    Array.isArray(r) ? r : r ? [r] : [];
  const pushLink = (
    map: Map<string, { id: string; title: string; icon_name: string | null; icon_color: string | null; href: string }[]>,
    pid: string | null,
    item: { id: string; title: string; icon_name: string | null; icon_color: string | null; href: string } | null
  ) => {
    if (!pid || !item) return;
    map.set(pid, [...(map.get(pid) ?? []), item]);
  };
  const dedup = <T extends { id: string }>(items?: T[]): T[] => {
    const seen = new Set<string>();
    return (items ?? []).filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
  };

  const eventMap = new Map<string, any[]>();
  for (const l of [...(evStudentLinks ?? []), ...(evCoachLinks ?? []), ...(evPeopleLinks ?? [])] as any[])
    for (const e of embed(l.events))
      pushLink(eventMap, l.person_id, { ...e, href: `/admin-panel/events/${e.id}` });
  const saleMap = new Map<string, any[]>();
  for (const l of [...(saStudentLinks ?? []), ...(saPeopleLinks ?? []), ...(saCoachLinks ?? []), ...(saVerifiedLinks ?? [])] as any[])
    for (const s of embed(l.sales))
      pushLink(saleMap, l.person_id, { ...s, href: `/admin-panel/sales/${s.id}` });
  const ledgerMap = new Map<string, any[]>();
  for (const l of (ldPeopleLinks ?? []) as any[])
    for (const e of embed(l.ledger))
      pushLink(ledgerMap, l.person_id, { id: e.id, title: e.item, icon_name: e.icon_name, icon_color: e.icon_color, href: `/admin-panel/ledger/${e.id}` });
  for (const e of (ldOwnedLinks ?? []) as any[])
    pushLink(ledgerMap, e.person_id, { id: e.id, title: e.item, icon_name: e.icon_name, icon_color: e.icon_color, href: `/admin-panel/ledger/${e.id}` });
  const invoiceMap = new Map<string, any[]>();
  for (const l of (invPeopleLinks ?? []) as any[])
    for (const v of embed(l.invoices))
      pushLink(invoiceMap, l.person_id, { ...v, title: (v.title ?? "").replace(/_/g, " — ") || "Invoice", href: `/admin-panel/invoices/${v.id}` });
  const taskMap = new Map<string, any[]>();
  for (const l of [...(tkRespLinks ?? []), ...(tkPeopleLinks ?? [])] as any[])
    for (const t of embed(l.tasks))
      pushLink(taskMap, l.person_id, { ...t, href: `/admin-panel/tasks/${t.id}` });
  const areaMap = new Map<string, any[]>();
  for (const l of (areaPeopleLinks ?? []) as any[])
    for (const a of embed(l.areas))
      pushLink(areaMap, l.person_id, { id: a.id, title: a.name, icon_name: "puzzle", icon_color: "orange", href: `/admin-panel/areas/${a.id}` });
  const empMap = new Map<string, any[]>();
  for (const e of (empProfiles ?? []) as any[])
    pushLink(empMap, e.person_id, { id: e.id, title: e.name ?? "Employee profile", icon_name: e.icon_name ?? "person", icon_color: e.icon_color ?? "orange", href: `/admin-panel/employees/${e.id}` });

  const peopleRows = (people ?? []).map((p) => ({
    ...p,
    events: dedup(eventMap.get(p.id)),
    sales: dedup(saleMap.get(p.id)),
    ledger: dedup(ledgerMap.get(p.id)),
    tasks: dedup(taskMap.get(p.id)),
    invoices: dedup(invoiceMap.get(p.id)),
    areas: dedup(areaMap.get(p.id)),
    employee: dedup(empMap.get(p.id)),
  }));

  // Analytics — everything scopes to people created in the selected window
  const scoped = (allPeople ?? []).filter((p) => inPeriod(p.created_at));
  const count = (pred: (p: any) => boolean) => scoped.filter(pred).length;
  const breakdown = ALL_STATUSES.map((s) => ({
    status: s,
    count: count((p) => p.status === s),
  })).filter((b) => b.count > 0);
  const typeCounts = new Map<string, number>();
  const eoiCounts = new Map<string, number>();
  const genderCounts = new Map<string, number>();
  const levelCounts = new Map<string, number>();
  for (const p of scoped) {
    const types = (p.person_types ?? []) as string[];
    typeCounts.set("People", (typeCounts.get("People") ?? 0) + (types.some((t) => t === "Person") ? 1 : 0));
    if (types.some((t) => t.startsWith("AI:")))
      typeCounts.set("AI personas", (typeCounts.get("AI personas") ?? 0) + 1);
    for (const i of (p.interests ?? []) as string[])
      eoiCounts.set(i, (eoiCounts.get(i) ?? 0) + 1);
    if (p.gender) genderCounts.set(p.gender, (genderCounts.get(p.gender) ?? 0) + 1);
    if (p.coach_level)
      levelCounts.set(p.coach_level, (levelCounts.get(p.coach_level) ?? 0) + 1);
  }
  const toBars = (m: Map<string, number>, valueOf: (k: string) => string) =>
    [...m.entries()]
      .map(([k, count]) => ({ value: valueOf(k), label: k, count }))
      .sort((a, b) => b.count - a.count);
  const typeBreakdown = toBars(typeCounts, (k) => (k === "AI personas" ? "AI" : "Person"));
  const eoiBreakdown = toBars(eoiCounts, (k) => k);
  const genderBreakdown = toBars(genderCounts, (k) => k);
  const levelBreakdown = toBars(levelCounts, (k) => k).map((b) => ({
    ...b,
    label: b.label.replace(/_/g, " "),
  }));

  // Top linked-activity lists (period-scoped cohort)
  const scopedIds = new Set(scoped.map((p) => p.id));
  const labelOf = (p: { first_name: string | null; last_name: string | null }) =>
    [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";
  const topOf = (map: Map<string, { id: string; title?: string }[]>) =>
    [...map.entries()]
      .filter(([pid]) => scopedIds.has(pid))
      .map(([pid, items]) => {
        const p = (allPeople ?? []).find((x) => x.id === pid);
        return { id: pid, label: p ? labelOf(p) : "Unknown", sub: "", count: items.length };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  const topEvents = topOf(eventMap);
  const topSales = topOf(saleMap);

  // Global audit feed — latest person changes across the directory
  const { data: auditAll } = await supabase
    .from("person_audit")
    .select("id, person_id, actor, action, changes, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const auditPersonIds = [...new Set((auditAll ?? []).map((a) => a.person_id))];
  const auditActorIds = [...new Set((auditAll ?? []).map((a) => a.actor).filter(Boolean))] as string[];
  const [{ data: auditPeople }, { data: actorPeople }] = await Promise.all([
    auditPersonIds.length
      ? supabase.from("people").select("id, first_name, last_name").in("id", auditPersonIds)
      : Promise.resolve({ data: [] }),
    auditActorIds.length
      ? supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", auditActorIds)
      : Promise.resolve({ data: [] }),
  ]);
  const nameOf = (p: { first_name: string | null; last_name: string | null }) =>
    [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";
  const personNameById = new Map((auditPeople ?? []).map((p) => [p.id as string, nameOf(p)]));
  const actorNameByUid = new Map(
    (actorPeople ?? []).map((p) => [p.auth_user_id as string, nameOf(p)])
  );
  const updates = (auditAll ?? []).map((a) => ({
    ...a,
    link: personNameById.has(a.person_id)
      ? { href: `/admin-panel/people/${a.person_id}`, title: personNameById.get(a.person_id)! }
      : null,
  }));

  const pageHref = (p: number, includeQ = true) => {
    const params = new URLSearchParams();
    if (q && includeQ) params.set("q", q);
    if (status) params.set("status", status);
    if (filter) params.set("filter", filter);
    if (type) params.set("type", type);
    if (level) params.set("level", level);
    if (interest) params.set("interest", interest);
    if (account) params.set("account", account);
    if (sort !== "name_asc") params.set("sort", sort);
    const qs = params.toString();
    return `/admin-panel/people${qs ? `?${qs}` : ""}`;
  };

  return (
    <ModulePage
      title="People"
      subtitle="Players, coaches, and staff directory."
      icon="people"
      emptyText="No people yet. Add your first person to build the directory."
    >
      <TablePrefsProvider>
      <PeopleSections
        stats={[
          { key: "total", label: "Total", value: scoped.length },
          { key: "active", label: "Active", value: count((p) => p.status === "active") },
          {
            key: "inbox",
            label: "Inbox",
            value: count((p) => p.status === "inbox"),
            sub: "needs triage",
          },
          { key: "coaches", label: "Coaches", value: count((p) => p.coach_level != null) },
          {
            key: "accounts",
            label: "Accounts",
            value: count((p) => p.auth_user_id != null),
            sub: "signed up",
          },
          {
            key: "ai",
            label: "AI personas",
            value: count((p) => (p.person_types ?? []).some((t: string) => t.startsWith("AI:"))),
          },
        ]}
        breakdown={breakdown}
        typeBreakdown={typeBreakdown}
        eoiBreakdown={eoiBreakdown}
        genderBreakdown={genderBreakdown}
        levelBreakdown={levelBreakdown}
        topEvents={topEvents}
        topSales={topSales}
        period={period}
        total={scoped.length}
        controls={<PeopleFilters count={(allPeople ?? []).length} />}
        updates={
          updates.length > 0 ? (
            <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
              <EventActivityList items={updates} actorName={actorNameByUid} />
            </div>
          ) : undefined
        }
      >
        {/* Mobile: compact controls row (desktop lives in the tabs row) */}
        <div className="sm:hidden flex justify-end">
          <PeopleFilters count={(allPeople ?? []).length} />
        </div>

        {/* Active filter indicator */}
        {(status || filter || type || level || interest || account || gender) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">
              Filtered:
            </span>
            {[
              ...statuses,
              filter,
              type === "AI" ? "AI personas" : "",
              level ? level.replace(/_/g, " ") : "",
              interest,
              account === "yes" ? "signed up" : account === "no" ? "no account" : "",
              gender,
            ]
              .filter(Boolean)
              .map((f) => (
                <span
                  key={f}
                  className="font-body text-xs px-2.5 py-1 rounded-full capitalize
                    bg-brand-burgundy/10 text-brand-burgundy"
                >
                  {f === "new" ? "new this month" : f}
                </span>
              ))}
            <Link
              href="/admin-panel/people"
              className="font-body text-xs text-brand-grey underline underline-offset-2
                hover:text-brand-navy transition-colors"
            >
              clear
            </Link>
          </div>
        )}

        {/* Directory */}
        {peopleRows.length > 0 ? (
          <PeopleDirectory
            key={[status, filter, type, level, interest, account, gender, sort].join("|")}
            people={peopleRows}
            grouped={!sort || sort.startsWith("name")}
            q={q}
          />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 py-16 text-center">
            <p className="font-body text-brand-grey">
              No people
              {status ? ` in ${status}` : ""}.
            </p>
          </div>
        )}
      </PeopleSections>
      </TablePrefsProvider>
    </ModulePage>
  );
}
