import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import ClubsDirectory from "@/components/dashboard/clubs-directory";

export default async function ClubsPage() {
  const { supabase } = await requireRole("admin");

  const [{ data: clubs }, { data: courts }, { data: orgLinks }, { data: eventLinks }] =
    await Promise.all([
      supabase.from("clubs").select("id, acronym, name, organisation_id").order("acronym"),
      supabase.from("courts").select("id, club_id, name").order("name"),
      supabase.from("organisations").select("id, name").order("name"),
      supabase.from("event_clubs").select("event_id, club_id"),
    ]);

  const orgName = new Map<string, string>();
  for (const o of orgLinks ?? []) orgName.set(o.id, o.name);

  const courtsByClub = new Map<string, number>();
  for (const c of courts ?? [])
    courtsByClub.set(c.club_id, (courtsByClub.get(c.club_id) ?? 0) + 1);

  const eventsByClub = new Map<string, number>();
  for (const l of eventLinks ?? [])
    eventsByClub.set(l.club_id, (eventsByClub.get(l.club_id) ?? 0) + 1);

  const rows = (clubs ?? []).map((c) => ({
    id: c.id,
    acronym: c.acronym ?? "",
    name: c.name ?? "",
    organisation: c.organisation_id ? orgName.get(c.organisation_id) ?? "—" : "—",
    courts: courtsByClub.get(c.id) ?? 0,
    events: eventsByClub.get(c.id) ?? 0,
  }));

  return (
    <ModulePage
      title="Clubs"
      subtitle="Padel clubs — acronyms, courts, and event activity."
      icon="building"
      emptyText="No clubs yet."
    >
      <ClubsDirectory clubs={rows} />
    </ModulePage>
  );
}
