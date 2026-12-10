import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function GeneralSettingsPage() {
  await requireRole("admin");

  return (
    <ModulePage
      title="General"
      subtitle="Venue configuration and workspace preferences."
      icon="gear"
      emptyText="Workspace settings coming soon."
    />
  );
}
