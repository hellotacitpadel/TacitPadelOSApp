import DashboardClient from "@/components/dashboard/dashboard-client";
import { getDashboardContext } from "@/lib/dashboard";

export default async function DashboardPage() {
  const { supabase, firstName } = await getDashboardContext();

  // Recent events across the venue
  const { data: events } = await supabase
    .from("events")
    .select("id, title, scheduled_start, status, event_type, facility")
    .order("scheduled_start", { ascending: false })
    .limit(5);

  return (
    <DashboardClient
      firstName={firstName}
      upcomingEvents={events ?? []}
    />
  );
}
