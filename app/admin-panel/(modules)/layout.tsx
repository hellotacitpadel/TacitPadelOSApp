import DashboardShell from "@/components/dashboard/dashboard-shell";
import { requireRole } from "@/lib/dashboard";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { firstName, lastName, roles } = await requireRole("staff");

  return (
    <DashboardShell firstName={firstName} lastName={lastName} roles={roles}>
      {children}
    </DashboardShell>
  );
}
