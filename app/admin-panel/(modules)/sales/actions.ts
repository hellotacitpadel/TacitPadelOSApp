"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dashboard";
import { formatScheduledDate } from "@/lib/finance";
import type { AuditFeed } from "@/components/dashboard/lazy-audit-log";

export interface SaleEventHit {
  id: string;
  title: string;
  status: string | null;
  scheduled_start: string | null;
  icon_name: string | null;
  icon_color: string | null;
  /** sales already linked — the picker flags duplicates before picking */
  saleCount: number;
}

/** Typeahead for the sale form's event picker — title/substring match. */
export async function searchSaleEvents(q: string) {
  const { supabase } = await requireRole("staff");
  const safe = q.replace(/[(),'"\\%_]/g, "").trim();
  let query = supabase
    .from("events")
    .select("id, title, status, scheduled_start, icon_name, icon_color")
    .order("scheduled_start", { ascending: false, nullsFirst: false })
    .limit(12);
  if (safe.length >= 2) query = query.ilike("title", `%${safe}%`);
  const { data, error } = await query;
  if (error) return { error: error.message };
  const events = (data ?? []) as Omit<SaleEventHit, "saleCount">[];

  // Existing-sale counts so the picker can flag events that already have sales
  const ids = events.map((e) => e.id);
  const { data: links } = ids.length
    ? await supabase.from("sales_events").select("event_id").in("event_id", ids)
    : { data: [] };
  const counts = new Map<string, number>();
  for (const l of links ?? [])
    counts.set(l.event_id as string, (counts.get(l.event_id as string) ?? 0) + 1);

  return {
    ok: true,
    events: events.map((e) => ({ ...e, saleCount: counts.get(e.id) ?? 0 })),
  };
}

export interface SaleEventPerson {
  id: string;
  first_name: string | null;
  last_name: string | null;
  coach_level: string | null;
}

export interface EventSaleContext {
  event: {
    id: string;
    title: string;
    event_type: string | null;
    product_code: string | null;
    scheduled_start: string | null;
    icon_name: string | null;
    icon_color: string | null;
  };
  clubAcronym: string | null;
  coachIds: string[];
  orgIds: string[];
  areaIds: string[];
  students: SaleEventPerson[];
  /** published_price_per_student_idr — used to prefill the amount */
  pricePerStudent: number | null;
  /** Sales already linked to this event — duplicate guard */
  existingSales: { id: string; title: string; status: string | null; studentIds: string[] }[];
}

/** Prefill context for the sale form once an event is picked. */
export async function getEventSaleContext(eventId: string) {
  const { supabase } = await requireRole("staff");
  const [
    { data: event },
    { data: clubLinks },
    { data: coachLinks },
    { data: studentLinks },
    { data: orgLinks },
    { data: areaLinks },
    { data: saleLinks },
  ] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title, event_type, product_code, scheduled_start, icon_name, icon_color, published_price_per_student_idr"
      )
      .eq("id", eventId)
      .maybeSingle(),
    supabase.from("event_clubs").select("clubs(acronym)").eq("event_id", eventId),
    supabase.from("event_coaches").select("person_id").eq("event_id", eventId),
    supabase
      .from("event_students")
      .select("people(id, first_name, last_name)")
      .eq("event_id", eventId),
    supabase.from("event_organisations").select("organisation_id").eq("event_id", eventId),
    supabase.from("event_areas").select("area_id").eq("event_id", eventId),
    supabase
      .from("sales_events")
      .select("sales(id, title, status)")
      .eq("event_id", eventId),
  ]);
  if (!event) return { error: "Event not found." };

  // Existing linked sales + which students each covers (duplicate guard)
  const existing = (saleLinks ?? []).flatMap((l) => {
    const s = l.sales as
      | { id: string; title: string; status: string | null }[]
      | { id: string; title: string; status: string | null }
      | null;
    return Array.isArray(s) ? s : s ? [s] : [];
  });
  const saleIds = existing.map((s) => s.id);
  const { data: covered } = saleIds.length
    ? await supabase
        .from("sales_students")
        .select("sale_id, person_id")
        .in("sale_id", saleIds)
    : { data: [] };
  const existingSales = existing.map((s) => ({
    ...s,
    studentIds: (covered ?? [])
      .filter((c) => c.sale_id === s.id)
      .map((c) => c.person_id as string),
  }));

  const clubRow = clubLinks?.[0]?.clubs as
    | { acronym: string }[]
    | { acronym: string }
    | null
    | undefined;
  const ctx: EventSaleContext = {
    event: {
      id: event.id,
      title: event.title,
      event_type: event.event_type,
      product_code: event.product_code,
      scheduled_start: event.scheduled_start,
      icon_name: event.icon_name,
      icon_color: event.icon_color,
    },
    clubAcronym: Array.isArray(clubRow) ? clubRow[0]?.acronym ?? null : clubRow?.acronym ?? null,
    coachIds: (coachLinks ?? []).map((l) => l.person_id as string),
    orgIds: (orgLinks ?? []).map((l) => l.organisation_id as string),
    areaIds: (areaLinks ?? []).map((l) => l.area_id as string),
    students: (studentLinks ?? []).flatMap((l) => {
      const p = l.people as
        | { id: string; first_name: string | null; last_name: string | null }[]
        | { id: string; first_name: string | null; last_name: string | null }
        | null;
      const arr = Array.isArray(p) ? p : p ? [p] : [];
      return arr.map((x) => ({ ...x, coach_level: null }));
    }),
    pricePerStudent: event.published_price_per_student_idr,
    existingSales,
  };
  return { ok: true, ctx };
}

