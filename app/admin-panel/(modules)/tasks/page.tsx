import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import TasksFilters from "@/components/dashboard/tasks-filters";
import TasksSections from "@/components/dashboard/tasks-sections";
import TasksDirectory, {
  type DirectoryTask,
} from "@/components/dashboard/tasks-directory";
import EventActivityList from "@/components/dashboard/event-activity";

const CLOSED = ["done", "cancelled", "failed"];
const OPEN_STATUSES = ["in_progress", "inbox", "awaiting", "paused", "not_started", "review", "parked"];

interface TaskRow {
  id: string;
  title: string;
  status: string;
  task_type: string | null;
  priority: string | null;
  db_group: string | null;
  deadline: string | null;
  scheduled: string | null;
  created_at: string;
  task_responsible: { person_id: string; people: PersonName | PersonName[] | null }[];
}
interface PersonName {
  first_name: string | null;
  last_name: string | null;
}

const one = <T,>(v: T | T[] | null): T | null =>
  Array.isArray(v) ? v[0] ?? null : v;
const full = (p: PersonName | null) =>
  p ? [p.first_name, p.last_name].filter(Boolean).join(" ") || null : null;

export default async function TasksPage({
  searchParams,
}: {
  searchParams: { q?: string; view?: string; type?: string; priority?: string; group?: string };
}) {
  const { supabase, user } = await requireRole("staff");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const view = searchParams.view ?? "active";

  const { data: me } = await supabase
    .from("people")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const { data } = await supabase
    .from("tasks")
    .select(
      `id, title, status, task_type, priority, db_group, deadline, scheduled, created_at,
       task_responsible(person_id, people(first_name, last_name))`
    )
    .order("created_at", { ascending: false })
    .limit(2000);
  const all = (data ?? []) as TaskRow[];

  // Global audit feed — latest task changes across the directory
  const { data: auditAll } = await supabase
    .from("task_audit")
    .select("id, task_id, actor, action, changes, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const auditTaskIds = [...new Set((auditAll ?? []).map((a) => a.task_id))];
  const auditActorIds = [...new Set((auditAll ?? []).map((a) => a.actor).filter(Boolean))] as string[];
  const [{ data: auditTasks }, { data: actorPeople }] = await Promise.all([
    auditTaskIds.length
      ? supabase.from("tasks").select("id, title").in("id", auditTaskIds)
      : Promise.resolve({ data: [] }),
    auditActorIds.length
      ? supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", auditActorIds)
      : Promise.resolve({ data: [] }),
  ]);
  const taskTitleById = new Map((auditTasks ?? []).map((t) => [t.id as string, t.title as string]));
  const actorNameByUid = new Map(
    (actorPeople ?? []).map((p) => [
      p.auth_user_id as string,
      full(p as PersonName) ?? "Unknown",
    ])
  );
  const updates = (auditAll ?? []).map((a) => ({
    ...a,
    link: taskTitleById.has(a.task_id)
      ? { href: `/admin-panel/tasks/${a.task_id}`, title: taskTitleById.get(a.task_id)! }
      : null,
  }));

  const now = new Date();
  const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(todayStart); weekEnd.setDate(weekEnd.getDate() + 7);

  const isActive = (t: TaskRow) => !CLOSED.includes(t.status);
  const isOverdue = (t: TaskRow) =>
    isActive(t) && !!t.deadline && new Date(t.deadline) < todayStart;
  const isMine = (t: TaskRow) =>
    !!me?.id && t.task_responsible.some((r) => r.person_id === me.id);

  // ---- Analytics (over all rows) ----
  const count = (f: (t: TaskRow) => boolean) => all.filter(f).length;
  const by = (key: keyof Pick<TaskRow, "status" | "task_type" | "priority" | "db_group">) =>
    [...new Set(all.map((t) => t[key] ?? "none"))]
      .map((l) => ({ label: l as string, count: all.filter((t) => (t[key] ?? "none") === l).length }))
      .filter((b) => b.count > 0)
      .sort((a, b) => b.count - a.count);

  // ---- View filter ----
  let rows = all;
  if (view === "mine") rows = rows.filter(isMine);
  else if (view === "overdue") rows = rows.filter(isOverdue);
  else if (view === "all") { /* no filter */ }
  else if (view && view !== "active") rows = rows.filter((t) => t.status === view);
  else rows = rows.filter(isActive); // default "active"

  // ---- Drill-down filters (from analytics rows) ----
  const fType = searchParams.type ?? "";
  const fPriority = searchParams.priority ?? "";
  const fGroup = searchParams.group ?? "";
  if (fType) rows = rows.filter((t) => (t.task_type ?? "none") === fType);
  if (fPriority) rows = rows.filter((t) => (t.priority ?? "none") === fPriority);
  if (fGroup) rows = rows.filter((t) => (t.db_group ?? "none") === fGroup);

  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((t) =>
      words.every((w) =>
        [
          t.title,
          t.status,
          t.task_type,
          t.db_group,
          ...t.task_responsible.map((r) => full(one(r.people))),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(w)
      )
    );
  }

  // ---- Deadline buckets ----
  const toTask = (t: TaskRow): DirectoryTask => ({
    id: t.id,
    title: t.title,
    status: t.status,
    task_type: t.task_type,
    priority: t.priority,
    deadline: t.deadline,
    assignees: t.task_responsible
      .map((r) => full(one(r.people))?.split(" ")[0])
      .filter(Boolean) as string[],
  });
  const byDeadline = (a: TaskRow, b: TaskRow) => {
    const ta = a.deadline ? new Date(a.deadline).getTime() : Infinity;
    const tb = b.deadline ? new Date(b.deadline).getTime() : Infinity;
    if (ta !== tb) return ta - tb;
    return (a.priority === "high" ? 0 : 1) - (b.priority === "high" ? 0 : 1);
  };

  const open = rows.filter(isActive).sort(byDeadline);
  const closed = rows.filter((t) => !isActive(t)).sort(byDeadline);
  const bucket = (pred: (t: TaskRow) => boolean) => open.filter(pred).map(toTask);

  const groups = [
    { label: "Overdue", tone: "red" as const, tasks: bucket(isOverdue) },
    {
      label: "Due this week", tone: "navy" as const,
      tasks: bucket(
        (t) => !!t.deadline && new Date(t.deadline) >= todayStart && new Date(t.deadline) < weekEnd
      ),
    },
    {
      label: "Later", tone: "grey" as const,
      tasks: bucket((t) => !!t.deadline && new Date(t.deadline) >= weekEnd),
    },
    { label: "No deadline", tone: "grey" as const, tasks: bucket((t) => !t.deadline) },
    { label: "Done & closed", tone: "grey" as const, tasks: closed.map(toTask) },
  ].filter((g) => g.tasks.length > 0);

  const viewLabel = view === "active" ? "active" : view.replace(/_/g, " ");

  return (
    <ModulePage
      title="Tasks"
      subtitle="Internal work tracker — tasks, sub-tasks, and change requests."
      icon="check"
      emptyText="No tasks yet."
    >
      <TasksSections
        stats={[
          { key: "total", label: "Active", value: count(isActive) },
          { key: "mine", label: "Mine", value: count(isMine) },
          { key: "overdue", label: "Overdue", value: count(isOverdue), sub: "needs attention" },
          { key: "in_progress", label: "In progress", value: count((t) => t.status === "in_progress") },
          { key: "done", label: "Done", value: count((t) => t.status === "done") },
        ]}
        statusBreakdown={by("status")}
        typeBreakdown={by("task_type")}
        priorityBreakdown={by("priority")}
        groupBreakdown={by("db_group")}
        total={all.length}
        controls={<TasksFilters />}
        updates={
          updates.length > 0 ? (
            <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
              <EventActivityList items={updates} actorName={actorNameByUid} />
            </div>
          ) : undefined
        }
      >
        {/* Mobile: compact controls row (desktop lives in the tabs row) */}
        <div className="sm:hidden flex justify-end">
          <TasksFilters />
        </div>

        {(view !== "active" || q || fType || fPriority || fGroup) && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-brand-grey">Filtered:</span>
            {[
              view !== "active" ? viewLabel : null,
              fType && fType.replace(/_/g, " "),
              fPriority && `${fPriority} priority`,
              fGroup && `group: ${fGroup}`,
              q && `“${q}”`,
            ]
              .filter(Boolean)
              .map((f) => (
                <span
                  key={f}
                  className="font-body text-xs px-2.5 py-1 rounded-full capitalize
                    bg-brand-burgundy/10 text-brand-burgundy"
                >
                  {f}
                </span>
              ))}
            <Link
              href="/admin-panel/tasks"
              className="font-body text-xs text-brand-burgundy underline underline-offset-2"
            >
              clear
            </Link>
          </div>
        )}

        {groups.length > 0 ? (
          <TasksDirectory groups={groups} q={q} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No {viewLabel} tasks
              {q && <span className="font-medium text-brand-navy"> matching “{q}”</span>}
            </p>
          </div>
        )}
      </TasksSections>
    </ModulePage>
  );
}
