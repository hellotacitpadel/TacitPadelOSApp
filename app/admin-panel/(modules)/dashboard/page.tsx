import DashboardClient from "@/components/dashboard/dashboard-client";
import { getDashboardContext } from "@/lib/dashboard";

const TZ = "Asia/Jakarta";

export default async function DashboardPage() {
  const { supabase, firstName, roles } = await getDashboardContext();
  const isSupervisor = roles.some((r) => r === "supervisor" || r === "admin");

  // WIB day boundaries
  const now = new Date();
  const todayKey = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  const todayStart = new Date(`${todayKey}T00:00:00+07:00`);
  const tomorrowStart = new Date(todayStart.getTime() + 86400000);
  const weekEnd = new Date(todayStart.getTime() + 7 * 86400000);

  const [
    { data: weekEvents },
    { data: todaySales },
    { count: inboxCount },
    { count: unpaidCount },
    { count: draftCount },
    { data: recentSales },
  ] = await Promise.all([
    // Today + next 7 days of scheduled events
    supabase
      .from("events")
      .select("id, title, status, scheduled_start, scheduled_end, event_type, icon_name, icon_color, court_name")
      .gte("scheduled_start", todayStart.toISOString())
      .lt("scheduled_start", weekEnd.toISOString())
      .order("scheduled_start", { ascending: true })
      .limit(80),
    // Revenue collected today
    supabase
      .from("sales")
      .select("total_income_idr, final_charged_price_idr")
      .eq("sale_role", "revenue")
      .gte("revenue_date", todayStart.toISOString())
      .lt("revenue_date", tomorrowStart.toISOString()),
    supabase.from("events").select("id", { count: "exact", head: true }).eq("status", "inbox"),
    isSupervisor
      ? supabase.from("ledger").select("id", { count: "exact", head: true }).eq("payment_status", "unpaid")
      : Promise.resolve({ count: null }),
    supabase.from("sales").select("id", { count: "exact", head: true }).is("status", null),
    supabase
      .from("sales")
      .select("id, title, sale_ref, status, total_income_idr, final_charged_price_idr, icon_name, icon_color, revenue_date")
      .eq("sale_role", "revenue")
      .order("revenue_date", { ascending: false })
      .limit(5),
  ]);

  const all = weekEvents ?? [];
  const tEnd = tomorrowStart.getTime();
  const todayEvents = all.filter(
    (e) => e.scheduled_start && new Date(e.scheduled_start).getTime() < tEnd
  );
  const upNext = all
    .filter((e) => e.scheduled_start && new Date(e.scheduled_start).getTime() >= tEnd)
    .slice(0, 5);
  const weekCount = all.length;

  const revenueToday = (todaySales ?? []).reduce(
    (s, e) => s + (e.total_income_idr ?? e.final_charged_price_idr ?? 0),
    0
  );

  return (
    <DashboardClient
      firstName={firstName}
      isSupervisor={isSupervisor}
      todayEvents={todayEvents}
      upNext={upNext}
      weekCount={weekCount}
      revenueToday={revenueToday}
      salesTodayCount={(todaySales ?? []).length}
      inboxCount={inboxCount ?? 0}
      unpaidCount={unpaidCount ?? 0}
      draftCount={draftCount ?? 0}
      recentSales={recentSales ?? []}
    />
  );
}
