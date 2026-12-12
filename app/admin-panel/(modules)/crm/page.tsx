import Link from "next/link";
import { requireRole } from "@/lib/dashboard";
import CrmFilters from "@/components/dashboard/crm-filters";
import CrmNew from "@/components/dashboard/crm-new";
import CrmDirectory, {
  type DirectoryConversation,
} from "@/components/dashboard/crm-directory";
import CrmThread, { type ThreadMessage } from "@/components/dashboard/crm-thread";
import CrmControls from "@/components/dashboard/crm-controls";
import { markRead } from "./actions";

interface ConvoRow {
  id: string;
  status: string;
  subject: string | null;
  assignee_id: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread_count: number;
  people:
    | { first_name: string | null; last_name: string | null; phone: string | null }
    | { first_name: string | null; last_name: string | null; phone: string | null }[]
    | null;
  assignee:
    | { first_name: string | null; last_name: string | null }
    | { first_name: string | null; last_name: string | null }[]
    | null;
}

const one = <T,>(v: T | T[] | null): T | null =>
  Array.isArray(v) ? v[0] ?? null : v;
const full = (p: { first_name: string | null; last_name: string | null } | null) =>
  p ? [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unknown" : null;

const followUpFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short",
});

export default async function CrmPage(
  props: {
    searchParams: Promise<{ q?: string; filter?: string; c?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const { supabase, user } = await requireRole("staff");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const filter = searchParams.filter ?? "";
  const activeId = searchParams.c ?? null;

  // my people row (for the "Mine" filter)
  const { data: me } = await supabase
    .from("people")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  const { data } = await supabase
    .from("conversations")
    .select(
      `id, status, subject, assignee_id, last_message_at, last_message_preview, unread_count,
       people!conversations_person_id_fkey(first_name, last_name, phone),
       assignee:people!conversations_assignee_id_fkey(first_name, last_name)`
    )
    .order("last_message_at", { ascending: false, nullsFirst: false });
  const rows = (data ?? []) as ConvoRow[];

  let filtered = rows;
  if (filter === "mine" && me?.id)
    filtered = filtered.filter((c) => c.assignee_id === me.id);
  else if (filter && filter !== "mine")
    filtered = filtered.filter((c) => c.status === filter);
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    filtered = filtered.filter((c) =>
      words.every((w) =>
        [
          full(one(c.people)),
          one(c.people)?.phone,
          c.subject,
          c.last_message_preview,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(w)
      )
    );
  }

  const conversations: DirectoryConversation[] = filtered.map((c) => ({
    id: c.id,
    person_name: full(one(c.people)) ?? "Unknown",
    person_phone: one(c.people)?.phone ?? null,
    subject: c.subject,
    status: c.status,
    assignee_name: full(one(c.assignee)),
    last_message_at: c.last_message_at,
    last_message_preview: c.last_message_preview,
    unread_count: c.unread_count,
  }));

  const hrefFor = (id: string) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (filter) p.set("filter", filter);
    p.set("c", id);
    return `/admin-panel/crm?${p.toString()}`;
  };

  const backParams = new URLSearchParams();
  if (q) backParams.set("q", q);
  if (filter) backParams.set("filter", filter);
  const backHref = `/admin-panel/crm${backParams.size ? `?${backParams.toString()}` : ""}`;

  // ---- selected thread ----
  let thread: {
    id: string; status: string; channel: string;
    follow_up_at: string | null; assignee_id: string | null;
    personId: string | null; personName: string; personPhone: string | null;
    messages: ThreadMessage[];
  } | null = null;
  let staff: { id: string; name: string }[] = [];

  if (activeId) {
    const { data: convo } = await supabase
      .from("conversations")
      .select(
        `id, status, channel, follow_up_at, assignee_id, unread_count,
         people!conversations_person_id_fkey(id, first_name, last_name, phone)`
      )
      .eq("id", activeId)
      .single();

    if (convo) {
      const [{ data: msgData }, { data: staffData }] = await Promise.all([
        supabase
          .from("messages")
          .select(
            `id, direction, body, status, sent_at,
             sender:people!messages_sender_id_fkey(first_name, last_name)`
          )
          .eq("conversation_id", convo.id)
          .order("sent_at", { ascending: true }),
        supabase.from("employee_profiles").select("person_id, name").not("person_id", "is", null),
      ]);

      if (convo.unread_count > 0) await markRead(convo.id);

      const person = one(convo.people as never) as {
        id: string; first_name: string | null; last_name: string | null; phone: string | null;
      } | null;

      thread = {
        id: convo.id,
        status: convo.status,
        channel: convo.channel,
        follow_up_at: convo.follow_up_at,
        assignee_id: convo.assignee_id,
        personId: person?.id ?? null,
        personName: full(person) ?? "Unknown",
        personPhone: person?.phone ?? null,
        messages: (msgData ?? []).map((m) => ({
          id: m.id,
          direction: m.direction as "inbound" | "outbound",
          body: m.body,
          status: m.status,
          sent_at: m.sent_at,
          sender_name: full(one(m.sender as never)),
        })),
      };
      staff = ((staffData ?? []) as { person_id: string; name: string }[])
        .map((s) => ({ id: s.person_id, name: s.name }));
    }
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-120px)] lg:h-[calc(100dvh-64px)]">
      {/* iOS-style large title — collapses while a thread is open on mobile */}
      <header
        className={`shrink-0 pb-2 lg:pb-6 ${activeId ? "hidden lg:block" : ""}`}
      >
        <div className="flex items-end justify-between gap-4 px-1 lg:px-0">
          <div className="min-w-0">
            <h3 className="font-heading text-[32px] leading-tight lg:text-2xl text-brand-navy">Inbox</h3>
            <p className="font-body text-sm text-brand-grey mt-1 hidden lg:block">
              WhatsApp conversations with players, parents, and partners.
            </p>
          </div>
          <p className="font-body text-xs text-brand-grey shrink-0 tabular-nums pb-1">
            {rows.length} conversation{rows.length === 1 ? "" : "s"}
          </p>
        </div>
      </header>

      {/* split pane */}
      <div className="flex-1 min-h-0 flex gap-4 lg:gap-5">
        {/* ---- inbox ---- */}
        <aside
          className={`${activeId ? "hidden lg:flex" : "flex"}
            w-full lg:w-[360px] xl:w-[400px] shrink-0 min-h-0`}
        >
          {/* chromeless full-bleed list on mobile; card on desktop */}
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden
            lg:bg-white lg:rounded-2xl lg:border lg:border-brand-grey/10">
            <div className="shrink-0 px-1 lg:px-4 pt-1 lg:pt-4 pb-2 lg:pb-3 lg:border-b border-brand-grey/10">
              <CrmFilters filter={filter} q={q} trailing={<CrmNew iconOnly />} />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
              {conversations.length > 0 ? (
                <CrmDirectory
                  bare
                  conversations={conversations}
                  activeId={activeId ?? undefined}
                  hrefFor={hrefFor}
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center px-8">
                  <div className="w-16 h-16 rounded-full bg-brand-grey/[0.08]
                    flex items-center justify-center mb-4">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                      className="text-brand-grey/50">
                      <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                    </svg>
                  </div>
                  <p className="font-body text-[17px] font-semibold text-brand-navy">
                    No Conversations
                  </p>
                  <p className="font-body text-[15px] text-brand-grey mt-1">
                    {q || filter
                      ? <>Nothing matches{q && <> “{q}”</>}{filter && <> in {filter}</>}.</>
                      : "Conversations you start or receive will appear here."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* ---- thread ---- */}
        <main
          className={`${activeId ? "flex" : "hidden lg:flex"}
            flex-1 flex-col min-w-0 min-h-0 gap-3`}
        >
          {thread ? (
            <>
              {/* iOS-style top bar */}
              <div className="shrink-0 bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
                <div className="flex items-center gap-2.5 px-3 pt-2.5">
                  <Link
                    href={backHref}
                    className="lg:hidden w-9 h-9 -ml-1.5 rounded-full flex items-center justify-center
                      text-brand-grey hover:text-brand-navy active:scale-95 transition-all shrink-0"
                    aria-label="Back to inbox"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M15 6l-6 6 6 6" />
                    </svg>
                  </Link>
                  <span className="w-9 h-9 rounded-full bg-brand-green/10 text-brand-green
                    flex items-center justify-center font-body text-[12px] font-semibold shrink-0">
                    {thread.personName.split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-body text-[15px] text-brand-navy font-medium truncate">
                      {thread.personName}
                    </p>
                    <p className="font-body text-[11px] text-brand-grey truncate">
                      {[
                        thread.personPhone,
                        thread.follow_up_at && `follow-up ${followUpFmt.format(new Date(thread.follow_up_at))}`,
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {thread.personId && (
                    <Link
                      href={`/admin-panel/people/${thread.personId}`}
                      className="w-9 h-9 rounded-full flex items-center justify-center
                        text-brand-grey hover:text-brand-burgundy active:scale-95 transition-all shrink-0"
                      aria-label="View person"
                      title="View person"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </Link>
                  )}
                </div>
                <div className="px-3 pb-2.5 mt-2 overflow-x-auto">
                  <div className="w-max">
                    <CrmControls
                      conversationId={thread.id}
                      status={thread.status}
                      assigneeId={thread.assignee_id}
                      followUpAt={thread.follow_up_at}
                      staff={staff}
                    />
                  </div>
                </div>
              </div>

              {/* messages + composer */}
              <div className="flex-1 min-h-0">
                <CrmThread conversationId={thread.id} messages={thread.messages} />
              </div>
            </>
          ) : (
            <div className="flex-1 bg-white rounded-2xl border border-brand-grey/10
              flex flex-col items-center justify-center text-center p-12">
              <div className="w-14 h-14 rounded-full bg-brand-off-white flex items-center justify-center mb-4">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                  className="text-brand-grey/40">
                  <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                </svg>
              </div>
              <p className="font-body text-brand-navy font-medium">
                {activeId ? "Conversation not found" : "Select a conversation"}
              </p>
              <p className="font-body text-sm text-brand-grey mt-1">
                {activeId
                  ? "It may have been deleted."
                  : "Pick a thread from the inbox, or start a new one."}
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
