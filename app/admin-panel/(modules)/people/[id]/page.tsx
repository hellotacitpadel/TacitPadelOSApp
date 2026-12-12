import { notFound } from "next/navigation";
import { requireRole } from "@/lib/dashboard";
import { BackLink, Card, ListRow, Row, StatusPill } from "@/components/dashboard/detail";
import EventActivityList from "@/components/dashboard/event-activity";
import NotionIcon from "@/components/dashboard/notion-icon";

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

export default async function PersonDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  const params = await props.params;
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
      supabase.from("people_areas").select("areas(id, name)").eq("person_id", person.id),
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
        ? supabase.from("employee_profiles").select("id, employee_role, title_role, coach_level_label, join_date, marital_status, number_of_dependants, bank, bank_account_number, ca_pct, pa_pct, pl_pct, coaching_band_pct, dividend_split_pct, documents").eq("person_id", person.id).limit(1)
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
        .select("id, title, status, priority, deadline, icon_name, icon_color")
        .in("id", taskIds)
        .order("deadline", { ascending: true, nullsFirst: false })
        .limit(15)
    : { data: [] };

  const invoiceIds = (personInvoiceLinks ?? []).map((l) => l.invoice_id);
  const { data: invoices } = invoiceIds.length
    ? await supabase
        .from("invoices")
        .select("id, title, invoice_ref, status, net_payable_idr, invoice_date, icon_name, icon_color")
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
        .select("id, item, direction, payment_status, signed_amount_idr, transaction_date, icon_name, icon_color")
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
        .select("id, title, sale_ref, status, final_charged_price_idr, revenue_date, icon_name, icon_color")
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
        .select("id, title, status, scheduled_start, icon_name, icon_color")
        .in("id", eventIds)
        .order("scheduled_start", { ascending: false, nullsFirst: false })
        .limit(15)
    : { data: [] };

  const areas = (areaLinks ?? []).flatMap((a) => {
    const r = a.areas as { id: string; name: string }[] | { id: string; name: string } | null;
    return Array.isArray(r) ? r : r ? [r] : [];
  });

  const isAI = (person.person_types ?? []).some((t: string) => t.startsWith("AI:"));
  const hasAI = isAI || person.ai_role_on_panel || person.ai_expertise;

  return (
    <div className="space-y-5">
      <div>
        <BackLink href="/admin-panel/people">People</BackLink>
        <div className="flex items-center gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-heading text-xl text-brand-navy flex items-center gap-2">
                <NotionIcon name="person" color="orange" size={20} className="shrink-0" />
                <span>{personName(person)}</span>
              </h3>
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
        {person.dob && (
          <Row label="Birthday">
            {new Date(person.dob).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: TZ })}
          </Row>
        )}
        {person.gender && <Row label="Gender"><span className="capitalize">{person.gender}</span></Row>}
        {person.person_types?.length > 0 && <Row label="Type">{person.person_types.join(", ")}</Row>}
        {person.interests?.length > 0 && <Row label="EOI">{person.interests.join(", ")}</Row>}
        {person.languages?.length > 0 && <Row label="Languages">{person.languages.join(", ")}</Row>}
        {person.tribe_number && <Row label="Tribe #">{person.tribe_number}</Row>}
        {person.joined_tacit_tribe && <Row label="Joined">{dateFmt.format(new Date(person.joined_tacit_tribe))}</Row>}
        {person.tshirt_size && <Row label="T-shirt">{person.tshirt_size}</Row>}
        {person.medical && <Row label="Medical">{person.medical}</Row>}
        {person.additional_information && <Row label="Notes">{person.additional_information}</Row>}
        {person.notion_user_id && <Row label="Notion user">Linked</Row>}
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
        <Card title="Areas">
          {areas.map((a) => (
            <ListRow
              key={a.id}
              href={`/admin-panel/areas/${a.id}`}
              icon={<NotionIcon name="puzzle" color="orange" size={16} />}
              title={a.name}
            />
          ))}
        </Card>
      )}

      {/* Events */}
      {(events?.length ?? 0) > 0 && (
        <Card title={`Events (${eventIds.length})`}>
          {events!.map((e) => (
            <ListRow
              key={e.id}
              href={`/admin-panel/events/${e.id}`}
              icon={<NotionIcon name={e.icon_name} color={e.icon_color} fallback="calendar" size={16} />}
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
              icon={<NotionIcon name={s.icon_name} color={s.icon_color} fallback="barcode" size={16} />}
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
              icon={<NotionIcon name={e.icon_name} color={e.icon_color} fallback="cash-register" size={16} />}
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
              icon={<NotionIcon name={t.icon_name} color={t.icon_color} fallback="new-document" size={16} />}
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
      {canSeeHR && (employeeProfiles?.length ?? 0) > 0 && employeeProfiles!.map((e) => (
        <Card key={e.id} title="Employee">
          {e.title_role && <Row label="Title">{e.title_role}</Row>}
          {e.employee_role && <Row label="Role"><span className="capitalize">{e.employee_role}</span></Row>}
          {e.coach_level_label && <Row label="Coach level">{e.coach_level_label}</Row>}
          {e.join_date && <Row label="Joined">{dateFmt.format(new Date(e.join_date))}</Row>}
          {(e.ca_pct != null || e.pa_pct != null || e.pl_pct != null || e.coaching_band_pct != null || e.dividend_split_pct != null) && (
            <Row label="Splits">
              {[
                e.ca_pct != null ? `CA ${e.ca_pct}%` : null,
                e.pa_pct != null ? `PA ${e.pa_pct}%` : null,
                e.pl_pct != null ? `PL ${e.pl_pct}%` : null,
                e.coaching_band_pct != null ? `Band ${e.coaching_band_pct}%` : null,
                e.dividend_split_pct != null ? `Dividend ${e.dividend_split_pct}%` : null,
              ].filter(Boolean).join(" · ")}
            </Row>
          )}
          {e.marital_status && <Row label="Marital"><span className="capitalize">{e.marital_status}</span></Row>}
          {e.number_of_dependants != null && <Row label="Dependants">{e.number_of_dependants}</Row>}
          {e.bank && <Row label="Bank">{e.bank}{e.bank_account_number ? ` · ${e.bank_account_number}` : ""}</Row>}
          {e.documents && (() => {
            const cats = Object.entries(e.documents as Record<string, unknown[]>)
              .filter(([, files]) => Array.isArray(files) && files.length > 0);
            return cats.length > 0 && (
              <Row label="Documents">
                {cats.map(([k, files]) => `${k.toUpperCase()} (${files.length})`).join(" · ")}
              </Row>
            );
          })()}
          <ListRow
            href={`/admin-panel/employees/${e.id}`}
            icon={<NotionIcon name="person" color="orange" size={16} />}
            title="Open employee profile"
          />
        </Card>
      ))}

      {/* Invoices */}
      {(invoices?.length ?? 0) > 0 && (
        <Card title={`Invoices (${invoiceIds.length})`}>
          {invoices!.map((v) => (
            <ListRow
              key={v.id}
              href={`/admin-panel/invoices/${v.id}`}
              icon={<NotionIcon name={v.icon_name} color={v.icon_color} fallback="new-document" size={16} />}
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
