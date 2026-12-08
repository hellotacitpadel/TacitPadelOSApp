import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import DashboardClient from "@/components/dashboard/dashboard-client";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Fetch the user's roles
  const { data: roleData } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  const roles = (roleData?.map((r) => r.role) as string[]) ?? ["customer"];
  const hasStaffAccess =
    roles.includes("staff") ||
    roles.includes("supervisor") ||
    roles.includes("admin");

  const firstName = (user.user_metadata?.first_name as string) ?? "there";

  // Fetch upcoming events for the user
  const { data: eventPeople } = await supabase
    .from("event_people")
    .select("event_id, events!inner(id, title, scheduled_start, status, event_type, facility)")
    .eq("person_id", user.id)
    .order("scheduled_start", { ascending: true })
    .limit(5);

  const upcomingEvents =
    (eventPeople?.map((ep: any) => ep.events).filter(Boolean) as any[]) ?? [];

  return (
    <DashboardClient
      firstName={firstName}
      roles={roles}
      hasStaffAccess={hasStaffAccess}
      upcomingEvents={upcomingEvents}
    />
  );
}
