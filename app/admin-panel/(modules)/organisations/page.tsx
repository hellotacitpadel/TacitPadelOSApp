import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import OrganisationFilters from "@/components/dashboard/organisation-filters";
import OrganisationSections from "@/components/dashboard/organisation-sections";
import OrganisationDirectory from "@/components/dashboard/organisation-directory";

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

export default async function OrganisationsPage(
  props: {
    searchParams: Promise<{
      q?: string;
      status?: string;
      filter?: string;
      club?: string;
      hierarchy?: string;
      platform?: string;
      sort?: string;
      page?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const { supabase } = await requireRole("admin");

  const q = (searchParams.q ?? "")
    .replace(/[(),'";\\%_“”]/g, "")
    .trim();
  const status = searchParams.status ?? "";
  const filter = searchParams.filter ?? "";
  const club = searchParams.club ?? "";
  const hierarchy = searchParams.hierarchy ?? "";
  const platform = searchParams.platform ?? "";
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const firstOfMonth = new Date();
  firstOfMonth.setDate(1);
  firstOfMonth.setHours(0, 0, 0, 0);

  // Analytics — cheap head-only count queries
  const [total, active, inbox, tacitClubs, subOrgs, newThisMonth, ...statusCounts] =
    await Promise.all([
      supabase.from("organisations").select("*", { count: "exact", head: true }),
      supabase
        .from("organisations")
        .select("*", { count: "exact", head: true })
        .eq("status", "active"),
      supabase
        .from("organisations")
        .select("*", { count: "exact", head: true })
        .eq("status", "inbox"),
      supabase
        .from("organisations")
        .select("*", { count: "exact", head: true })
        .eq("tacit_club", true),
      supabase
        .from("organisations")
        .select("*", { count: "exact", head: true })
        .not("parent_organisation_id", "is", null),
      supabase
        .from("organisations")
        .select("*", { count: "exact", head: true })
        .gte("created_at", firstOfMonth.toISOString()),
      ...ALL_STATUSES.map((s) =>
        supabase
          .from("organisations")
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
    .from("organisations")
    .select(
      "id, name, email, phone, website, address, status, tacit_club, neighbourhoods, parent_organisation_id",
      { count: "exact" }
    )
    .range(from, to);

  if (status) listQuery = listQuery.eq("status", status);
  if (filter === "tacit_club") listQuery = listQuery.eq("tacit_club", true);
  if (filter === "sub_orgs")
    listQuery = listQuery.not("parent_organisation_id", "is", null);
  if (filter === "new")
    listQuery = listQuery.gte("created_at", firstOfMonth.toISOString());

  // Filter-sheet params
  if (club === "tacit") listQuery = listQuery.eq("tacit_club", true);
  if (hierarchy === "top") listQuery = listQuery.is("parent_organisation_id", null);
  if (hierarchy === "sub")
    listQuery = listQuery.not("parent_organisation_id", "is", null);
  if (platform) listQuery = listQuery.contains("booking_platforms", [platform]);

  if (q) {
    // Smart search: every word must match somewhere
    for (const w of q.split(/\s+/).filter(Boolean)) {
      listQuery = listQuery.or(
        `name.ilike.%${w}%,email.ilike.%${w}%,phone.ilike.%${w}%,address.ilike.%${w}%,website.ilike.%${w}%`
      );
    }
  }

  // Sort
  const sort = searchParams.sort ?? "name_asc";
  if (sort === "name_desc")
    listQuery = listQuery.order("name", { ascending: false });
  else if (sort === "newest")
    listQuery = listQuery.order("created_at", { ascending: false });
  else if (sort === "oldest")
    listQuery = listQuery.order("created_at", { ascending: true });
  else if (sort === "updated")
    listQuery = listQuery.order("updated_at", { ascending: false });
  else listQuery = listQuery.order("name", { ascending: true });

  const { data: organisations, count } = await listQuery;
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (filter) params.set("filter", filter);
    if (club) params.set("club", club);
    if (hierarchy) params.set("hierarchy", hierarchy);
    if (platform) params.set("platform", platform);
    if (sort !== "name_asc") params.set("sort", sort);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `/admin-panel/organisations${qs ? `?${qs}` : ""}`;
  };

  return (
    <ModulePage
      title="Organisations"
      subtitle="Corporate groups and partner organisations."
      icon="building"
      emptyText="No organisations yet."
    >
      <OrganisationSections
        stats={[
          { key: "total", label: "Total", value: total.count ?? 0 },
          { key: "active", label: "Active", value: active.count ?? 0 },
          {
            key: "inbox",
            label: "Inbox",
            value: inbox.count ?? 0,
            sub: "needs triage",
          },
          {
            key: "tacit_club",
            label: "Tacit Clubs",
            value: tacitClubs.count ?? 0,
          },
          {
            key: "sub_orgs",
            label: "Sub-orgs",
            value: subOrgs.count ?? 0,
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
      >
        <OrganisationFilters status={status} q={q} />

        {/* Active filter indicator */}
        {(status || filter || club || hierarchy || platform) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">
              Filtered:
            </span>
            {[
              status,
              filter === "tacit_club" ? "tacit club" : filter === "sub_orgs" ? "sub-orgs" : filter,
              club === "tacit" ? "tacit club" : "",
              hierarchy === "top" ? "top-level" : hierarchy === "sub" ? "sub-orgs" : "",
              platform,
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
              href="/admin-panel/organisations"
              className="font-body text-xs text-brand-grey underline underline-offset-2
                hover:text-brand-navy transition-colors"
            >
              clear
            </Link>
          </div>
        )}

        {/* Directory */}
        {organisations && organisations.length > 0 ? (
          <OrganisationDirectory
            key={[status, filter, club, hierarchy, platform, sort, page].join("|")}
            organisations={organisations}
            grouped={!sort || sort.startsWith("name")}
          />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 py-16 text-center">
            <p className="font-body text-brand-grey">
              No organisations match{q ? ` “${q}”` : ""}
              {status ? ` in ${status}` : ""}.
            </p>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between">
          <p className="font-body text-xs text-brand-grey">
            {count ?? 0} organisations · page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={pageHref(page - 1)}
                className="flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full
                  bg-white border border-brand-grey/15
                  font-body text-sm text-brand-navy
                  hover:border-brand-burgundy/40 active:scale-95 transition-all"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
                Prev
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={pageHref(page + 1)}
                className="flex items-center gap-1.5 px-5 py-2.5 min-h-[44px] rounded-full
                  bg-brand-burgundy shadow-sm
                  font-body text-sm text-brand-off-white
                  hover:opacity-90 active:scale-95 transition-all"
              >
                Next
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6"/></svg>
              </Link>
            )}
          </div>
        </div>
      </OrganisationSections>
    </ModulePage>
  );
}
