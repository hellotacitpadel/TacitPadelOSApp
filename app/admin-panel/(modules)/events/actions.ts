"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dashboard";
import { buildEventTitle, formatScheduledDate, productMeta, timeSlotFor } from "@/lib/finance";
import { cascadeSales } from "@/app/admin-panel/(modules)/sales/actions";
import type { AuditFeed } from "@/components/dashboard/lazy-audit-log";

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
  orgIds?: string[];
  academyMonth?: string;
  /** Make-up sessions: which academy the session makes up for */
  makeupAcademy?: "pa" | "ca";
  /** Slot for slot-timed sessions (PA group sessions + PA make-ups), e.g. `AM1` */
  groupSlot?: string;
}

export async function createEvent(input: CreateEventInput) {
  const { supabase, user } = await requireRole("staff");

  const meta = productMeta(input.product);
  if (!meta) return { error: "Pick a product." };
  if (!input.date || !input.startTime) return { error: "Date and start time are required." };
  if (!input.endTime) return { error: "End time is required." };
  if (!input.clubId) return { error: "Pick a venue." };
  const coachMin = meta.coachMin ?? (meta.needsCoach ? 1 : 0);
  const coachMax = meta.coachMax ?? 2;
  if (input.coachIds.length < coachMin)
    return { error: `${meta.label} needs ${coachMin === 1 ? "at least one coach" : `${coachMin} coaches`}.` };
  if (input.coachIds.length > coachMax)
    return { error: `${meta.label} allows at most ${coachMax === 1 ? "one coach" : `${coachMax} coaches`}.` };
  if (input.studentIds.length === 0) return { error: "Add at least one student." };
  // PA make-ups serve a missed cohort — capped at the cohort size (4)
  const studentMax =
    input.product === "makeup_session" && input.makeupAcademy === "pa" ? 4 : meta.capacityMax;
  if (input.studentIds.length > studentMax)
    return { error: `${meta.label} allows at most ${studentMax} students.` };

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
    academyMonth: input.academyMonth,
    groupSlot: input.groupSlot,
    makeupAcademy: input.makeupAcademy === "ca" ? "CA" : "PA",
  });

  const { data: event, error } = await supabase
    .from("events")
    .insert({
      title,
      status: "inbox",
      scheduled_start: startIso,
      scheduled_end: end.toISOString(),
      // `makeup_session` isn't in the event_type enum — migrated MU rows used `promo`
      event_type: input.product === "makeup_session" ? "promo" : input.product,
      product_code: meta.code,
      facility: input.courtId ? "on_court" : input.facility ?? "tbc",
      capacity,
      court_id: input.courtId ?? null,
      court_name: input.courtName ?? null,
      icon_name: meta.iconName ?? null,
      icon_color: meta.iconColor ?? null,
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
    ...(input.orgIds ?? []).map((oid) =>
      supabase.from("event_organisations").insert({ event_id: eventId, organisation_id: oid })
    ),
  ];
  const results = await Promise.all(junctionWrites);
  const failed = results.find((r) => r.error);
  if (failed?.error)
    return { error: `Event created but a link failed: ${failed.error.message}`, id: eventId };

  // Make-ups belong to the academy area they make up for (Players/Coaches Academy)
  if (input.product === "makeup_session") {
    const areaName = input.makeupAcademy === "ca" ? "Coaches Academy" : "Players Academy";
    const { data: area } = await supabase
      .from("areas").select("id").eq("name", areaName).maybeSingle();
    if (area)
      await supabase.from("event_areas").insert({ event_id: eventId, area_id: area.id });
  }

  revalidatePath("/admin-panel/events");
  return { ok: true, id: eventId };
}

/** Default cohort coaches — the Head Coaches (Nick Brown, Jose de la Riva). */
export async function defaultAcademyCoaches() {
  const { supabase } = await requireRole("staff");
  const { data, error } = await supabase
    .from("people")
    .select("id, first_name, last_name, coach_level")
    .eq("coach_level", "head_coach")
    .or("first_name.ilike.nick%,first_name.ilike.jose%")
    .order("first_name")
    .limit(2);
  if (error) return { error: error.message };
  return { ok: true, people: (data ?? []) as EventPersonHit[] };
}

