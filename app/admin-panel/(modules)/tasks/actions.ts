"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dashboard";
import type { AuditFeed } from "@/components/dashboard/lazy-audit-log";

const STATUSES = [
  "inbox", "not_started", "parked", "awaiting", "paused",
  "in_progress", "review", "done", "cancelled", "failed",
] as const;

async function myPersonId(supabase: any, authUserId: string) {
  const { data } = await supabase
    .from("people")
    .select("id")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  return data?.id ?? null;
}

export async function setTaskStatus(taskId: string, status: string) {
  if (!STATUSES.includes(status as any)) return { error: "Bad status." };
  const { supabase } = await requireRole("staff");
  const patch: Record<string, unknown> = { status };
  if (status === "done") patch.completed = new Date().toISOString();
  const { error } = await supabase.from("tasks").update(patch).eq("id", taskId);
  if (error) return { error: error.message };
  revalidatePath("/admin-panel/tasks");
  return { ok: true };
}

// Add the caller to task_responsible (keeps existing assignees)
export async function takeTask(taskId: string) {
  const { supabase, user } = await requireRole("staff");
  const me = await myPersonId(supabase, user.id);
  if (!me) return { error: "Your account isn't linked to a person record." };
  const { error } = await supabase
    .from("task_responsible")
    .upsert({ task_id: taskId, person_id: me }, { ignoreDuplicates: true });
  if (error) return { error: error.message };
  revalidatePath("/admin-panel/tasks");
  return { ok: true };
}

// Set the single assignee (replaces task_responsible contents)
export async function assignTask(taskId: string, personId: string | null) {
  const { supabase } = await requireRole("staff");
  const { error: delErr } = await supabase
    .from("task_responsible")
    .delete()
    .eq("task_id", taskId);
  if (delErr) return { error: delErr.message };
  if (personId) {
    const { error } = await supabase
      .from("task_responsible")
      .insert({ task_id: taskId, person_id: personId });
    if (error) return { error: error.message };
  }
  revalidatePath("/admin-panel/tasks");
  return { ok: true };
}

export async function getTaskAudit(): Promise<AuditFeed> {
  const { supabase } = await requireRole("staff");
  const { data: auditAll } = await supabase
    .from("task_audit")
    .select("id, task_id, actor, action, changes, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = auditAll ?? [];
  const taskIds = [...new Set(rows.map((a) => a.task_id))];
  const actorIds = [...new Set(rows.map((a) => a.actor).filter(Boolean))] as string[];
  const [{ data: tasks }, { data: actorPeople }] = await Promise.all([
    taskIds.length
      ? supabase.from("tasks").select("id, title").in("id", taskIds)
      : Promise.resolve({ data: [] as { id: string; title: string | null }[] }),
    actorIds.length
      ? supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
      : Promise.resolve({ data: [] as { auth_user_id: string | null; first_name: string | null; last_name: string | null }[] }),
  ]);
  const titleById = new Map((tasks ?? []).map((t) => [t.id, t.title]));
  const actors: Record<string, string> = {};
  for (const p of actorPeople ?? []) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (p.auth_user_id && n) actors[p.auth_user_id] = n;
  }
  return {
    items: rows.map((a) => ({
      ...a,
      changes: a.changes as Record<string, unknown> | null,
      link: titleById.has(a.task_id)
        ? { href: `/admin-panel/tasks/${a.task_id}`, title: titleById.get(a.task_id)! }
        : null,
    })),
    actors,
  };
}
