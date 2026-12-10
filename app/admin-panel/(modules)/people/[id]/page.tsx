import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill } from "@/components/dashboard/detail";
import EventActivityList from "@/components/dashboard/event-activity";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", year: "numeric",
});

const clean = (s: string | null) => {
  const v = s?.replace(/^[“”"']+|[“”"']+$/g, "").trim();
  return !v || v === "???" ? null : v;
};

const personName = (p: { first_name: string | null; last_name: string | null }) =>
  [clean(p.first_name), clean(p.last_name)].filter(Boolean).join(" ") || "Unknown";

export default async function PersonDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { supabase, roles } = await requireRole("staff");
  const canSeeHR = roles.some((r) => r === "supervisor" || r === "admin");

  const { data: person } = await supabase.from("people").select("*").eq("id", params.id).single();
  if (!person) notFound();

  const [{ data: areaLinks }, { data: studentLinks }, { data: coachLinks }, { data: peopleLinks },
    { data: saleStudentLinks }, { data: salePersonLinks }, { data: saleCoachLinks }, { data: saleVerifiedLinks },
    { data: ledgerPeopleLinks }, { data: ledgerOwnedLinks }, { data: personInvoiceLinks },
    { data: employeeProfiles }, { data: personConversations },
    { data: taskRespLinks }, { data: taskPeopleLinks }, { data: auditRows }] =
    await Promise.all([
      supabase.from("people_areas").select("areas(name)").eq("person_id", person.id),
      supabase.from("event_students").select("event_id").eq("person_id", person.id),
      supabase.from("event_coaches").select("event_id").eq("person_id", person.id),
      supabase.from("event_people").select("event_id").eq("person_id", person.id),
      supabase.from("sales_students").select("sale_id").eq("person_id", person.id),
      supabase.from("sales_people").select("sale_id").eq("person_id", person.id),
      supabase.from("sales_coaches").select("sale_id").eq("person_id", person.id),
      supabase.from("sales_payment_verified_by").select("sale_id").eq("person_id", person.id),
      supabase.from("ledger_people").select("ledger_id").eq("person_id", person.id),
      supabase.from("ledger").select("id").eq("person_id", person.id),
      supabase.from("invoice_people").select("invoice_id").eq("person_id", person.id),
      canSeeHR
        ? supabase.from("employee_profiles").select("id, employee_role, title_role").eq("person_id", person.id).limit(1)
        : Promise.resolve({ data: null }),
      supabase.from("conversations").select("id, status, last_message_at, last_message_preview, unread_count").eq("person_id", person.id).order("last_message_at", { ascending: false, nullsFirst: false }).limit(10),
      supabase.from("task_responsible").select("task_id").eq("person_id", person.id),
      supabase.from("task_people").select("task_id").eq("person_id", person.id),
      supabase.from("person_audit").select("id, actor, action, changes, created_at").eq("person_id", person.id).order("created_at", { ascending: false }).limit(50),
    ]);

  const audit = auditRows ?? [];
  const actorIds = [...new Set(audit.map((a) => a.actor).filter(Boolean))] as string[];
  const { data: actorPeople } = actorIds.length
    ? await supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
    : { data: [] };
  const actorName = new Map(
    (actorPeople ?? []).map((p) => [p.auth_user_id as string, personName(p)])
  );

  const taskIds = [
    ...new Set([
      ...(taskRespLinks ?? []).map((l) => l.task_id),
      ...(taskPeopleLinks ?? []).map((l) => l.task_id),
    ]),
  ];
  const { data: personTasks } = taskIds.length
    ? await supabase
        .from("tasks")
        .select("id, title, status, priority, deadline")
        .in("id", taskIds)
        .order("deadline", { ascending: true, nullsFirst: false })
        .limit(15)
    : { data: [] };

  const invoiceIds = (personInvoiceLinks ?? []).map((l) => l.invoice_id);
  const { data: invoices } = invoiceIds.length
    ? await supabase
        .from("invoices")
        .select("id, title, invoice_ref, status, net_payable_idr, invoice_date")
        .in("id", invoiceIds)
        .order("invoice_date", { ascending: false, nullsFirst: false })
        .limit(15)
    : { data: [] };

  const ledgerIds = [
    ...new Set([
      ...(ledgerPeopleLinks ?? []).map((l) => l.ledger_id),
      ...(ledgerOwnedLinks ?? []).map((l) => l.id),
    ]),
  ];
  const { data: ledgerEntries } = ledgerIds.length
    ? await supabase
        .from("ledger")
        .select("id, item, direction, payment_status, signed_amount_idr, transaction_date")
        .in("id", ledgerIds)
        .order("transaction_date", { ascending: false, nullsFirst: false })
        .limit(15)
    : { data: [] };

  const saleIds = [
    ...new Set([
      ...(saleStudentLinks ?? []).map((l) => l.sale_id),
      ...(salePersonLinks ?? []).map((l) => l.sale_id),
      ...(saleCoachLinks ?? []).map((l) => l.sale_id),
      ...(saleVerifiedLinks ?? []).map((l) => l.sale_id),
    ]),
  ];
  const { data: sales } = saleIds.length
    ? await supabase
        .from("sales")
        .select("id, title, sale_ref, status, final_charged_price_idr, revenue_date")
        .in("id", saleIds)
        .order("revenue_date", { ascending: false, nullsFirst: false })
        .limit(15)
    : { data: [] };

  const eventIds = [
    ...new Set([
      ...(studentLinks ?? []).map((l) => l.event_id),
      ...(coachLinks ?? []).map((l) => l.event_id),
      ...(peopleLinks ?? []).map((l) => l.event_id),
    ]),
  ];
  const { data: events } = eventIds.length
    ? await supabase
        .from("events")
        .select("id, title, status, scheduled_start")
        .in("id", eventIds)
        .order("scheduled_start", { ascending: false, nullsFirst: false })
        .limit(15)
    : { data: [] };

  const areas = (areaLinks ?? []).flatMap((a) => {
    const r = a.areas as { name: string }[] | { name: string } | null;
    return Array.isArray(r) ? r.map((x) => x.name) : r ? [r.name] : [];
  });

  const isAI = (person.person_types ?? []).some((t: string) => t.startsWith("AI:"));
  const hasAI = isAI || person.ai_role_on_panel || person.ai_expertise;

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/people">People</BackLink>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brand-burgundy/10 flex items-center justify-center shrink-0">
            <span className="font-heading text-lg text-brand-burgundy">
              {(clean(person.first_name)?.[0] ?? "?").toUpperCase()}
              {(clean(person.last_name)?.[0] ?? "").toUpperCase()}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-xl text-brand-navy">{personName(person)}</h3>
              <StatusPill status={person.status} />
              {person.coach_level && (
                <span className="font-body text-[10px] uppercase tracking-wide text-brand-green">
                  {person.coach_level.replace(/_/g, " ")}
                </span>
              )}
            </div>
            {person.title_role && <p className="font-body text-sm text-brand-grey">{person.title_role}</p>}
          </div>
        </div>
      </div>

      {/* Contact */}
      <Card title="Contact">
        {person.email && <Row label="Email">{person.email}</Row>}
        {person.phone && <Row label="Phone">{person.phone}</Row>}
        {person.instagram && <Row label="Instagram">@{person.instagram.replace(/^@/, "")}</Row>}
        {person.preferred_communication && <Row label="Preferred">{person.preferred_communication}</Row>}
        {person.auth_user_id && <Row label="Account">Signed up</Row>}
      </Card>

      {/* Personal */}
      <Card title="Details">
        {person.aka && <Row label="AKA">{person.aka}</Row>}
        {person.dob && <Row label="Born">{dateFmt.format(new Date(person.dob))}</Row>}
        {person.gender && <Row label="Gender"><span className="capitalize">{person.gender}</span></Row>}
        {person.person_types?.length > 0 && <Row label="Type">{person.person_types.join(", ")}</Row>}
        {person.interests?.length > 0 && <Row label="Interests">{person.interests.join(", ")}</Row>}
        {person.languages?.length > 0 && <Row label="Languages">{person.languages.join(", ")}</Row>}
        {person.tribe_number && <Row label="Tribe #">{person.tribe_number}</Row>}
        {person.joined_tacit_tribe && <Row label="Joined">{dateFmt.format(new Date(person.joined_tacit_tribe))}</Row>}
        {person.tshirt_size && <Row label="T-shirt">{person.tshirt_size}</Row>}
        {person.medical && <Row label="Medical">{person.medical}</Row>}
        {person.additional_information && <Row label="Notes">{person.additional_information}</Row>}
      </Card>

      {/* AI persona fields */}
      {hasAI && (
        <Card title="AI Persona">
          {person.ai_role_on_panel && <Row label="Role">{person.ai_role_on_panel}</Row>}
          {person.ai_expertise && <Row label="Expertise">{person.ai_expertise}</Row>}
          {person.ai_known_for && <Row label="Known for">{person.ai_known_for}</Row>}
          {person.ai_panel_use_case && <Row label="Use case">{person.ai_panel_use_case}</Row>}
          {person.ai_personality_lens && <Row label="Lens">{person.ai_personality_lens}</Row>}
        </Card>
      )}

      {/* Areas */}
      {areas.length > 0 && (
        <Card title="Functional Areas">
          <div className="px-4 sm:px-5 py-3 flex flex-wrap gap-1.5">
            {areas.map((a) => (
              <span key={a} className="font-body text-xs px-2.5 py-1 rounded-full bg-brand-navy/[0.07] text-brand-navy">
                {a}
              </span>
            ))}
          </div>
        </Card>
      )}

      {/* Events */}
      {(events?.length ?? 0) > 0 && (
        <Card title={`Events (${eventIds.length})`}>
          {events!.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/events/${e.id}`}
              title={e.title}
              sub={e.scheduled_start ? dateFmt.format(new Date(e.scheduled_start)) : "Unscheduled"}
              right={<StatusPill status={e.status} />}
            />
          ))}
        </Card>
      )}

      {/* Sales */}
      {(sales?.length ?? 0) > 0 && (
        <Card title={`Sales (${saleIds.length})`}>
          {sales!.map((s) => (
            <ListRow
              key={s.id}
              href={`/admin-panel/sales/${s.id}`}
              title={s.title}
              sub={[s.sale_ref, s.revenue_date ? dateFmt.format(new Date(s.revenue_date)) : null].filter(Boolean).join(" · ") || undefined}
              right={
                <>
                  <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                    {s.final_charged_price_idr != null ? `Rp ${(s.final_charged_price_idr * 1000).toLocaleString("id-ID")}` : "—"}
                  </span>
                  <StatusPill status={s.status} />
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Ledger */}
      {(ledgerEntries?.length ?? 0) > 0 && (
        <Card title={`Ledger (${ledgerIds.length})`}>
          {ledgerEntries!.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/ledger/${e.id}`}
              title={e.item}
              sub={[e.direction, e.transaction_date ? dateFmt.format(new Date(e.transaction_date)) : null].filter(Boolean).join(" · ") || undefined}
              right={
                <>
                  <span className={`font-body text-[13px] font-semibold tabular-nums ${
                    e.direction === "incoming" ? "text-brand-green" : e.direction === "outgoing" ? "text-red-600" : "text-brand-navy"
                  }`}>
                    {e.signed_amount_idr != null ? `Rp ${(e.signed_amount_idr * 1000).toLocaleString("id-ID")}` : "—"}
                  </span>
                  {e.payment_status && <StatusPill status={e.payment_status} />}
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Conversations */}
      {(personConversations?.length ?? 0) > 0 && (
        <Card title={`Conversations (${personConversations!.length})`}>
          {personConversations!.map((c) => (
            <ListRow
              key={c.id}
              href={`/admin-panel/crm?c=${c.id}`}
              title={c.last_message_preview ?? "WhatsApp conversation"}
              sub={c.last_message_at ? dateFmt.format(new Date(c.last_message_at)) : undefined}
              right={
                <>
                  {c.unread_count > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-brand-burgundy
                      text-brand-off-white font-body text-[10px] font-semibold
                      flex items-center justify-center tabular-nums">
                      {c.unread_count}
                    </span>
                  )}
                  <StatusPill status={c.status} />
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Tasks */}
      {(personTasks?.length ?? 0) > 0 && (
        <Card title={`Tasks (${taskIds.length})`}>
          {personTasks!.map((t) => (
            <ListRow
              key={t.id}
              href={`/admin-panel/tasks/${t.id}`}
              title={t.title}
              sub={[
                t.priority ? `${t.priority} priority` : null,
                t.deadline ? `due ${dateFmt.format(new Date(t.deadline))}` : null,
              ].filter(Boolean).join(" · ") || undefined}
              right={<StatusPill status={t.status} />}
            />
          ))}
        </Card>
      )}

      {/* Employee profile (supervisor+ only) */}
      {canSeeHR && (employeeProfiles?.length ?? 0) > 0 && (
        <Card title="Employee">
          {employeeProfiles!.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/employees/${e.id}`}
              title={e.title_role ?? "Employee profile"}
              sub={e.employee_role ? `Role: ${e.employee_role}` : "Untyped"}
            />
          ))}
        </Card>
      )}

      {/* Invoices */}
      {(invoices?.length ?? 0) > 0 && (
        <Card title={`Invoices (${invoiceIds.length})`}>
          {invoices!.map((v) => (
            <ListRow
              key={v.id}
              href={`/admin-panel/invoices/${v.id}`}
              title={v.title.replace(/_/g, " — ")}
              sub={[v.invoice_ref, v.invoice_date ? dateFmt.format(new Date(v.invoice_date)) : null].filter(Boolean).join(" · ") || undefined}
              right={
                <>
                  <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                    {v.net_payable_idr != null ? `Rp ${(v.net_payable_idr * 1000).toLocaleString("id-ID")}` : "—"}
                  </span>
                  {v.status && <StatusPill status={v.status} />}
                </>
              }
            />
          ))}
        </Card>
      )}

      {/* Audit activity */}
      {audit.length > 0 && (
        <Card title={`Activity (${audit.length})`}>
          <EventActivityList items={audit} actorName={actorName} />
        </Card>
      )}
    </div>
  );
}