export interface CreateAcademyInput {
  product: "player_academy" | "coaches_academy";
  academyMonth: string; // YYYY-MM
  groupSlot?: string;   // AM1–AM4 / PM1–PM4 (Player Academy)
  clubId: string;
  courtId?: string | null;
  courtName?: string | null;
  date: string;      // first weekly group session — YYYY-MM-DD (venue local)
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  coachIds: string[];
  studentIds: string[];
  /** Per-session specs (PA) — defaults: weekly from first session, all coaches, full cohort */
  groupSessions?: {
    date: string;
    startTime: string;
    endTime: string;
    coachIds?: string[];
    studentIds?: string[];
    courtId?: string | null;
  }[];
  /** Per-student individual sessions (PA) — null schedule stays unscheduled */
  individuals?: {
    personId: string;
    schedule?: { date: string; startTime: string; endTime: string } | null;
    /** Individual sessions may run at a different academy venue (ELP-F or WEP) */
    clubId?: string | null;
    coachIds?: string[];
    courtId?: string | null;
  }[];
}

/**
 * Creates an academy parent event for a cohort month. For Player Academy it
 * also spawns the four weekly group sessions (GS1–GS4) and one unscheduled
 * individual session per student, mirroring the Notion convention.
 */
export async function createAcademyEvent(input: CreateAcademyInput) {
  const { supabase, user } = await requireRole("staff");

  const meta = productMeta(input.product);
  if (!meta) return { error: "Pick a product." };
  if (!input.academyMonth) return { error: "Pick an academy month." };
  if (input.product === "player_academy" && !input.groupSlot)
    return { error: "Pick a group slot." };
  if (!input.date || !input.startTime) return { error: "Date and start time are required." };
  if (!input.endTime) return { error: "End time is required." };
  if (!input.clubId) return { error: "Pick a venue." };
  const coachMin = meta.coachMin ?? (meta.needsCoach ? 1 : 0);
  const coachMax = meta.coachMax ?? 2;
  if (input.coachIds.length < coachMin)
    return { error: `${meta.label} needs ${coachMin === 1 ? "at least one coach" : `${coachMin} coaches`}.` };
  if (input.coachIds.length > coachMax)
    return { error: `${meta.label} allows at most ${coachMax === 1 ? "one coach" : `${coachMax} coaches`}.` };
  if (input.studentIds.length === 0) return { error: "Add at least one student." };
  if (input.studentIds.length > meta.capacityMax)
    return { error: `${meta.label} cohort allows at most ${meta.capacityMax} students.` };

  const start = new Date(`${input.date}T${input.startTime}:00+07:00`);
  const end = new Date(`${input.date}T${input.endTime}:00+07:00`);
  if (!Number.isFinite(start.getTime())) return { error: "Bad start time." };
  if (!Number.isFinite(end.getTime()) || end <= start)
    return { error: "End time must be after start time." };

  const { data: club } = await supabase
    .from("clubs").select("id, acronym, name").eq("id", input.clubId).maybeSingle();
  if (!club) return { error: "Venue not found." };
  const { data: clubCourts } = await supabase
    .from("courts").select("id, name").eq("club_id", input.clubId);
  const courtNameOf = (cid?: string | null) =>
    cid ? clubCourts?.find((c) => c.id === cid)?.name ?? null : null;

  const base = {
    status: "inbox",
    event_type: input.product,
    product_code: meta.code,
    facility: input.courtId ? "on_court" : "tbc",
    court_id: input.courtId ?? null,
    court_name: input.courtName ?? null,
    icon_name: meta.iconName ?? null,
    icon_color: meta.iconColor ?? null,
    financial_route: "payment_v1",
    created_by: user.id,
    updated_by: user.id,
  };

  const parentTitle = buildEventTitle({
    productKey: input.product,
    venueAcronym: club.acronym,
    capacity: input.studentIds.length,
    scheduledStart: start.toISOString(),
    academyMonth: input.academyMonth,
    groupSlot: input.groupSlot,
  });

  const { data: parent, error } = await supabase
    .from("events")
    .insert({
      ...base,
      title: parentTitle,
      scheduled_start: start.toISOString(),
      scheduled_end: end.toISOString(),
      capacity: meta.capacityMax,
      time_slot: timeSlotFor(start.toISOString()),
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  const parentId = parent.id as string;

  const writes: PromiseLike<{ error: { message: string } | null }>[] = [
    supabase.from("event_clubs").insert({ event_id: parentId, club_id: input.clubId }),
    ...input.coachIds.map((pid) =>
      supabase.from("event_coaches").insert({ event_id: parentId, person_id: pid })),
    ...input.studentIds.map((pid) =>
      supabase.from("event_students").insert({ event_id: parentId, person_id: pid })),
  ];

  if (input.product === "player_academy") {
    // 4 weekly group sessions (GS1–GS4), 90 min — per-session overrides allowed
    for (let i = 0; i < 4; i++) {
      const spec = input.groupSessions?.[i];
      const gsStart = spec
        ? new Date(`${spec.date}T${spec.startTime}:00+07:00`)
        : new Date(start.getTime() + i * 7 * 86400000);
      const gsEnd = spec
        ? new Date(`${spec.date}T${spec.endTime}:00+07:00`)
        : new Date(end.getTime() + i * 7 * 86400000);
      if (!Number.isFinite(gsStart.getTime()) || !Number.isFinite(gsEnd.getTime()) || gsEnd <= gsStart)
        return { error: `Bad schedule for GS${i + 1}.`, id: parentId };
      if (spec?.coachIds && spec.coachIds.length > 1)
        return { error: `GS${i + 1} allows at most one coach.`, id: parentId };
      const gsCoachIds = spec?.coachIds ?? input.coachIds;
      const gsStudentIds = spec?.studentIds ?? input.studentIds;
      const gsCourtId = spec?.courtId ?? null;
      const gsDate = formatScheduledDate(gsStart.toISOString()).replace(/ \d{2}:\d{2}$/, "");
      const title = `PA · ${club.acronym} · ${gsDate} · ${input.groupSlot} · GS${i + 1}`;
      writes.push(
        (async () => {
          const { data: gs, error: e } = await supabase
            .from("events")
            .insert({
              ...base,
              title,
              parent_event_id: parentId,
              icon_name: "baseball",
              scheduled_start: gsStart.toISOString(),
              scheduled_end: gsEnd.toISOString(),
              capacity: 4,
              court_id: gsCourtId,
              court_name: courtNameOf(gsCourtId),
              facility: gsCourtId ? "on_court" : "tbc",
              time_slot: timeSlotFor(gsStart.toISOString()),
            })
            .select("id")
            .single();
          if (e) return { error: e };
          await supabase.from("event_clubs").insert({ event_id: gs.id, club_id: input.clubId });
          if (gsCoachIds.length)
            await supabase.from("event_coaches").insert(
              gsCoachIds.map((pid) => ({ event_id: gs.id, person_id: pid })),
            );
          await supabase.from("event_students").insert(
            gsStudentIds.map((pid) => ({ event_id: gs.id, person_id: pid })),
          );
          return { error: null };
        })(),
      );
    }

    // One individual (enrollment) session per student — unscheduled unless set
    const { data: students } = await supabase
      .from("people").select("id, first_name, last_name").in("id", input.studentIds);
    // Individual sessions may run at a different venue — resolve their acronyms
    const otherClubIds = [...new Set(
      (input.individuals ?? [])
        .map((x) => x.clubId)
        .filter((v): v is string => !!v && v !== input.clubId),
    )];
    const { data: otherClubs } = otherClubIds.length
      ? await supabase.from("clubs").select("id, acronym").in("id", otherClubIds)
      : { data: [] as { id: string; acronym: string }[] };
    const indAcrOf = (cid?: string | null) =>
      !cid || cid === input.clubId
        ? club.acronym
        : otherClubs?.find((c) => c.id === cid)?.acronym ?? club.acronym;
    // Individual courts may belong to a different venue than the parent
    const indCourtIds = [...new Set(
      (input.individuals ?? []).map((x) => x.courtId).filter((v): v is string => !!v),
    )];
    const { data: indCourts } = indCourtIds.length
      ? await supabase.from("courts").select("id, name").in("id", indCourtIds)
      : { data: [] as { id: string; name: string }[] };
    const indCourtNameOf = (cid?: string | null) =>
      cid ? indCourts?.find((c) => c.id === cid)?.name ?? null : null;
    for (const s of students ?? []) {
      const name = [s.first_name, s.last_name].filter(Boolean).join(" ").trim();
      const spec = input.individuals?.find((x) => x.personId === s.id);
      const sched = spec?.schedule;
      const indClubId = spec?.clubId ?? input.clubId;
      const indCourtId = spec?.courtId ?? null;
      let indStart: string | null = null;
      let indEnd: string | null = null;
      if (sched?.date && sched.startTime && sched.endTime) {
        const is = new Date(`${sched.date}T${sched.startTime}:00+07:00`);
        const ie = new Date(`${sched.date}T${sched.endTime}:00+07:00`);
        if (!Number.isFinite(is.getTime()) || !Number.isFinite(ie.getTime()) || ie <= is)
          return { error: `Bad schedule for ${name}'s individual session.`, id: parentId };
        indStart = is.toISOString();
        indEnd = ie.toISOString();
      }
      writes.push(
        (async () => {
          const { data: ind, error: e } = await supabase
            .from("events")
            .insert({
              ...base,
              title: `PA · ${indAcrOf(indClubId)} · ${name}`,
              parent_event_id: parentId,
              icon_name: "graduate",
              scheduled_start: indStart,
              scheduled_end: indEnd,
              capacity: 1,
              court_id: indCourtId,
              court_name: indCourtNameOf(indCourtId),
              facility: indCourtId ? "on_court" : "tbc",
              time_slot: indStart ? timeSlotFor(indStart) : null,
            })
            .select("id")
            .single();
          if (e) return { error: e };
          await supabase.from("event_clubs").insert({ event_id: ind.id, club_id: indClubId });
          if (spec?.coachIds?.length)
            await supabase.from("event_coaches").insert(
              spec.coachIds.map((pid) => ({ event_id: ind.id, person_id: pid })),
            );
          await supabase.from("event_students").insert({ event_id: ind.id, person_id: s.id });
          return { error: null };
        })(),
      );
    }
  }

  const results = await Promise.all(writes);
  const failed = results.find((r) => r.error);
  if (failed?.error)
    return { error: `Parent created but a linked event failed: ${failed.error.message}`, id: parentId };

  revalidatePath("/admin-panel/events");
  return { ok: true, id: parentId };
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

const EVENT_JUNCTION_TABLES = [
  "event_students",
  "event_coaches",
  "event_clubs",
  "event_organisations",
  "event_areas",
  "event_people",
  "event_responsible",
  "event_informed",
  "event_payment_verified_by",
  "event_audit",
  "task_events",
] as const;

/** What an event delete will cascade into — shown on the confirm sheet first. */
export async function getEventDeleteImpact(eventId: string) {
  const { supabase } = await requireRole("staff");

  const { data: children } = await supabase
    .from("events")
    .select("id, title, status")
    .eq("parent_event_id", eventId);
  const allIds = [eventId, ...((children ?? []).map((c) => c.id as string))];

  const { data: saleLinks } = await supabase
    .from("sales_events")
    .select("sale_id")
    .in("event_id", allIds);
  const saleIds = [
    ...new Set(((saleLinks ?? []) as { sale_id: string }[]).map((l) => l.sale_id)),
  ];

  const [{ data: sales }, { data: ledgerLinks }, { data: invoiceLinks }] =
    await Promise.all([
      saleIds.length
        ? supabase
            .from("sales")
            .select("id, title, status, final_charged_price_idr")
            .in("id", saleIds)
        : Promise.resolve({ data: [] }),
      saleIds.length
        ? supabase
            .from("ledger_sales")
            .select("ledger(id, item, signed_amount_idr)")
            .in("sale_id", saleIds)
        : Promise.resolve({ data: [] }),
      saleIds.length
        ? supabase
            .from("invoice_sales")
            .select("invoices(id, title)")
            .in("sale_id", saleIds)
        : Promise.resolve({ data: [] }),
    ]);

  const rel = <T,>(rows: Record<string, unknown>[] | null, key: string): T[] =>
    (rows ?? []).flatMap((r) => {
      const v = r[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });

  return {
    ok: true,
    impact: {
      subEvents: (children ?? []) as { id: string; title: string; status: string | null }[],
      sales: (sales ?? []) as {
        id: string;
        title: string;
        status: string | null;
        final_charged_price_idr: number | null;
      }[],
      ledger: rel<{ id: string; item: string; signed_amount_idr: number | null }>(
        ledgerLinks as Record<string, unknown>[] | null,
        "ledger"
      ),
      invoices: rel<{ id: string; title: string }>(
        invoiceLinks as Record<string, unknown>[] | null,
        "invoices"
      ),
    },
  };
}

/** Hard delete — event + sub-events + their sales (full cascade to ledger/invoices) + junctions. */
export async function deleteEvent(eventId: string) {
  const { supabase } = await requireRole("staff");

  const { data: children } = await supabase
    .from("events")
    .select("id")
    .eq("parent_event_id", eventId);
  const allIds = [eventId, ...((children ?? []).map((c) => c.id as string))];

  // Sales linked to the event or any sub-event → full sale cascade
  const { data: saleLinks } = await supabase
    .from("sales_events")
    .select("sale_id")
    .in("event_id", allIds);
  const saleIds = [
    ...new Set(((saleLinks ?? []) as { sale_id: string }[]).map((l) => l.sale_id)),
  ];
  const cascade = await cascadeSales(supabase, saleIds);
  if (cascade.error) return { error: cascade.error };

  // Event-side junctions + any leftover sales_events rows
  await Promise.all([
    ...EVENT_JUNCTION_TABLES.map((t) =>
      supabase.from(t).delete().in("event_id", allIds)
    ),
    supabase.from("sales_events").delete().in("event_id", allIds),
  ]);

  const { error } = await supabase.from("events").delete().in("id", allIds);
  if (error) return { error: error.message };

  revalidatePath("/admin-panel/events");
  revalidatePath("/admin-panel/sales");
  return { ok: true };
}

export async function getEventAudit(): Promise<AuditFeed> {
  const { supabase } = await requireRole("staff");
  const { data: auditAll } = await supabase
    .from("event_audit")
    .select("id, event_id, actor, action, changes, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = auditAll ?? [];
  const eventIds = [...new Set(rows.map((a) => a.event_id))];
  const actorIds = [...new Set(rows.map((a) => a.actor).filter(Boolean))] as string[];
  const [{ data: evs }, { data: actorPeople }] = await Promise.all([
    eventIds.length
      ? supabase.from("events").select("id, title").in("id", eventIds)
      : Promise.resolve({ data: [] as { id: string; title: string | null }[] }),
    actorIds.length
      ? supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
      : Promise.resolve({ data: [] as { auth_user_id: string | null; first_name: string | null; last_name: string | null }[] }),
  ]);
  const titleById = new Map((evs ?? []).map((e) => [e.id, e.title]));
  const actors: Record<string, string> = {};
  for (const p of actorPeople ?? []) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (p.auth_user_id && n) actors[p.auth_user_id] = n;
  }
  return {
    items: rows.map((a) => ({
      ...a,
      changes: a.changes as Record<string, unknown> | null,
      link: titleById.has(a.event_id)
        ? { href: `/admin-panel/events/${a.event_id}`, title: titleById.get(a.event_id)! }
        : null,
    })),
    actors,
  };
}
