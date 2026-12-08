import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function OrganisationsPage() {
  await requireRole("admin");

  return (
    <ModulePage
      title="Organisations"
      subtitle="Corporate groups and partner organisations."
      icon="building"
      emptyText="No organisations yet."
    />
  );
}
