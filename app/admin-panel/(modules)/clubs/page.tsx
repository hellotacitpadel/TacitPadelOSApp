import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import ClubsDirectory, { TablePrefsProvider } from "@/components/dashboard/clubs-directory";
import ClubsSections from "@/components/dashboard/clubs-sections";
import ClubsFilters from "@/components/dashboard/clubs-filters";

const TZ = "Asia/Jakarta";

function wibDay(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date(iso));
}

export default async function ClubsPage(
  props: {
    searchParams: Promise<{
      q?: string;
      sort?: string;
      org?: string;
      flag?: string;
      courts?: string;
      events?: string;
      period?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  const { supabase } = await requireRole("admin");

  const q = (searchParams.q ?? "").trim().toLowerCase();
  const sort = searchParams.sort ?? "acronym_asc";
  const org = searchParams.org ?? "";
  const flag = searchParams.flag ?? "";
  const courtsBucket = searchParams.courts ?? "";
  const eventsBucket = searchParams.events ?? "";
  const period = searchParams.period ?? "all";

  const [{ data: clubs }, { data: courts }, { data: eventLinks }, { data: events }, { data: orgs }, { data: saleEventLinks }, { data: sales }] =
    await Promise.all([
      supabase.from("clubs").select("id, acronym, name, organisation_id, ca_split_units"),
      supabase.from("courts").select("club_id, name").order("name"),
      supabase.from("event_clubs").select("event_id, club_id"),
      supabase.from("events").select("id, title, icon_name, icon_color, scheduled_start"),
      supabase.from("organisations").select("id, name").order("name"),
      supabase.from("sales_events").select("event_id, sale_id"),
      supabase.from("sales").select("id, sale_role, revenue_date, paid_to, total_income_idr, final_charged_price_idr, club_net_sales_idr, court_contribution_idr, court_rental_idr"),
    ]);

  const orgName = new Map<string, string>();
  for (const o of orgs ?? []) orgName.set(o.id, o.name);

  const eventById = new Map<string, { title: string; icon_name: string | null; icon_color: string | null; starts_at: string | null }>();
  for (const e of events ?? [])
    eventById.set(e.id, { title: e.title ?? "Untitled", icon_name: e.icon_name, icon_color: e.icon_color, starts_at: e.scheduled_start });

  const courtsByClub = new Map<string, string[]>();
  for (const c of courts ?? []) {
    if (!c.name) continue;
    courtsByClub.set(c.club_id, [...(courtsByClub.get(c.club_id) ?? []), c.name]);
  }

  const eventsByClub = new Map<string, { id: string; title: string; icon_name: string | null; icon_color: string | null; starts_at: string | null }[]>();
  const clubIdsByEvent = new Map<string, string[]>();
  for (const l of eventLinks ?? []) {
    const e = eventById.get(l.event_id);
    if (!e) continue;
    eventsByClub.set(l.club_id, [...(eventsByClub.get(l.club_id) ?? []), { id: l.event_id, ...e }]);
    clubIdsByEvent.set(l.event_id, [...(clubIdsByEvent.get(l.event_id) ?? []), l.club_id]);
  }

  // Dashboard period scope — event/sales-derived stats reslice to the window
  const todayKey = wibDay(new Date().toISOString());
  const monthKey = todayKey.slice(0, 7);
  const weekEnd = new Date(Date.now() + 7 * 86400000);
  const inPeriod = (iso: string | null | undefined) => {
    if (period === "all") return true;
    if (!iso) return false;
    const day = wibDay(iso);
    if (period === "today") return day === todayKey;
    if (period === "week") return day >= todayKey && new Date(iso) <= weekEnd;
    if (period === "month") return day.slice(0, 7) === monthKey;
    return true;
  };

  // Events per club, scoped to the window
  const scopedEventsByClub = new Map<string, number>();
  for (const [cid, evs] of eventsByClub)
    scopedEventsByClub.set(cid, evs.filter((e) => inPeriod(e.starts_at)).length);

  // Financial metrics per club — sales linked via sales_events -> events -> clubs
  const saleById = new Map((sales ?? []).map((s) => [s.id, s]));
  const metrics = new Map<string, { share: number; rent: number; sales: Set<string> }>();
  const saleClubIds = new Set<string>();
  for (const l of saleEventLinks ?? []) {
    const s = saleById.get(l.sale_id);
    if (!s) continue;
    for (const cid of clubIdsByEvent.get(l.event_id) ?? []) {
      saleClubIds.add(cid);
      if (s.sale_role !== "revenue" || !inPeriod(s.revenue_date)) continue;
      const m = metrics.get(cid) ?? { share: 0, rent: 0, sales: new Set<string>() };
      if (!m.sales.has(s.id)) {
        m.sales.add(s.id);
        m.share += s.club_net_sales_idr ?? 0;
        m.rent += s.court_contribution_idr || (s.paid_to === "tacit" ? s.court_rental_idr ?? 0 : 0);
      }
      metrics.set(cid, m);
    }
  }

  const all = (clubs ?? []).map((c) => {
    const m = metrics.get(c.id);
    return {
      id: c.id,
      acronym: c.acronym ?? "",
      name: c.name ?? "",
      organisation_id: c.organisation_id,
      organisation: c.organisation_id ? orgName.get(c.organisation_id) ?? "—" : "—",
      ca_split: c.ca_split_units ?? false,
      courts: courtsByClub.get(c.id) ?? [],
      events: (eventsByClub.get(c.id) ?? []).sort((a, b) => a.title.localeCompare(b.title)),
      scoped_events: scopedEventsByClub.get(c.id) ?? 0,
      paid: (m?.share ?? 0) + (m?.rent ?? 0),
      club_share: m?.share ?? 0,
      rent: m?.rent ?? 0,
      has_sales: saleClubIds.has(c.id),
    };
  });

  // --- Analytics (computed over the full set) ---
  const total = all.length;
  const withCourts = all.filter((c) => c.courts.length > 0).length;
  const withEvents = all.filter((c) => c.scoped_events > 0).length;
  const linkedOrg = all.filter((c) => !!c.organisation_id).length;
  const paidTotal = all.reduce((s, c) => s + c.paid, 0);
  const shareTotal = all.reduce((s, c) => s + c.club_share, 0);
  const rentTotal = all.reduce((s, c) => s + c.rent, 0);


  const inBucket = (b: string, n: number) =>
    b === "0" ? n === 0 :
    b === "1" ? n === 1 :
    b === "2–4" ? n >= 2 && n <= 4 :
    b === "5–9" ? n >= 5 && n <= 9 :
    b === "10+" ? n >= 10 :
    b === "1–5" ? n >= 1 && n <= 5 :
    b === "6–20" ? n >= 6 && n <= 20 :
    b === "21–50" ? n >= 21 && n <= 50 :
    b === "51+" ? n >= 51 : false;

  const courtsBreakdown = ["0", "1", "2–4", "5–9", "10+"].map((b) => ({
    value: b,
    label: b,
    count: all.filter((c) => inBucket(b, c.courts.length)).length,
  }));


  const topEvents = [...all]
    .filter((c) => c.scoped_events > 0)
    .sort((a, b) => b.scoped_events - a.scoped_events || a.acronym.localeCompare(b.acronym))
    .slice(0, 10)
    .map((c) => ({ id: c.id, acronym: c.acronym, name: c.name, sub: c.organisation, count: c.scoped_events }));

  const paidByClub = (key: "paid" | "club_share" | "rent") =>
    all
      .filter((c) => c[key] > 0)
      .sort((a, b) => b[key] - a[key] || a.acronym.localeCompare(b.acronym))
      .map((c) => ({ id: c.id, acronym: c.acronym, name: c.name, sub: c.organisation, count: c[key] }));

  const paidBreakdown = paidByClub("paid");
  const shareBreakdown = paidByClub("club_share");
  const rentBreakdown = paidByClub("rent");

  const topCourts = [...all]
    .filter((c) => c.courts.length > 0)
    .sort((a, b) => b.courts.length - a.courts.length || a.acronym.localeCompare(b.acronym))
    .slice(0, 10)
    .map((c) => ({ id: c.id, acronym: c.acronym, name: c.name, sub: c.organisation, count: c.courts.length }));

  // --- Filter ---
  let rows = all;
  if (org === "none") rows = rows.filter((c) => !c.organisation_id);
  else if (org) rows = rows.filter((c) => c.organisation_id === org);
  if (flag === "courts") rows = rows.filter((c) => c.courts.length > 0);
  if (flag === "events") rows = rows.filter((c) => c.events.length > 0);
  if (flag === "ca_split") rows = rows.filter((c) => c.ca_split);
  if (flag === "standard") rows = rows.filter((c) => !c.ca_split);
  if (flag === "linked_org") rows = rows.filter((c) => !!c.organisation_id);
  if (flag === "sales") rows = rows.filter((c) => c.has_sales);
  if (courtsBucket) rows = rows.filter((c) => inBucket(courtsBucket, c.courts.length));
  if (eventsBucket) rows = rows.filter((c) => inBucket(eventsBucket, c.events.length));
  // Search is client-side (ModuleSearchProvider) — typing must not trigger
  // a server navigation; ?q= is only a URL-level bookmark.

  // --- Sort ---
  const sorted = [...rows].sort((a, b) => {
    if (sort === "acronym_desc") return b.acronym.localeCompare(a.acronym);
    if (sort === "name_asc") return a.name.localeCompare(b.name);
    if (sort === "name_desc") return b.name.localeCompare(a.name);
    if (sort === "events_desc") return b.events.length - a.events.length || a.acronym.localeCompare(b.acronym);
    if (sort === "courts_desc") return b.courts.length - a.courts.length || a.acronym.localeCompare(b.acronym);
    if (sort === "paid_desc") return b.paid - a.paid || a.acronym.localeCompare(b.acronym);
    if (sort === "share_desc") return b.club_share - a.club_share || a.acronym.localeCompare(b.acronym);
    if (sort === "rent_desc") return b.rent - a.rent || a.acronym.localeCompare(b.acronym);
    return a.acronym.localeCompare(b.acronym);
  });

  const flagLabels: Record<string, string> = {
    courts: "has courts",
    events: "has events",
    ca_split: "CA split",
    linked_org: "linked to org",
    sales: "has sales",
  };

  const orgOptions = (orgs ?? []).map((o) => ({ value: o.id, label: o.name }));

  return (
    <ModulePage
      title="Clubs"
      subtitle="Padel clubs — acronyms, courts, and event activity."
      icon="building"
      emptyText="No clubs yet."
    >
      <TablePrefsProvider>
        <ClubsSections
          stats={[
            { key: "total", label: "Total", value: total },
            { key: "events", label: "With Events", value: withEvents },
            { key: "courts", label: "With Courts", value: withCourts },
            { key: "linked_org", label: "Linked to Org", value: linkedOrg },
          ]}
          finStats={[
            { key: "paid", label: "Paid to Clubs", value: Math.round(paidTotal / 1e3), sub: "Rp jt · share + rent" },
            { key: "share", label: "Revenue share", value: Math.round(shareTotal / 1e3), sub: "Rp jt · split to clubs" },
            { key: "rent", label: "Court rent", value: Math.round(rentTotal / 1e3), sub: "Rp jt · paid to clubs" },
          ]}
          courtsBreakdown={courtsBreakdown}
          topEvents={topEvents}
          topCourts={topCourts}
          paidBreakdown={paidBreakdown}
          shareBreakdown={shareBreakdown}
          rentBreakdown={rentBreakdown}
          period={period}
          total={total}
          controls={<ClubsFilters organisations={orgOptions} count={total} />}
        >
          {/* Mobile toolbar */}
          <div className="sm:hidden">
            <ClubsFilters organisations={orgOptions} count={total} />
          </div>

          {/* Active filter indicator */}
          {(org || flag || courtsBucket || eventsBucket) && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-body text-xs text-brand-grey">Filtered:</span>
              {[
                org === "none" ? "no organisation" : org ? orgName.get(org) ?? "org" : "",
                flagLabels[flag] ?? flag,
                courtsBucket ? `${courtsBucket} courts` : "",
                eventsBucket ? `${eventsBucket} events` : "",
              ]
                .filter(Boolean)
                .map((f) => (
                  <span
                    key={f}
                    className="font-body text-xs px-2.5 py-1 rounded-full capitalize
                      bg-brand-burgundy/10 text-brand-burgundy"
                  >
                    {f}
                  </span>
                ))}
              <Link
                href="/admin-panel/clubs"
                className="font-body text-xs text-brand-grey underline underline-offset-2
                  hover:text-brand-navy transition-colors"
              >
                clear
              </Link>
            </div>
          )}

          <ClubsDirectory clubs={sorted} q={q} />
        </ClubsSections>
      </TablePrefsProvider>
    </ModulePage>
  );
}
