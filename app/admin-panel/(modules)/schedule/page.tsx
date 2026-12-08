import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function SchedulePage() {
  await requireRole("staff");

  return (
    <ModulePage
      title="Schedule"
      subtitle="Court bookings and session calendar."
      icon="clock"
      emptyText="Schedule is empty. Sessions will appear here once booked."
    />
  );
}
