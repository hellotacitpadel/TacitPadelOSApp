import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Provider-agnostic WhatsApp inbound webhook.
// Normalizes Meta Cloud API, Twilio, and generic JSON payloads into
// conversations + messages. Auth: shared secret via ?secret= or
// x-webhook-secret header matching WHATSAPP_WEBHOOK_SECRET.
//
// Meta verification: GET with hub.mode/hub.verify_token/hub.challenge.

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } }
);

const SECRET = process.env.WHATSAPP_WEBHOOK_SECRET;

// ---------- GET: Meta webhook verification ----------
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  if (
    searchParams.get("hub.mode") === "subscribe" &&
    searchParams.get("hub.verify_token") === SECRET
  ) {
    return new Response(searchParams.get("hub.challenge") ?? "", { status: 200 });
  }
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}

// ---------- Normalized inbound message ----------
interface Inbound {
  provider: string;
  providerMessageId: string | null;
  threadId: string | null;
  fromPhone: string;
  senderName: string | null;
  body: string;
  sentAt: Date;
  raw: unknown;
}

const digits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");
// Strip country code variants: +62/62/0 prefixes → compare national tail
const phoneKey = (s: string | null | undefined) => {
  const d = digits(s).replace(/^(62|0)/, "");
  return d.length > 9 ? d.slice(-9) : d;
};

async function parseBody(request: Request): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/x-www-form-urlencoded")) {
    const text = await request.text();
    return Object.fromEntries(new URLSearchParams(text));
  }
  return request.json();
}

function normalize(payload: any): Inbound[] {
  const out: Inbound[] = [];

  // --- Meta Cloud API ---
  for (const entry of payload?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const v = change?.value;
      if (!v?.messages) continue;
      const names = new Map<string, string | null>(
        (v.contacts ?? []).map((c: any) => [c.wa_id, c.profile?.name ?? null])
      );
      for (const m of v.messages) {
        out.push({
          provider: "meta",
          providerMessageId: m.id ?? null,
          threadId: m.from ?? null,
          fromPhone: m.from ?? "",
          senderName: names.get(m.from) ?? null,
          body: m.text?.body ?? m[m.type]?.caption ?? `[${m.type ?? "message"}]`,
          sentAt: m.timestamp ? new Date(Number(m.timestamp) * 1000) : new Date(),
          raw: m,
        });
      }
    }
  }

  // --- Twilio ---
  if (payload?.MessageSid && payload?.From) {
    out.push({
      provider: "twilio",
      providerMessageId: payload.MessageSid,
      threadId: digits(payload.From),
      fromPhone: payload.From,
      senderName: payload.ProfileName ?? null,
      body: payload.Body ?? "",
      sentAt: new Date(),
      raw: payload,
    });
  }

  // --- Generic JSON: {from, body, ...} or {messages: [...]} ---
  const generic = Array.isArray(payload?.messages)
    ? payload.messages
    : payload?.from
      ? [payload]
      : [];
  for (const m of generic) {
    out.push({
      provider: payload?.provider ?? m.provider ?? "generic",
      providerMessageId: m.provider_message_id ?? m.id ?? null,
      threadId: m.thread_id ?? digits(m.from) ?? null,
      fromPhone: m.from ?? m.phone ?? "",
      senderName: m.sender_name ?? m.name ?? null,
      body: m.body ?? m.text ?? "",
      sentAt: m.timestamp ? new Date(m.timestamp) : new Date(),
      raw: m,
    });
  }

  return out.filter((m) => m.fromPhone && m.body);
}

// ---------- POST: inbound messages ----------
export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret") ?? request.headers.get("x-webhook-secret");
  if (!SECRET || secret !== SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const payload = await parseBody(request);
  const inbound = normalize(payload);
  if (!inbound.length) {
    return NextResponse.json({ ok: true, processed: 0 });
  }

  // Phone → person lookup (all people with phones, suffix-matched)
  const { data: people } = await supabase
    .from("people")
    .select("id, phone")
    .not("phone", "is", null);
  const personByPhone = new Map<string, string>();
  for (const p of people ?? []) {
    const key = phoneKey(p.phone);
    if (key && !personByPhone.has(key)) personByPhone.set(key, p.id);
  }

  let created = 0;
  let skipped = 0;

  for (const msg of inbound) {
    const personId = personByPhone.get(phoneKey(msg.fromPhone));
    if (!personId) { skipped++; continue; }               // unknown contact — ignore

    const threadId = msg.threadId ?? digits(msg.fromPhone);

    // Find or create the conversation for this person+provider thread
    let { data: convo } = await supabase
      .from("conversations")
      .select("id")
      .eq("provider", msg.provider)
      .eq("provider_thread_id", threadId)
      .limit(1)
      .maybeSingle();

    if (!convo) {
      const { data, error } = await supabase
        .from("conversations")
        .upsert(
          {
            person_id: personId,
            channel: "whatsapp",
            provider: msg.provider,
            provider_thread_id: threadId,
            subject: msg.senderName,
          },
          { onConflict: "provider,provider_thread_id", ignoreDuplicates: false }
        )
        .select("id")
        .single();
      if (error) { console.error("conversation upsert:", error.message); continue; }
      convo = data;
    }

    // Dedupe on provider message id
    if (msg.providerMessageId) {
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("provider", msg.provider)
        .eq("provider_message_id", msg.providerMessageId);
      if (count) continue;
    }

    const { error } = await supabase.from("messages").insert({
      conversation_id: convo.id,
      direction: "inbound",
      body: msg.body,
      status: "delivered",
      sent_at: msg.sentAt.toISOString(),
      provider: msg.provider,
      provider_message_id: msg.providerMessageId,
      raw_payload: msg.raw,
    });
    if (error) console.error("message insert:", error.message);
    else created++;
  }

  return NextResponse.json({ ok: true, processed: inbound.length, created, skipped });
}
