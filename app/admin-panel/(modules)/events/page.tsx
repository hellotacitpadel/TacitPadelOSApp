import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

function statusColor(status: string) {
  switch (status) {
    case "scheduled":
      return "bg-brand-navy/10 text-brand-navy";
    case "in_progress":
      return "bg-brand-green/10 text-brand-green";
    case "completed":
      return "bg-brand-grey/20 text-brand-grey";
    case "cancelled":
      return "bg-red-500/10 text-red-500";
    default:
      return "bg-brand-grey/20 text-brand-grey";
  }
}

export default async function EventsPage() {
  const { supabase } = await requireRole("staff");

  const { data: events } = await supabase
    .from("events")
    .select("id, title, scheduled_start, status, event_type, facility, product_code, time_slot")
    .order("scheduled_start", { ascending: false })
    .limit(50);

  return (
    <ModulePage
      title="Events"
      subtitle="Lessons, clinics, and academy events."
      icon="calendar"
      emptyText="No events yet. Create your first event to get started."
    >
      {events && events.length > 0 ? (
        <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
          <div className="divide-y divide-brand-grey/10">
            {events.map((event) => (
              <div key={event.id} className="px-6 py-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-body text-brand-navy font-medium truncate">
                    {event.title}
                  </p>
                  <p className="font-body text-brand-grey text-sm">
                    {event.facility && `${event.facility} · `}
                    {event.event_type && `${event.event_type} · `}
                    {event.scheduled_start
                      ? new Date(event.scheduled_start).toLocaleDateString("en-US", {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })
                      : "Unscheduled"}
                  </p>
                </div>
                <span
                  className={`font-body text-xs px-2.5 py-1 rounded-full shrink-0 ${statusColor(
                    event.status
                  )}`}
                >
                  {event.status.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : undefined}
    </ModulePage>
  );
}
