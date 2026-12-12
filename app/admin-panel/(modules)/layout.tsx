import DashboardShell from "@/components/dashboard/dashboard-shell";
import { requireRole } from "@/lib/dashboard";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { firstName, lastName, roles, user } = await requireRole("staff");

  return (
    <DashboardShell firstName={firstName} lastName={lastName} email={user.email ?? ""} roles={roles}>
      {children}
    </DashboardShell>
  );
}
