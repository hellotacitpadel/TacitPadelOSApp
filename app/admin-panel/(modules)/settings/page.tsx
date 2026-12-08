import { getDashboardContext } from "@/lib/dashboard";
import { redirect } from "next/navigation";

export default async function SettingsPage() {
  const { roles } = await getDashboardContext();
  redirect(
    roles.includes("admin")
      ? "/admin-panel/settings/general"
      : "/admin-panel/settings/notifications"
  );
}
