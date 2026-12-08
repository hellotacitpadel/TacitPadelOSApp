import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function UsersPage() {
  await requireRole("admin");

  return (
    <ModulePage
      title="Users & Roles"
      subtitle="Manage accounts and permission levels."
      icon="shield"
      emptyText="User management coming soon."
    />
  );
}
