"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dashboard";

// Resolve the caller's auth user → their people row (staff sender)
async function myPersonId(supabase: any, authUserId: string) {
  const { data } = await supabase
    .from("people")
    .select("id")
    .eq("auth_user_id", authUserId)
    .maybeSingle();
  return data?.id ?? null;
}

export async function sendMessage(conversationId: string, body: string) {
  const text = body.trim();
  if (!text) return { error: "Message is empty." };
  const { supabase, user } = await requireRole("staff");
  const senderId = await myPersonId(supabase, user.id);

  // Outbound rows start 'queued' — a provider integration flushes them
  // to 'sent' once Meta/Twilio/WAHA is wired.
  const { error } = await supabase.from("messages").insert({
    conversation_id: conversationId,
    direction: "outbound",
    body: text,
    status: "queued",
    sender_id: senderId,
  });
  if (error) return { error: error.message };

  await supabase
    .from("conversations")
    .update({ unread_count: 0 })
    .eq("id", conversationId);

  revalidatePath("/admin-panel/crm");
  return { ok: true };
}

export async function setConversationStatus(id: string, status: string) {
  if (!["open", "pending", "resolved"].includes(status)) return { error: "Bad status." };
  const { supabase } = await requireRole("staff");
  const { error } = await supabase
    .from("conversations")
    .update({ status, unread_count: status === "resolved" ? 0 : undefined })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin-panel/crm");
  revalidatePath("/admin-panel/crm");
  return { ok: true };
}

export async function setAssignee(id: string, personId: string | null) {
  const { supabase } = await requireRole("staff");
  const { error } = await supabase
    .from("conversations")
    .update({ assignee_id: personId })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin-panel/crm");
  revalidatePath("/admin-panel/crm");
  return { ok: true };
}

export async function setFollowUp(id: string, iso: string | null) {
  const { supabase } = await requireRole("staff");
  const { error } = await supabase
    .from("conversations")
    .update({ follow_up_at: iso })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin-panel/crm");
  return { ok: true };
}

export async function markRead(id: string) {
  const { supabase } = await requireRole("staff");
  await supabase.from("conversations").update({ unread_count: 0 }).eq("id", id);
  return { ok: true };
}

export async function startConversation(personId: string) {
  const { supabase, user } = await requireRole("staff");
  const me = await myPersonId(supabase, user.id);

  // Reuse an existing open whatsapp thread for this person if present
  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("person_id", personId)
    .eq("channel", "whatsapp")
    .neq("status", "resolved")
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (existing) return { ok: true, id: existing.id };

  const { data, error } = await supabase
    .from("conversations")
    .insert({ person_id: personId, assignee_id: me, channel: "whatsapp" })
    .select("id")
    .single();
  if (error) return { error: error.message };
  revalidatePath("/admin-panel/crm");
  return { ok: true, id: data.id };
}

export async function searchPeople(q: string) {
  const { supabase } = await requireRole("staff");
  const { data, error } = await supabase
    .from("people")
    .select("id, first_name, last_name, phone")
    .not("phone", "is", null)
    .or(`first_name.ilike.%${q}%,last_name.ilike.%${q}%,phone.ilike.%${q}%`)
    .order("first_name")
    .limit(8);
  if (error) return { error: error.message };
  return { ok: true, people: data ?? [] };
}