export interface CreateSaleInput {
  eventId: string;
  /** Paid attendees — must be drawn from the event's students */
  studentIds: string[];
  /** Final charged price in thousands (236.25 = Rp 236.250) */
  amountIdr: number;
  paymentChannel: string;
  paidTo: string;
  /** YYYY-MM-DD the payment was received — falls back to the event date */
  paymentDate?: string;
  discountReasons?: string[];
  /** Payment confirmed → confirmed sale + ledger row; otherwise draft */
  verified: boolean;
  verifiedAt?: string; // ISO
  verifierId?: string;
  verificationNote?: string;
}

type SB = any;

/** Balance Sheet row for a verified revenue sale — idempotent per sale. */
async function insertSaleLedger(
  supabase: SB,
  userId: string,
  a: {
    saleId: string;
    saleRef: string;
    title: string;
    amountIdr: number;
    tns: number;
    txDate: string;
    note?: string;
    studentIds: string[];
    verifierId?: string;
    orgIds: string[];
    areaIds: string[];
  }
) {
  const { data: existing } = await supabase
    .from("ledger_sales")
    .select("ledger_id")
    .eq("sale_id", a.saleId)
    .limit(1);
  if (existing?.length) return;

  const { data: ledger, error } = await supabase
    .from("ledger")
    .insert({
      item: `TP-${a.saleRef.replace(/^TP-/, "").padStart(6, "0")} · ${a.title}`,
      sale_ref: a.saleRef,
      record_type: "transaction",
      direction: "incoming",
      payment_status: "paid",
      price_idr: a.amountIdr,
      signed_amount_idr: a.tns,
      revenue_idr: a.tns,
      cost_idr: 0,
      tacit_net_sales_idr: a.tns,
      outstanding_owed_idr: 0,
      owed_date: a.txDate,
      transaction_date: a.txDate,
      sale_status_context: "Confirmed",
      note: a.note?.trim() || "Verified sale",
      icon_name: "upward",
      icon_color: "green",
      created_by: userId,
      updated_by: userId,
    })
    .select("id")
    .single();
  if (error || !ledger) return;

  await Promise.all([
    supabase.from("ledger_sales").insert({ ledger_id: ledger.id, sale_id: a.saleId }),
    ...a.studentIds.map((pid) =>
      supabase.from("ledger_people").insert({ ledger_id: ledger.id, person_id: pid })
    ),
    ...(a.verifierId
      ? [supabase.from("ledger_people").insert({ ledger_id: ledger.id, person_id: a.verifierId })]
      : []),
    ...a.orgIds.map((oid) =>
      supabase.from("ledger_organisations").insert({ ledger_id: ledger.id, organisation_id: oid })
    ),
    ...a.areaIds.map((aid) =>
      supabase.from("ledger_areas").insert({ ledger_id: ledger.id, area_id: aid })
    ),
  ]);
}

