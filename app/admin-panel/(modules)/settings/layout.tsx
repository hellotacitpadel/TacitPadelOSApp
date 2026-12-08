import { getDashboardContext } from "@/lib/dashboard";
import SettingsNav from "@/components/dashboard/settings-nav";

export default async function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { roles } = await getDashboardContext();
  const isAdmin = roles.includes("admin");

  return (
    <div className="flex flex-col md:flex-row gap-6 md:gap-8">
      <SettingsNav isAdmin={isAdmin} />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
