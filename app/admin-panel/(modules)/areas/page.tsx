import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import AreasDirectory from "@/components/dashboard/areas-directory";

export default async function AreasPage() {
  const { supabase } = await requireRole("admin");

  const [{ data: areas }, { data: peopleAreas }, { data: orgAreas }] =
    await Promise.all([
      supabase.from("areas").select("id, name").order("name"),
      supabase.from("people_areas").select("area_id").range(0, 4999),
      supabase.from("organisation_areas").select("area_id").range(0, 4999),
    ]);

  const peopleByArea = new Map<string, number>();
  for (const r of peopleAreas ?? [])
    peopleByArea.set(r.area_id, (peopleByArea.get(r.area_id) ?? 0) + 1);
  const orgsByArea = new Map<string, number>();
  for (const r of orgAreas ?? [])
    orgsByArea.set(r.area_id, (orgsByArea.get(r.area_id) ?? 0) + 1);

  const rows = (areas ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    people: peopleByArea.get(a.id) ?? 0,
    organisations: orgsByArea.get(a.id) ?? 0,
  }));

  return (
    <ModulePage
      title="Areas"
      subtitle="Geographic groupings for people and organisations."
      icon="pin"
      emptyText="No areas yet."
    >
      <AreasDirectory areas={rows} />
    </ModulePage>
  );
}
