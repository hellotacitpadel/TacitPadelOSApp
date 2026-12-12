import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import { Icon } from "@/components/dashboard/dashboard-shell";

export default async function ClubDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { supabase } = await requireRole("admin");

  const [{ data: club }, { data: courts }, { data: eventLinks }, { data: events }] =
    await Promise.all([
      supabase
        .from("clubs")
        .select("id, acronym, name, organisation_id")
        .eq("id", params.id)
        .maybeSingle(),
      supabase.from("courts").select("id, name").eq("club_id", params.id).order("name"),
      supabase.from("event_clubs").select("event_id").eq("club_id", params.id),
      supabase
        .from("events")
        .select("id, title, status, scheduled_start, event_type")
        .order("scheduled_start", { ascending: false })
        .limit(50),
    ]);

  if (!club) return null;

  const linkedEventIds = new Set((eventLinks ?? []).map((l) => l.event_id));
  const clubEvents = (events ?? []).filter((e) => linkedEventIds.has(e.id));

  let orgName = "—";
  if (club.organisation_id) {
    const { data: org } = await supabase
      .from("organisations")
      .select("name")
      .eq("id", club.organisation_id)
      .maybeSingle();
    orgName = org?.name ?? "—";
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <Link
        href="/admin-panel/clubs"
        className="inline-flex items-center gap-2 font-body text-[13px] text-brand-grey
          hover:text-brand-navy transition-colors"
      >
        <Icon name="close" className="w-4 h-4 rotate-45" /> Back to Clubs
      </Link>

      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-brand-burgundy/[0.08] flex items-center justify-center
          font-heading text-sm font-bold text-brand-burgundy">
          {club.acronym?.slice(0, 3) || "—"}
        </div>
        <div>
          <h1 className="font-body text-[22px] font-semibold text-brand-navy">
            {club.name || "Unnamed club"}
          </h1>
          <p className="font-body text-[13px] text-brand-grey">
            {club.acronym ? `${club.acronym} · ` : ""}{orgName}
          </p>
        </div>
      </div>

      <section>
        <h2 className="font-body text-[13px] font-semibold text-brand-grey uppercase tracking-wide mb-2">
          Courts ({courts?.length ?? 0})
        </h2>
        <div className="bg-white rounded-2xl border border-brand-grey/10 divide-y divide-brand-grey/10 overflow-hidden">
          {(courts ?? []).length === 0 ? (
            <p className="px-4 py-6 font-body text-sm text-brand-grey text-center">
              No courts registered for this club.
            </p>
          ) : (
            (courts ?? []).map((c) => (
              <div key={c.id} className="px-4 py-3 flex items-center gap-3">
                <Icon name="pin" className="w-4 h-4 text-brand-grey/50" />
                <span className="font-body text-[14px] text-brand-navy">{c.name}</span>
              </div>
            ))
          )}
        </div>
      </section>

      <section>
        <h2 className="font-body text-[13px] font-semibold text-brand-grey uppercase tracking-wide mb-2">
          Recent events ({clubEvents.length})
        </h2>
        <div className="bg-white rounded-2xl border border-brand-grey/10 divide-y divide-brand-grey/10 overflow-hidden">
          {clubEvents.length === 0 ? (
            <p className="px-4 py-6 font-body text-sm text-brand-grey text-center">
              No events linked to this club.
            </p>
          ) : (
            clubEvents.slice(0, 20).map((e) => (
              <Link
                key={e.id}
                href={`/admin-panel/events/${e.id}`}
                className="px-4 py-3 flex items-center gap-3 active:bg-brand-off-white transition-colors"
              >
                <Icon name="calendar" className="w-4 h-4 text-brand-grey/50" />
                <div className="flex-1 min-w-0">
                  <p className="font-body text-[14px] text-brand-navy truncate">{e.title}</p>
                  <p className="font-body text-[11px] text-brand-grey">
                    {e.scheduled_start
                      ? new Date(e.scheduled_start).toLocaleDateString()
                      : "Unscheduled"}{" "}
                    · {e.event_type?.replace(/_/g, " ") ?? "—"}
                  </p>
                </div>
                <span className="font-body text-[11px] text-brand-grey capitalize">
                  {e.status?.replace(/_/g, " ")}
                </span>
              </Link>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
