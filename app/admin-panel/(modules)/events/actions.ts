"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dashboard";
import { buildEventTitle, productMeta, timeSlotFor } from "@/lib/finance";

export interface EventPersonHit {
  id: string;
  first_name: string | null;
  last_name: string | null;
  coach_level: string | null;
}

const PEOPLE_PAGE = 30;

export async function searchEventPeople(q: string, coachesOnly = false, offset = 0) {
  const { supabase } = await requireRole("staff");
  const safe = q.replace(/[(),'"\\%_]/g, "").trim();
  let query = supabase
    .from("people")
    .select("id, first_name, last_name, coach_level", { count: "exact" })
    .order("first_name")
    .range(offset, offset + PEOPLE_PAGE - 1);
  if (coachesOnly) query = query.not("coach_level", "is", null);
  if (safe.length >= 2)
    query = query.or(`first_name.ilike.%${safe}%,last_name.ilike.%${safe}%,aka.ilike.%${safe}%`);
  const { data, count, error } = await query;
  if (error) return { error: error.message };
  return { ok: true, people: (data ?? []) as EventPersonHit[], total: count ?? 0 };
}

export interface CreateEventInput {
  product: string;
  date: string; // YYYY-MM-DD (venue local)
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  clubId: string;
  courtId?: string | null;
  coachIds: string[];
  studentIds: string[];
  capacity: number;
  facility?: string;
  courtName?: string | null;
}

export async function createEvent(input: CreateEventInput) {
  const { supabase, user } = await requireRole("staff");

  const meta = productMeta(input.product);
  if (!meta) return { error: "Pick a product." };
  if (!input.date || !input.startTime) return { error: "Date and start time are required." };
  if (!input.endTime) return { error: "End time is required." };
  if (!input.clubId) return { error: "Pick a venue." };
  if (meta.needsCoach && input.coachIds.length === 0)
    return { error: `${meta.label} needs at least one coach.` };
  if (input.coachIds.length > 2) return { error: "At most two coaches per event." };
  if (input.studentIds.length === 0) return { error: "Add at least one student." };
  if (input.studentIds.length > meta.capacityMax)
    return { error: `${meta.label} allows at most ${meta.capacityMax} students.` };

  const capacity = Math.max(0, Math.floor(input.capacity));
  if (capacity < meta.capacityMin || capacity > meta.capacityMax)
    return {
      error: `${meta.label} capacity must be ${meta.capacityMin}–${meta.capacityMax}.`,
    };

  // Interpret times as Asia/Jakarta wall time → UTC instants
  const start = new Date(`${input.date}T${input.startTime}:00+07:00`);
  const end = new Date(`${input.date}T${input.endTime}:00+07:00`);
  if (!Number.isFinite(start.getTime())) return { error: "Bad start time." };
  if (!Number.isFinite(end.getTime()) || end <= start)
    return { error: "End time must be after start time." };

  // Resolve names needed for the convention title
  const [{ data: club }, { data: coach }, { data: firstStudent }] = await Promise.all([
    supabase.from("clubs").select("id, acronym, name").eq("id", input.clubId).maybeSingle(),
    meta.needsCoach
      ? supabase.from("people").select("first_name, last_name").eq("id", input.coachIds[0]).maybeSingle()
      : Promise.resolve({ data: null }),
    meta.key === "player_academy" && input.studentIds[0]
      ? supabase.from("people").select("first_name, last_name").eq("id", input.studentIds[0]).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (!club) return { error: "Venue not found." };

  const nameOf = (p: { first_name: string | null; last_name: string | null } | null) =>
    [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();

  const startIso = start.toISOString();
  const title = buildEventTitle({
    productKey: input.product,
    venueAcronym: club.acronym,
    coachName: nameOf(coach),
    studentName: nameOf(firstStudent),
    capacity,
    scheduledStart: startIso,
  });

  const { data: event, error } = await supabase
    .from("events")
    .insert({
      title,
      status: "inbox",
      scheduled_start: startIso,
      scheduled_end: end.toISOString(),
      event_type: input.product,
      product_code: meta.code,
      facility: input.courtId ? "on_court" : input.facility ?? "tbc",
      capacity,
      court_id: input.courtId ?? null,
      court_name: input.courtName ?? null,
      financial_route: "payment_v1",
      time_slot: timeSlotFor(startIso),
      created_by: user.id,
      updated_by: user.id,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  const eventId = event.id as string;
  const junctionWrites: PromiseLike<{ error: { message: string } | null }>[] = [
    supabase.from("event_clubs").insert({ event_id: eventId, club_id: input.clubId }),
    ...input.coachIds.map((pid) =>
      supabase.from("event_coaches").insert({ event_id: eventId, person_id: pid })
    ),
    ...input.studentIds.map((pid) =>
      supabase.from("event_students").insert({ event_id: eventId, person_id: pid })
    ),
  ];
  const results = await Promise.all(junctionWrites);
  const failed = results.find((r) => r.error);
  if (failed?.error)
    return { error: `Event created but a link failed: ${failed.error.message}`, id: eventId };

  revalidatePath("/admin-panel/events");
  return { ok: true, id: eventId };
}

export interface UpdateEventInput {
  status?: string;
  date?: string;       // YYYY-MM-DD (venue local)
  startTime?: string;  // HH:MM
  endTime?: string;    // HH:MM
  courtId?: string | null;
  capacity?: number;
  cancellationNotes?: string | null;
  coachIds?: string[];
  studentIds?: string[];
  areaIds?: string[];
  orgIds?: string[];
}

async function syncJunction(
  supabase: Awaited<ReturnType<typeof requireRole>>["supabase"],
  table: "event_coaches" | "event_students" | "event_areas" | "event_organisations",
  fkCol: "person_id" | "area_id" | "organisation_id",
  eventId: string,
  nextIds: string[]
) {
  const { data: cur } = await supabase
    .from(table).select(fkCol).eq("event_id", eventId);
  const curIds = new Set((cur ?? []).map((r) => (r as Record<string, string>)[fkCol]));
  const nextSet = new Set(nextIds);
  const removed = [...curIds].filter((id) => !nextSet.has(id));
  const added = nextIds.filter((id) => !curIds.has(id));
  if (removed.length)
    await supabase.from(table).delete().eq("event_id", eventId).in(fkCol, removed);
  if (added.length)
    await supabase.from(table).insert(added.map((id) => ({ event_id: eventId, [fkCol]: id })));
}

export async function updateEvent(eventId: string, input: UpdateEventInput) {
  const { supabase, user } = await requireRole("staff");

  const patch: Record<string, unknown> = {};
  if (input.status) patch.status = input.status;
  if (input.courtId !== undefined) patch.court_id = input.courtId;
  if (input.capacity !== undefined) {
    const c = Math.max(0, Math.floor(input.capacity));
    if (c < 0) return { error: "Bad capacity." };
    patch.capacity = c;
  }
  if (input.cancellationNotes !== undefined)
    patch.cancellation_notes = input.cancellationNotes;
  if (input.status === "cancelled") {
    const { data: me } = await supabase
      .from("people").select("first_name, last_name")
      .eq("auth_user_id", user.id)
      .maybeSingle();
    patch.cancelled_by = me
      ? [me.first_name, me.last_name].filter(Boolean).join(" ")
      : "staff";
  }

  if (input.date && input.startTime && input.endTime) {
    const start = new Date(`${input.date}T${input.startTime}:00+07:00`);
    const end = new Date(`${input.date}T${input.endTime}:00+07:00`);
    if (!Number.isFinite(start.getTime())) return { error: "Bad start time." };
    if (!Number.isFinite(end.getTime()) || end <= start)
      return { error: "End time must be after start time." };
    patch.scheduled_start = start.toISOString();
    patch.scheduled_end = end.toISOString();
    patch.time_slot = timeSlotFor(patch.scheduled_start as string);
  }

  if (input.coachIds) {
    if (input.coachIds.length > 2) return { error: "At most two coaches per event." };
    await syncJunction(supabase, "event_coaches", "person_id", eventId, input.coachIds);
  }
  if (input.studentIds)
    await syncJunction(supabase, "event_students", "person_id", eventId, input.studentIds);
  if (input.areaIds)
    await syncJunction(supabase, "event_areas", "area_id", eventId, input.areaIds);
  if (input.orgIds)
    await syncJunction(supabase, "event_organisations", "organisation_id", eventId, input.orgIds);

  if (Object.keys(patch).length > 0) {
    const { error } = await supabase.from("events").update(patch).eq("id", eventId);
    if (error) return { error: error.message };
  } else if (!input.coachIds && !input.studentIds && !input.areaIds && !input.orgIds) {
    return { error: "Nothing to update." };
  }

  revalidatePath("/admin-panel/events");
  revalidatePath(`/admin-panel/events/${eventId}`);
  return { ok: true };
}

export async function deleteEvent(eventId: string) {
  const { supabase } = await requireRole("staff");

  const { count } = await supabase
    .from("events").select("id", { count: "exact", head: true })
    .eq("parent_event_id", eventId);
  if ((count ?? 0) > 0)
    return { error: `This event has ${count} sub-event${count === 1 ? "" : "s"} — delete or unlink them first.` };

  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) return { error: error.message };

  revalidatePath("/admin-panel/events");
  return { ok: true };
}
