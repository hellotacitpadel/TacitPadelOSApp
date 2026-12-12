import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill } from "@/components/dashboard/detail";
import NotionIcon from "@/components/dashboard/notion-icon";
import EventActivityList from "@/components/dashboard/event-activity";
import EventActions, { type CourtOption } from "@/components/dashboard/event-actions";
import SaleNew from "@/components/dashboard/sale-new";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});
const idr = (n: number) => `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const ymdFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const personName = (p: { first_name: string | null; last_name: string | null }) =>
  [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown";

export default async function EventDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase } = await requireRole("staff");

  const { data: event } = await supabase.from("events").select("*").eq("id", params.id).single();
  if (!event) notFound();

  const [
    { data: parent },
    { data: children },
    { data: court },
    { data: priceList },
    { data: coachLinks },
    { data: studentLinks },
    { data: peopleLinks },
    { data: orgLinks },
    { data: areaLinks },
    { data: saleLinks },
    { data: taskLinks },
    { data: auditRows },
    { data: allCourts },
    { data: allAreas },
    { data: allOrgs },
  ] = await Promise.all([
    event.parent_event_id
      ? supabase.from("events").select("id, title").eq("id", event.parent_event_id).single()
      : Promise.resolve({ data: null }),
    supabase.from("events").select("id, title, status, scheduled_start").eq("parent_event_id", event.id).order("scheduled_start", { ascending: true, nullsFirst: false }),
    event.court_id
      ? supabase.from("courts").select("id, name, clubs(id, acronym, name, organisation_id)").eq("id", event.court_id).single()
      : Promise.resolve({ data: null }),
    event.published_price_list_id
      ? supabase.from("pricing").select("id, period, framework_version").eq("id", event.published_price_list_id).single()
      : Promise.resolve({ data: null }),
    supabase.from("event_coaches").select("people(id, first_name, last_name, coach_level)").eq("event_id", event.id),
    supabase.from("event_students").select("people(id, first_name, last_name)").eq("event_id", event.id),
    supabase.from("event_people").select("people(id, first_name, last_name)").eq("event_id", event.id),
    supabase.from("event_organisations").select("organisations(id, name)").eq("event_id", event.id),
    supabase.from("event_areas").select("areas(id, name)").eq("event_id", event.id),
    supabase.from("sales_events").select("sales(id, title, sale_ref, status, final_charged_price_idr)").eq("event_id", event.id),
    supabase.from("task_events").select("tasks(id, title, status, deadline, priority)").eq("event_id", event.id),
    supabase.from("event_audit").select("id, actor, action, changes, created_at").eq("event_id", event.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("courts").select("id, name, clubs(acronym)").order("name"),
    supabase.from("areas").select("id, name").order("name"),
    supabase.from("organisations").select("id, name").order("name"),
  ]);

  const courtOptions: CourtOption[] = (allCourts ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    club_acronym:
      (Array.isArray(c.clubs) ? c.clubs[0]?.acronym : (c.clubs as { acronym: string } | null)?.acronym) ?? "",
  }));

  const audit = auditRows ?? [];
  const actorIds = [...new Set(audit.map((a) => a.actor).filter(Boolean))] as string[];
  const { data: actorPeople } = actorIds.length
    ? await supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
    : { data: [] };
  const actorName = new Map(
    (actorPeople ?? []).map((p) => [p.auth_user_id as string, personName(p)])
  );

  const rel = <T extends { id: string }>(links: { [k: string]: T[] | T | null }[] | null, key: string) =>
    (links ?? []).flatMap((l) => {
      const v = l[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });

  const coaches = rel<{ id: string; first_name: string | null; last_name: string | null; coach_level: string | null }>(coachLinks, "people");
  const students = rel<{ id: string; first_name: string | null; last_name: string | null }>(studentLinks, "people");
  const people = rel<{ id: string; first_name: string | null; last_name: string | null }>(peopleLinks, "people");
  const orgs = rel<{ id: string; name: string }>(orgLinks, "organisations");
  const areas = rel<{ id: string; name: string }>(areaLinks, "areas");
  const sales = rel<{ id: string; title: string; sale_ref: string | null; status: string; final_charged_price_idr: number | null }>(saleLinks, "sales");
  const tasks = rel<{ id: string; title: string; status: string; deadline: string | null; priority: string | null }>(taskLinks, "tasks");
  const club = court?.clubs as { id: string; acronym: string; name: string; organisation_id: string | null }[] | { id: string; acronym: string; name: string; organisation_id: string | null } | null;
  const clubRow = Array.isArray(club) ? club[0] : club;

  const hasFinancial =
    event.financial_route || event.paid_to || event.payment_channel ||
    event.payment_verified_at || event.published_price_per_student_idr != null || priceList;

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/events">Events</BackLink>
        <div className="flex items-center gap-2 flex-wrap">
          <h3 className="font-heading text-xl text-brand-navy flex items-center gap-2"><NotionIcon name={event.icon_name} color={event.icon_color} size={20} className="shrink-0" /><span>{event.title}</span></h3>
          <StatusPill status={event.status} />
          {event.product_code && (
            <span className="font-body text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-brand-navy/[0.07] text-brand-navy">
              {event.product_code}
            </span>
          )}
          <span className="ml-auto flex items-center gap-2">
            <SaleNew eventId={event.id} eventTitle={event.title} label="Record payment" />
            <EventActions
              eventId={event.id}
              title={event.title}
              status={event.status}
              date={event.scheduled_start ? ymdFmt.format(new Date(event.scheduled_start)) : ""}
              startTime={event.scheduled_start ? timeFmt.format(new Date(event.scheduled_start)) : ""}
              endTime={event.scheduled_end ? timeFmt.format(new Date(event.scheduled_end)) : ""}
              courtId={event.court_id}
              capacity={event.capacity ?? 0}
              courts={courtOptions}
              eventType={event.event_type}
              initialCoaches={coaches}
              initialStudents={students.map((s) => ({ ...s, coach_level: null }))}
              areas={allAreas ?? []}
              initialAreaIds={areas.map((a) => a.id)}
              organisations={allOrgs ?? []}
              initialOrgIds={orgs.map((o) => o.id)}
            />
          </span>
        </div>
        {parent && (
          <ListRow
            href={`/admin-panel/events/${parent.id}`}
            title={parent.title}
            sub="Part of container"
          />
        )}
      </div>

      {/* Schedule */}
      <Card title="Schedule">
        {event.scheduled_start ? (
          <>
            <Row label="Date">{dateFmt.format(new Date(event.scheduled_start))}</Row>
            <Row label="Time">
              {timeFmt.format(new Date(event.scheduled_start))}
              {event.scheduled_end && ` – ${timeFmt.format(new Date(event.scheduled_end))}`}
            </Row>
          </>
        ) : (
          <Row label="Date">Unscheduled</Row>
        )}
        {event.time_slot && <Row label="Slot">{event.time_slot.toUpperCase()}{event.clash_suffix ?? ""}</Row>}
        {court && (
          <Row label="Court">
            {court.name}
            {clubRow && ` · ${clubRow.acronym}`}
            {clubRow?.organisation_id && (
              <>
                {" — "}
                <a href={`/admin-panel/organisations/${clubRow.organisation_id}`} className="text-brand-burgundy">
                  {clubRow.name}
                </a>
              </>
            )}
          </Row>
        )}
        {!court && event.court_name && <Row label="Court">{event.court_name}</Row>}
        {event.facility && <Row label="Facility"><span className="capitalize">{event.facility.replace(/_/g, " ")}</span></Row>}
      </Card>

      {/* Classification */}
      <Card title="Details">
        {event.event_type && <Row label="Type"><span className="capitalize">{event.event_type.replace(/_/g, " ")}</span></Row>}
        {event.clinic_level && <Row label="Level"><span className="uppercase">{event.clinic_level}</span></Row>}
        {event.clinic_format && <Row label="Format">{event.clinic_format}</Row>}
        {event.player_academy_tier && <Row label="PA Tier"><span className="capitalize">{event.player_academy_tier}</span></Row>}
        <Row label="Capacity">{event.capacity}</Row>
      </Card>

      {/* Financial */}
      {hasFinancial && (
        <Card title="Financial">
          {event.published_price_per_student_idr != null && (
            <Row label="Price pp">{idr(event.published_price_per_student_idr)}</Row>
          )}
          {priceList && <Row label="Rate card">{priceList.framework_version ? `${priceList.framework_version} · ` : ""}{priceList.period}</Row>}
          {event.financial_route && <Row label="Route"><span className="capitalize">{event.financial_route.replace(/_/g, " ")}</span></Row>}
          {event.paid_to && <Row label="Paid to"><span className="capitalize">{event.paid_to.replace(/_/g, " ")}</span></Row>}
          {event.payment_channel && <Row label="Channel"><span className="capitalize">{event.payment_channel.replace(/_/g, " ")}</span></Row>}
          {event.payment_verified_at && <Row label="Verified">{event.payment_verified_at}</Row>}
          {event.payment_processing_exception && <Row label="Exception">Payment processing exception</Row>}
        </Card>
      )}

      {/* Sales */}
      {sales.length > 0 && (
        <Card title={`Sales (${sales.length})`}>
          {sales.map((s) => (
            <ListRow
              key={s.id}
              href={`/admin-panel/sales/${s.id}`}
              title={s.title}
              sub={s.sale_ref ?? undefined}
              right={
                <>
                  <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                    {s.final_charged_price_idr != null ? idr(s.final_charged_price_idr) : "—"}
                  </span>
                  <StatusPill status={s.status} />
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Cancellation */}
      {(event.cancelled_by || event.cancellation_notes) && (
        <Card title="Cancellation">
          {event.cancelled_by && <Row label="By"><span className="capitalize">{event.cancelled_by}</span></Row>}
          {event.cancellation_notes && <Row label="Notes">{event.cancellation_notes}</Row>}
        </Card>
      )}

      {/* Child events (sessions / enrollments) */}
      {(children?.length ?? 0) > 0 && (
        <Card title={`Sessions & enrollments (${children!.length})`}>
          {children!.map((c) => (
            <ListRow
              key={c.id}
              href={`/admin-panel/events/${c.id}`}
              title={c.title}
              sub={c.scheduled_start ? dateFmt.format(new Date(c.scheduled_start)) : "Unscheduled"}
              right={<StatusPill status={c.status} />}
            />
          ))}
        </Card>
      )}

      {/* People */}
      {coaches.length > 0 && (
        <Card title={`Coaches (${coaches.length})`}>
          {coaches.map((p) => (
            <ListRow key={p.id} href={`/admin-panel/people/${p.id}`} title={personName(p)} />
          ))}
        </Card>
      )}
      {students.length > 0 && (
        <Card title={`Students (${students.length})`}>
          {students.map((p) => (
            <ListRow key={p.id} href={`/admin-panel/people/${p.id}`} title={personName(p)} />
          ))}
        </Card>
      )}
      {people.length > 0 && (
        <Card title={`People (${people.length})`}>
          {people.map((p) => (
            <ListRow key={p.id} href={`/admin-panel/people/${p.id}`} title={personName(p)} />
          ))}
        </Card>
      )}

      {/* Orgs + areas */}
      {orgs.length > 0 && (
        <Card title="Organisations">
          {orgs.map((o) => (
            <ListRow key={o.id} href={`/admin-panel/organisations/${o.id}`} title={o.name} />
          ))}
        </Card>
      )}
      {areas.length > 0 && (
        <Card title="Functional Areas">
          <div className="px-4 sm:px-5 py-3 flex flex-wrap gap-1.5">
            {areas.map((a) => (
              <span key={a.id} className="font-body text-xs px-2.5 py-1 rounded-full bg-brand-navy/[0.07] text-brand-navy">
                {a.name}
              </span>
            ))}
          </div>
        </Card>
      )}
      {tasks.length > 0 && (
        <Card title={`Tasks (${tasks.length})`}>
          {tasks.map((t) => (
            <ListRow
              key={t.id}
              href={`/admin-panel/tasks/${t.id}`}
              title={t.title}
              sub={t.deadline ? `due ${dateFmt.format(new Date(t.deadline))}` : undefined}
              right={<StatusPill status={t.status} />}
            />
          ))}
        </Card>
      )}
      {/* Audit activity — Notion "Updates" equivalent */}
      {audit.length > 0 && (
        <Card title={`Activity (${audit.length})`}>
          <EventActivityList items={audit} actorName={actorName} />
        </Card>
      )}
    </div>
  );
}
