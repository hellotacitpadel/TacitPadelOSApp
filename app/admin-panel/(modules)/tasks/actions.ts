"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dashboard";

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
