import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import PeopleFilters from "@/components/dashboard/people-filters";
import PeopleSections from "@/components/dashboard/people-sections";
import PeopleDirectory from "@/components/dashboard/people-directory";
import AutoLoadMore from "@/components/dashboard/auto-load-more";
import EventActivityList from "@/components/dashboard/event-activity";

const PAGE_SIZE = 25;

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

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: {
    q?: string;
    status?: string;
    filter?: string;
    type?: string;
    level?: string;
    interest?: string;
    account?: string;
    sort?: string;
    page?: string;
  };
}) {
  const { supabase } = await requireRole("staff");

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
  // ?page=N means "show N pages worth" — rows accumulate for Load more
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const from = 0;
  const to = page * PAGE_SIZE - 1;

  const firstOfMonth = new Date();
  firstOfMonth.setDate(1);
  firstOfMonth.setHours(0, 0, 0, 0);

  // Analytics — cheap head-only count queries
  const [total, active, inbox, coaches, accounts, newThisMonth, ...statusCounts] =
    await Promise.all([
      supabase.from("people").select("*", { count: "exact", head: true }),
      supabase
        .from("people")
        .select("*", { count: "exact", head: true })
        .eq("status", "active"),
      supabase
        .from("people")
        .select("*", { count: "exact", head: true })
        .eq("status", "inbox"),
      supabase
        .from("people")
        .select("*", { count: "exact", head: true })
        .not("coach_level", "is", null),
      supabase
        .from("people")
        .select("*", { count: "exact", head: true })
        .not("auth_user_id", "is", null),
      supabase
        .from("people")
        .select("*", { count: "exact", head: true })
        .gte("created_at", firstOfMonth.toISOString()),
      ...ALL_STATUSES.map((s) =>
        supabase
          .from("people")
          .select("*", { count: "exact", head: true })
          .eq("status", s)
      ),
    ]);

  const breakdown = ALL_STATUSES.map((s, i) => ({
    status: s,
    count: statusCounts[i].count ?? 0,
  })).filter((b) => b.count > 0);

  // Filtered + paginated directory
  let listQuery = supabase
    .from("people")
    .select(
      "id, first_name, last_name, email, phone, status, coach_level, auth_user_id, person_types",
      { count: "exact" }
    )
    .range(from, to);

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

  if (q) {
    // Smart search: every word must match somewhere, so "abigail wilson"
    // matches first_name+last_name; digit runs also match inside
    // formatted phone numbers via wildcard-per-digit patterns.
    for (const w of q.split(/\s+/).filter(Boolean)) {
      const conds = [
        `first_name.ilike.%${w}%`,
        `last_name.ilike.%${w}%`,
        `aka.ilike.%${w}%`,
        `email.ilike.%${w}%`,
        `phone.ilike.%${w}%`,
      ];
      const digits = w.replace(/\D/g, "");
      if (digits.length >= 3 && digits.length === w.replace(/[\s+()-]/g, "").length) {
        conds.push(`phone.ilike.%${digits.split("").join("%")}%`);
      }
      listQuery = listQuery.or(conds.join(","));
    }
  }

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

  const { data: people, count } = await listQuery;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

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
    if (p > 1) params.set("page", String(p));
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
      <PeopleSections
        stats={[
          { key: "total", label: "Total", value: total.count ?? 0 },
          { key: "active", label: "Active", value: active.count ?? 0 },
          {
            key: "inbox",
            label: "Inbox",
            value: inbox.count ?? 0,
            sub: "needs triage",
          },
          { key: "coaches", label: "Coaches", value: coaches.count ?? 0 },
          {
            key: "accounts",
            label: "Accounts",
            value: accounts.count ?? 0,
            sub: "signed up",
          },
          {
            key: "new",
            label: "New",
            value: newThisMonth.count ?? 0,
            sub: "this month",
          },
        ]}
        breakdown={breakdown}
        total={total.count ?? 0}
        controls={<PeopleFilters />}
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
          <PeopleFilters />
        </div>

        {/* Active filter indicator */}
        {(status || filter || type || level || interest || account) && (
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
        {people && people.length > 0 ? (
          <PeopleDirectory
            key={[status, filter, type, level, interest, account, sort, q, page].join("|")}
            people={people}
            grouped={!sort || sort.startsWith("name")}
            q={q}
          />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 py-16 text-center">
            <p className="font-body text-brand-grey">
              No people match{q ? ` “${q}”` : ""}
              {status ? ` in ${status}` : ""}.
            </p>
            {q && (
              <Link
                href={pageHref(1, false)}
                className="inline-block mt-3 font-body text-sm font-semibold
                  text-brand-burgundy px-4 py-2 rounded-xl active:bg-brand-burgundy/[0.06]"
              >
                Clear search
              </Link>
            )}
          </div>
        )}

        {/* Infinite scroll — sentinel prefetches the next page on approach */}
        {page < totalPages && (
          <AutoLoadMore
            href={pageHref(page + 1)}
            shown={people?.length ?? 0}
            total={count ?? 0}
          />
        )}
      </PeopleSections>
    </ModulePage>
  );
}