/** Remove a sale's ledger rows + their links (un-verify or delete). */
async function removeSaleLedger(supabase: SB, saleId: string) {
  const { data: links } = await supabase
    .from("ledger_sales")
    .select("ledger_id")
    .eq("sale_id", saleId);
  const ids = ((links ?? []) as { ledger_id: string }[]).map((l) => l.ledger_id);
  if (!ids.length) return;
  await Promise.all([
    supabase.from("ledger_sales").delete().in("ledger_id", ids),
    supabase.from("ledger_people").delete().in("ledger_id", ids),
    supabase.from("ledger_organisations").delete().in("ledger_id", ids),
    supabase.from("ledger_areas").delete().in("ledger_id", ids),
  ]);
  await supabase.from("ledger").delete().in("id", ids);
}
export async function createSale(input: CreateSaleInput) {
  const { supabase, user } = await requireRole("staff");
  if (!input.eventId) return { error: "Pick an event." };
  if (!input.studentIds.length) return { error: "Pick at least one student." };
  if (!(input.amountIdr > 0)) return { error: "Enter the amount charged." };
  if (!input.paymentChannel) return { error: "Pick a payment channel." };
  if (!input.paidTo) return { error: "Pick who was paid." };
  if (input.verified && !input.verifierId)
    return { error: "Pick who verified the payment." };

  const [{ data: event }, { data: coachLinks }, { data: studentLinks }, { data: orgLinks }, { data: areaLinks }, { data: clubLinks }] =
    await Promise.all([
      supabase
        .from("events")
        .select("id, title, event_type, product_code, scheduled_start")
        .eq("id", input.eventId)
        .maybeSingle(),
      supabase.from("event_coaches").select("person_id").eq("event_id", input.eventId),
      supabase.from("event_students").select("person_id").eq("event_id", input.eventId),
      supabase.from("event_organisations").select("organisation_id").eq("event_id", input.eventId),
      supabase.from("event_areas").select("area_id").eq("event_id", input.eventId),
      supabase.from("event_clubs").select("clubs(acronym)").eq("event_id", input.eventId),
    ]);
  if (!event) return { error: "Event not found." };

  const eventStudentIds = new Set((studentLinks ?? []).map((l) => l.person_id as string));
  if (input.studentIds.some((id) => !eventStudentIds.has(id)))
    return { error: "Only the event's students can be charged on its sale." };

  // Convention title: CODE · customer · venue · DDMonYY HH:MM (customer = first student)
  const clubRow = clubLinks?.[0]?.clubs as
    | { acronym: string }[]
    | { acronym: string }
    | null
    | undefined;
  const acr = Array.isArray(clubRow) ? clubRow[0]?.acronym : clubRow?.acronym;
  const { data: firstStudent } = await supabase
    .from("people")
    .select("first_name, last_name")
    .eq("id", input.studentIds[0])
    .maybeSingle();
  const customer = [firstStudent?.first_name, firstStudent?.last_name]
    .filter(Boolean)
    .join(" ");
  const dt = event.scheduled_start ? formatScheduledDate(event.scheduled_start) : "";
  const title =
    event.product_code && acr && dt
      ? `${event.product_code.toUpperCase()} · ${customer || "(unknown)"} · ${acr} · ${dt}`
      : event.title;

  // Next TP number
  const { data: refs } = await supabase.from("sales").select("sale_ref");
  const maxRef = (refs ?? []).reduce(
    (m, r) => Math.max(m, parseInt(String(r.sale_ref).replace(/\D/g, ""), 10) || 0),
    0
  );
  const saleRef = `TP-${maxRef + 1}`;

  // Revenue split follows the paid-to route — club-collected revenue splits 80/20
  const tacitPct = input.paidTo === "club" ? 0.8 : 1;
  const clubPct = input.paidTo === "club" ? 0.2 : 0;
  const tns = Math.round(input.amountIdr * tacitPct * 100) / 100;
  const cns = Math.round(input.amountIdr * clubPct * 100) / 100;
  const now = new Date().toISOString();
  const revenueDate = input.paymentDate
    ? new Date(`${input.paymentDate}T00:00:00+07:00`).toISOString()
    : event.scheduled_start;

  const { data: sale, error } = await supabase
    .from("sales")
    .insert({
      title,
      sale_ref: saleRef,
      status: input.verified ? "confirmed" : "draft",
      sale_type: event.event_type,
      sale_role: "revenue",
      revenue_date: revenueDate,
      payment_channel: input.paymentChannel,
      paid_to: input.paidTo,
      payment_date: input.paymentDate
        ? new Date(`${input.paymentDate}T00:00:00+07:00`).toISOString()
        : null,
      payment_verified_at: input.verified ? input.verifiedAt ?? now : null,
      payment_verification_note: input.verificationNote?.trim() || null,
      discount_reasons: input.discountReasons?.length ? input.discountReasons : null,
      tacit_pct: tacitPct,
      club_pct: clubPct,
      final_charged_price_idr: input.amountIdr,
      total_income_idr: input.amountIdr,
      tacit_net_sales_idr: tns,
      club_net_sales_idr: cns,
      paid_students: input.studentIds.length,
      price_per_student_idr:
        Math.round((input.amountIdr / input.studentIds.length) * 100) / 100,
      financial_route: "payment_v1",
      icon_name: "barcode",
      icon_color: "brown",
      created_by: user.id,
      updated_by: user.id,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  const saleId = sale.id as string;

  const junctionWrites: PromiseLike<{ error: { message: string } | null }>[] = [
    supabase.from("sales_events").insert({ sale_id: saleId, event_id: input.eventId }),
    ...input.studentIds.map((pid) =>
      supabase.from("sales_students").insert({ sale_id: saleId, person_id: pid })
    ),
    ...(coachLinks ?? []).map((l) =>
      supabase.from("sales_coaches").insert({ sale_id: saleId, person_id: l.person_id })
    ),
    ...(orgLinks ?? []).map((l) =>
      supabase
        .from("sales_organisations")
        .insert({ sale_id: saleId, organisation_id: l.organisation_id })
    ),
    ...(areaLinks ?? []).map((l) =>
      supabase.from("sales_areas").insert({ sale_id: saleId, area_id: l.area_id })
    ),
  ];
  if (input.verified && input.verifierId)
    junctionWrites.push(
      supabase
        .from("sales_payment_verified_by")
        .insert({ sale_id: saleId, person_id: input.verifierId })
    );
  const results = await Promise.all(junctionWrites);
  const failed = results.find((r) => r.error);
  if (failed?.error)
    return { error: `Sale created but a link failed: ${failed.error.message}`, id: saleId };

  // ensureLedger — one incoming transaction row per verified sale (idempotent)
  if (input.verified) {
    await insertSaleLedger(supabase, user.id, {
      saleId,
      saleRef,
      title,
      amountIdr: input.amountIdr,
      tns,
      txDate: input.paymentDate
        ? new Date(`${input.paymentDate}T00:00:00+07:00`).toISOString()
        : now,
      note: input.verificationNote,
      studentIds: input.studentIds,
      verifierId: input.verifierId,
      orgIds: (orgLinks ?? []).map((l) => l.organisation_id as string),
      areaIds: (areaLinks ?? []).map((l) => l.area_id as string),
    });
  }

  revalidatePath("/admin-panel/sales");
  revalidatePath(`/admin-panel/events/${input.eventId}`);
  return { ok: true, id: saleId };
}

export interface UpdateSaleInput extends CreateSaleInput {
  saleId: string;
}

/** Edit a sale: recompute the P&L waterfall, rewrite junctions, sync the ledger. */
export async function updateSale(input: UpdateSaleInput) {
  const { supabase, user } = await requireRole("staff");
  if (!input.saleId) return { error: "Missing sale." };
  if (!input.eventId) return { error: "The sale's event is missing." };
  if (!input.studentIds.length) return { error: "Pick at least one student." };
  if (!(input.amountIdr > 0)) return { error: "Enter the amount charged." };
  if (!input.paymentChannel) return { error: "Pick a payment channel." };
  if (!input.paidTo) return { error: "Pick who was paid." };
  if (input.verified && !input.verifierId)
    return { error: "Pick who verified the payment." };

  const [
    { data: existing },
    { data: event },
    { data: studentLinks },
    { data: clubLinks },
  ] = await Promise.all([
    supabase.from("sales").select("*").eq("id", input.saleId).maybeSingle(),
    supabase
      .from("events")
      .select("id, title, product_code, scheduled_start")
      .eq("id", input.eventId)
      .maybeSingle(),
    supabase.from("event_students").select("person_id").eq("event_id", input.eventId),
    supabase.from("event_clubs").select("clubs(acronym)").eq("event_id", input.eventId),
  ]);
  if (!existing) return { error: "Sale not found." };
  if (!event) return { error: "Event not found." };

  const eventStudentIds = new Set((studentLinks ?? []).map((l) => l.person_id as string));
  if (input.studentIds.some((id) => !eventStudentIds.has(id)))
    return { error: "Only the event's students can be charged on its sale." };

  // Convention title: CODE · customer · venue · DDMonYY HH:MM
  const clubRow = clubLinks?.[0]?.clubs as
    | { acronym: string }[]
    | { acronym: string }
    | null
    | undefined;
  const acr = Array.isArray(clubRow) ? clubRow[0]?.acronym : clubRow?.acronym;
  const { data: firstStudent } = await supabase
    .from("people")
    .select("first_name, last_name")
    .eq("id", input.studentIds[0])
    .maybeSingle();
  const customer = [firstStudent?.first_name, firstStudent?.last_name]
    .filter(Boolean)
    .join(" ");
  const dt = event.scheduled_start ? formatScheduledDate(event.scheduled_start) : "";
  const title =
    event.product_code && acr && dt
      ? `${event.product_code.toUpperCase()} · ${customer || "(unknown)"} · ${acr} · ${dt}`
      : event.title;

  // Waterfall — preserve stored components, recompute derived values
  const tacitPct = input.paidTo === "club" ? 0.8 : 1;
  const clubPct = input.paidTo === "club" ? 0.2 : 0;
  const rental = existing.court_rental_idr ?? 0;
  const vat = existing.vat_idr ?? 0;
  const contribution = existing.court_contribution_idr ?? 0;
  const coachesFee = existing.coaches_fee_idr ?? 0;
  const academyFees = Math.round((input.amountIdr - rental - vat) * 100) / 100;
  const sharedNet = Math.round((input.amountIdr - contribution - vat) * 100) / 100;
  const clubNet = Math.round(sharedNet * clubPct * 100) / 100;
  const tns = Math.round(sharedNet * tacitPct * 100) / 100;
  const gross = Math.round((tns - coachesFee - contribution) * 100) / 100;
  const opex = Math.round(gross * 0.3 * 100) / 100;
  const social = Math.round(gross * 0.1 * 100) / 100;
  const dividends = Math.round(gross * 0.6 * 100) / 100;
  const now = new Date().toISOString();

  const { error } = await supabase
    .from("sales")
    .update({
      title,
      status: input.verified ? "confirmed" : "draft",
      revenue_date: input.paymentDate
        ? new Date(`${input.paymentDate}T00:00:00+07:00`).toISOString()
        : event.scheduled_start,
      payment_channel: input.paymentChannel,
      paid_to: input.paidTo,
      payment_date: input.paymentDate
        ? new Date(`${input.paymentDate}T00:00:00+07:00`).toISOString()
        : null,
      payment_verified_at: input.verified
        ? existing.payment_verified_at ?? input.verifiedAt ?? now
        : null,
      payment_verification_note: input.verified
        ? input.verificationNote?.trim() || null
        : null,
      discount_reasons: input.discountReasons?.length ? input.discountReasons : null,
      tacit_pct: tacitPct,
      club_pct: clubPct,
      final_charged_price_idr: input.amountIdr,
      academy_fees_idr: academyFees,
      total_income_idr: input.amountIdr,
      shared_net_sales_idr: sharedNet,
      club_net_sales_idr: clubNet,
      tacit_net_sales_idr: tns,
      tacit_gross_profit_idr: gross,
      opex_idr: opex,
      social_impact_idr: social,
      dividends_idr: dividends,
      paid_students: input.studentIds.length,
      price_per_student_idr:
        Math.round((input.amountIdr / input.studentIds.length) * 100) / 100,
      updated_by: user.id,
      updated_at: now,
    })
    .eq("id", input.saleId);
  if (error) return { error: error.message };

  // Rewrite junctions
  await Promise.all([
    supabase.from("sales_students").delete().eq("sale_id", input.saleId),
    supabase.from("sales_payment_verified_by").delete().eq("sale_id", input.saleId),
  ]);
  await Promise.all([
    ...input.studentIds.map((pid) =>
      supabase.from("sales_students").insert({ sale_id: input.saleId, person_id: pid })
    ),
    ...(input.verified && input.verifierId
      ? [
          supabase
            .from("sales_payment_verified_by")
            .insert({ sale_id: input.saleId, person_id: input.verifierId }),
        ]
      : []),
  ]);

  // Ledger sync — verified: create or update; un-verified: remove
  const { data: orgRows } = await supabase
    .from("sales_organisations")
    .select("organisation_id")
    .eq("sale_id", input.saleId);
  const { data: areaRows } = await supabase
    .from("sales_areas")
    .select("area_id")
    .eq("sale_id", input.saleId);
  if (input.verified) {
    const { data: existingLedger } = await supabase
      .from("ledger_sales")
      .select("ledger_id")
      .eq("sale_id", input.saleId)
      .limit(1);
    if (existingLedger?.length) {
      await supabase
        .from("ledger")
        .update({
          item: `TP-${String(existing.sale_ref ?? "").replace(/^TP-/, "").padStart(6, "0")} · ${title}`,
          price_idr: input.amountIdr,
          signed_amount_idr: tns,
          revenue_idr: tns,
          tacit_net_sales_idr: tns,
          updated_by: user.id,
          updated_at: now,
        })
        .eq("id", existingLedger[0].ledger_id);
    } else {
      await insertSaleLedger(supabase, user.id, {
        saleId: input.saleId,
        saleRef: existing.sale_ref ?? "TP-0",
        title,
        amountIdr: input.amountIdr,
        tns,
        txDate: input.paymentDate
          ? new Date(`${input.paymentDate}T00:00:00+07:00`).toISOString()
          : now,
        note: input.verificationNote,
        studentIds: input.studentIds,
        verifierId: input.verifierId,
        orgIds: (orgRows ?? []).map((l) => l.organisation_id as string),
        areaIds: (areaRows ?? []).map((l) => l.area_id as string),
      });
    }
  } else {
    await removeSaleLedger(supabase, input.saleId);
  }

  revalidatePath("/admin-panel/sales");
  revalidatePath(`/admin-panel/sales/${input.saleId}`);
  revalidatePath(`/admin-panel/events/${input.eventId}`);
  return { ok: true, id: input.saleId };
}

/** What a sale delete will cascade into — shown on the confirm sheet first. */
export async function getSaleDeleteImpact(saleId: string) {
  const { supabase } = await requireRole("staff");
  const [{ data: ledgerLinks }, { data: invoiceLinks }, { data: eventLinks }] =
    await Promise.all([
      supabase
        .from("ledger_sales")
        .select("ledger(id, item, signed_amount_idr)")
        .eq("sale_id", saleId),
      supabase
        .from("invoice_sales")
        .select("invoices(id, title)")
        .eq("sale_id", saleId),
      supabase.from("sales_events").select("events(title)").eq("sale_id", saleId),
    ]);
  const rel = <T,>(rows: { [k: string]: unknown }[] | null, key: string): T[] =>
    (rows ?? []).flatMap((r) => {
      const v = r[key] as T[] | T | null;
      return Array.isArray(v) ? v : v ? [v] : [];
    });
  return {
    ok: true,
    impact: {
      ledger: rel<{ id: string; item: string; signed_amount_idr: number | null }>(
        ledgerLinks,
        "ledger"
      ),
      invoices: rel<{ id: string; title: string }>(invoiceLinks, "invoices"),
      eventTitle: rel<{ title: string }>(eventLinks, "events")[0]?.title ?? null,
    },
  };
}

/** Bulk cascade — sales + junctions + their ledger rows + invoice links. Shared by event cascades. */
export async function cascadeSales(supabase: SB, saleIds: string[]) {
  if (!saleIds.length) return { ok: true };

  // Ledger rows + links for all these sales
  const { data: links } = await supabase
    .from("ledger_sales")
    .select("ledger_id")
    .in("sale_id", saleIds);
  const ledgerIds = ((links ?? []) as { ledger_id: string }[]).map(
    (l) => l.ledger_id
  );
  if (ledgerIds.length) {
    await Promise.all([
      supabase.from("ledger_sales").delete().in("ledger_id", ledgerIds),
      supabase.from("ledger_people").delete().in("ledger_id", ledgerIds),
      supabase.from("ledger_organisations").delete().in("ledger_id", ledgerIds),
      supabase.from("ledger_areas").delete().in("ledger_id", ledgerIds),
    ]);
    await supabase.from("ledger").delete().in("id", ledgerIds);
  }

  // All junctions + referential links
  const junctionTables = [
    "sales_payment_verified_by",
    "sales_students",
    "sales_coaches",
    "sales_people",
    "sales_events",
    "sales_organisations",
    "sales_areas",
    "invoice_sales",
  ] as const;
  await Promise.all(
    junctionTables.map((t) => supabase.from(t).delete().in("sale_id", saleIds))
  );
  await supabase.from("sales").update({ group_sale_id: null }).in("group_sale_id", saleIds);
  await supabase.from("sales").update({ item_sale_id: null }).in("item_sale_id", saleIds);

  const { error } = await supabase.from("sales").delete().in("id", saleIds);
  return error ? { error: error.message } : { ok: true };
}

/** Hard delete — sale + junctions + its ledger rows + invoice links. */
export async function deleteSale(saleId: string) {
  const { supabase } = await requireRole("staff");
  const res = await cascadeSales(supabase, [saleId]);
  if (res.error) return { error: res.error };
  revalidatePath("/admin-panel/sales");
  return { ok: true };
}

export async function getSaleAudit(): Promise<AuditFeed> {
  const { supabase } = await requireRole("staff");
  const { data: auditAll } = await supabase
    .from("sale_audit")
    .select("id, sale_id, actor, action, changes, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = auditAll ?? [];
  const saleIds = [...new Set(rows.map((a) => a.sale_id))];
  const actorIds = [...new Set(rows.map((a) => a.actor).filter(Boolean))] as string[];
  const [{ data: sales }, { data: actorPeople }] = await Promise.all([
    saleIds.length
      ? supabase.from("sales").select("id, title").in("id", saleIds)
      : Promise.resolve({ data: [] as { id: string; title: string | null }[] }),
    actorIds.length
      ? supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
      : Promise.resolve({ data: [] as { auth_user_id: string | null; first_name: string | null; last_name: string | null }[] }),
  ]);
  const titleById = new Map((sales ?? []).map((s) => [s.id, s.title]));
  const actors: Record<string, string> = {};
  for (const p of actorPeople ?? []) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (p.auth_user_id && n) actors[p.auth_user_id] = n;
  }
  return {
    items: rows.map((a) => ({
      ...a,
      changes: a.changes as Record<string, unknown> | null,
      link: titleById.has(a.sale_id)
        ? { href: `/admin-panel/sales/${a.sale_id}`, title: titleById.get(a.sale_id)! }
        : null,
    })),
    actors,
  };
}
