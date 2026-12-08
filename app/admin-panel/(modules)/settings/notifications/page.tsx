import { getDashboardContext } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function NotificationsSettingsPage() {
  await getDashboardContext();

  return (
    <ModulePage
      title="Notifications"
      subtitle="Email and push notification preferences."
      icon="bell"
      emptyText="Notification preferences coming soon."
    />
  );
}
