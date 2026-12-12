import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, Row, ListRow, StatusPill } from "@/components/dashboard/detail";
import TaskControls from "@/components/dashboard/task-controls";
import EventActivityList from "@/components/dashboard/event-activity";
import { notFound } from "next/navigation";

const one = <T,>(v: T | T[] | null): T | null =>
  Array.isArray(v) ? v[0] ?? null : v;
const full = (p: { first_name: string | null; last_name: string | null } | null) =>
  p ? [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown" : null;

const dtFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric",
  hour: "2-digit", minute: "2-digit",
});
const dFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric",
});
const fmt = (iso: string | null) => (iso ? dtFmt.format(new Date(iso)) : null);
const fmtD = (iso: string | null) => (iso ? dFmt.format(new Date(iso)) : null);

export default async function TaskPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
  const { supabase, user } = await requireRole("staff");

  const [{ data: t }, { data: me }, { data: staffData }] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        `id, title, status, task_type, priority, db_group,
         scheduled, deadline, completed, deadline_status, staleness, min_access,
         parent_task_id, created_by_name, edited_by_name,
         notion_page_id, created_at, updated_at,
         parent:parent_task_id(id, title, status)`
      )
      .eq("id", params.id)
      .single(),
    supabase.from("people").select("id").eq("auth_user_id", user.id).maybeSingle(),
    supabase.from("employee_profiles").select("person_id, name").not("person_id", "is", null),
  ]);
  if (!t) notFound();

  const peopleJoin = "people(id, first_name, last_name)";
  const [
    { data: responsible }, { data: informed }, { data: verifiers },
    { data: authors }, { data: fao }, { data: tpeople },
    { data: tevents }, { data: tareas }, { data: torgs }, { data: tsales },
    { data: subtasks },
    { data: auditRows },
  ] = await Promise.all([
    supabase.from("task_responsible").select(`person_id, ${peopleJoin}`).eq("task_id", t.id),
    supabase.from("task_informed").select(peopleJoin).eq("task_id", t.id),
    supabase.from("task_verifiers").select(peopleJoin).eq("task_id", t.id),
    supabase.from("task_authors").select(peopleJoin).eq("task_id", t.id),
    supabase.from("task_fao").select(peopleJoin).eq("task_id", t.id),
    supabase.from("task_people").select(peopleJoin).eq("task_id", t.id),
    supabase.from("task_events").select("events(id, title)").eq("task_id", t.id),
    supabase.from("task_areas").select("areas(id, name)").eq("task_id", t.id),
    supabase.from("task_organisations").select("organisations(id, name)").eq("task_id", t.id),
    supabase.from("task_sales").select("sales(id, title)").eq("task_id", t.id),
    supabase.from("tasks").select("id, title, status").eq("parent_task_id", t.id),
    supabase.from("task_audit").select("id, actor, action, changes, created_at").eq("task_id", t.id).order("created_at", { ascending: false }).limit(50),
  ]);

  type PN = { id: string; first_name: string | null; last_name: string | null };
  const names = (rows: { people: PN | PN[] | null }[] | null) =>
    (rows ?? []).map((r) => one(r.people)).filter(Boolean) as PN[];

  const responsiblePeople = names(responsible as any);
  const staff = ((staffData ?? []) as { person_id: string; name: string }[])
    .map((s) => ({ id: s.person_id, name: s.name }));
  const parent = one(t.parent as any);

  const audit = auditRows ?? [];
  const actorIds = [...new Set(audit.map((a) => a.actor).filter(Boolean))] as string[];
  const { data: actorPeople } = actorIds.length
    ? await supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
    : { data: [] };
  const actorName = new Map(
    (actorPeople ?? []).map((p) => [p.auth_user_id as string, full(p) ?? "Unknown"])
  );

  const overdue =
    t.deadline &&
    new Date(t.deadline) < new Date() &&
    !["done", "cancelled", "failed"].includes(t.status);

  return (
    <div className="max-w-3xl space-y-6">
      <BackLink href="/admin-panel/tasks">All tasks</BackLink>

      {/* header */}
      <div>
        <h3 className="font-heading text-2xl text-brand-navy">{t.title}</h3>
        <div className="mt-2 flex items-center gap-2 flex-wrap">
          <StatusPill status={t.status} />
          {t.task_type && (
            <span className="font-body text-[11px] px-2.5 py-1 rounded-full capitalize bg-brand-burgundy/10 text-brand-burgundy">
              {t.task_type.replace(/_/g, " ")}
            </span>
          )}
          {t.priority && (
            <span className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
              t.priority === "high"
                ? "bg-red-500/10 text-red-600"
                : t.priority === "medium"
                  ? "bg-brand-yellow/20 text-brand-navy"
                  : "bg-brand-grey/10 text-brand-grey"
            }`}>
              {t.priority} priority
            </span>
          )}
          {t.db_group && (
            <span className="font-body text-[11px] px-2.5 py-1 rounded-full bg-brand-grey/10 text-brand-grey uppercase">
              {t.db_group}
            </span>
          )}
          {overdue && (
            <span className="font-body text-[11px] px-2.5 py-1 rounded-full bg-red-500/10 text-red-600 font-medium">
              overdue
            </span>
          )}
        </div>
        <div className="mt-3">
          <TaskControls
            taskId={t.id}
            status={t.status}
            assigneeIds={responsiblePeople.map((p) => p.id)}
            myPersonId={me?.id ?? null}
            staff={staff}
          />
        </div>
      </div>

      {/* schedule */}
      <Card title="Schedule">
        <Row label="Scheduled">{fmt(t.scheduled) ?? "—"}</Row>
        <Row label="Deadline">
          <span className={overdue ? "text-red-500 font-medium" : ""}>
            {fmt(t.deadline) ?? "—"}
          </span>
        </Row>
        <Row label="Completed">{fmt(t.completed) ?? "—"}</Row>
        {t.deadline_status && <Row label="Due status">{t.deadline_status}</Row>}
        {t.staleness && <Row label="Staleness">{t.staleness}</Row>}
      </Card>

      {/* assignees */}
      <Card title="People">
        <Row label="Responsible">
          {responsiblePeople.length
            ? responsiblePeople.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && ", "}
                  <Link href={`/admin-panel/people/${p.id}`} className="text-brand-burgundy underline underline-offset-2">{full(p)}</Link>
                </span>
              ))
            : "—"}
        </Row>
        {names(informed as any).length > 0 && (
          <Row label="Informed">{names(informed as any).map(full).join(", ")}</Row>
        )}
        {names(verifiers as any).length > 0 && (
          <Row label="Verifiers">{names(verifiers as any).map(full).join(", ")}</Row>
        )}
        {names(authors as any).length > 0 && (
          <Row label="Authors">{names(authors as any).map(full).join(", ")}</Row>
        )}
        {names(fao as any).length > 0 && (
          <Row label="FAO">{names(fao as any).map(full).join(", ")}</Row>
        )}
        {names(tpeople as any).length > 0 && (
          <Row label="Linked">{names(tpeople as any).map(full).join(", ")}</Row>
        )}
      </Card>

      {/* hierarchy */}
      {(parent || (subtasks?.length ?? 0) > 0) && (
        <Card title="Hierarchy">
          {parent && (
            <ListRow
              href={`/admin-panel/tasks/${parent.id}`}
              title={`↑ ${parent.title}`}
              sub="parent task"
              right={<StatusPill status={parent.status} />}
            />
          )}
          {(subtasks ?? []).map((s: { id: string; title: string; status: string }) => (
            <ListRow
              key={s.id}
              href={`/admin-panel/tasks/${s.id}`}
              title={s.title}
              sub="sub-task"
              right={<StatusPill status={s.status} />}
            />
          ))}
        </Card>
      )}

      {/* linked entities */}
      {((tevents?.length ?? 0) + (tareas?.length ?? 0) + (torgs?.length ?? 0) + (tsales?.length ?? 0)) > 0 && (
        <Card title="Linked">
          {(tevents ?? []).map((r: any) => {
            const e = one(r.events);
            return e && <ListRow key={e.id} href={`/admin-panel/events/${e.id}`} title={e.title} sub="event" />;
          })}
          {(tsales ?? []).map((r: any) => {
            const s = one(r.sales);
            return s && <ListRow key={s.id} href={`/admin-panel/sales/${s.id}`} title={s.title} sub="sale" />;
          })}
          {(torgs ?? []).map((r: any) => {
            const o = one(r.organisations);
            return o && <ListRow key={o.id} href={`/admin-panel/organisations/${o.id}`} title={o.name} sub="organisation" />;
          })}
          {(tareas ?? []).map((r: any) => {
            const a = one(r.areas);
            return a && <ListRow key={a.id} href={`/admin-panel/areas/${a.id}`} title={a.name} sub="area" />;
          })}
        </Card>
      )}

      {/* meta */}
      <Card title="Details">
        {t.created_by_name && <Row label="Created by">{t.created_by_name}</Row>}
        {t.edited_by_name && <Row label="Edited by">{t.edited_by_name}</Row>}
        <Row label="Created">{fmtD(t.created_at)}</Row>
        <Row label="Updated">{fmt(t.updated_at)}</Row>
        {t.min_access && <Row label="Min access">{t.min_access}</Row>}
        <Row label="Notion">
          <a
            href={`https://www.notion.so/${t.notion_page_id}`}
            target="_blank"
            rel="noreferrer"
            className="text-brand-burgundy underline underline-offset-2"
          >
            Open in Notion
          </a>
        </Row>
      </Card>

      {audit.length > 0 && (
        <Card title={`Activity (${audit.length})`}>
          <EventActivityList items={audit} actorName={actorName} />
        </Card>
      )}
    </div>
  );
}
