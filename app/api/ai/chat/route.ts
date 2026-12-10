import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const text = (body: string, status = 200) =>
  new Response(body, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
  });

async function count(supabase: any, table: string, neq?: [string, string]) {
  try {
    let q = supabase.from(table).select("id", { count: "exact", head: true });
    if (neq) q = q.neq(neq[0], neq[1]);
    const { count: c, error } = await q;
    return error ? null : c;
  } catch {
    return null;
  }
}

// Compact snapshot of live data so the assistant can answer "how many…" questions
async function buildDigest(supabase: any) {
  const [people, events, sales, openConvos, employees] = await Promise.all([
    count(supabase, "people"),
    count(supabase, "events"),
    count(supabase, "sales"),
    count(supabase, "conversations", ["status", "resolved"]),
    count(supabase, "employee_profiles"),
  ]);
  const lines = [
    people != null && `people: ${people}`,
    events != null && `events: ${events}`,
    sales != null && `sales: ${sales}`,
    openConvos != null && `open conversations: ${openConvos}`,
    employees != null && `employees: ${employees}`,
  ].filter(Boolean);
  return lines.length ? `Live row counts — ${lines.join(", ")}.` : "";
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Please sign in.", { status: 401 });

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  if (!(roleRows ?? []).some((r) => r.role !== "customer"))
    return new Response("Staff only.", { status: 403 });

  let messages: ChatMessage[] = [];
  let convoId: string | null = null;
  try {
    const body = await req.json();
    messages = (body?.messages ?? [])
      .filter(
        (m: any) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string"
      )
      .slice(-20)
      .map((m: any) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    if (typeof body?.conversationId === "string") convoId = body.conversationId;
  } catch {
    /* fall through */
  }
  if (!messages.length || messages[messages.length - 1].role !== "user")
    return new Response("No message.", { status: 400 });

  // Resolve/create the conversation, then persist the user message.
  // Soft-fail: if the ai_chats migration hasn't been run yet, chat still works.
  const lastUser = messages[messages.length - 1].content;
  try {
    if (convoId) {
      const { data } = await supabase
        .from("ai_conversations")
        .select("id")
        .eq("id", convoId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!data) convoId = null;
    }
    if (!convoId) {
      const { data } = await supabase
        .from("ai_conversations")
        .insert({ user_id: user.id, title: lastUser.slice(0, 80) })
        .select("id")
        .single();
      convoId = data?.id ?? null;
    }
    if (convoId)
      await supabase
        .from("ai_messages")
        .insert({ conversation_id: convoId, role: "user", content: lastUser });
  } catch {
    convoId = null;
  }

  const apiKey = process.env.AI_API_KEY;
  if (!apiKey)
    return text(
      "The AI assistant isn't configured yet — an admin needs to set AI_API_KEY (and optionally AI_BASE_URL / AI_MODEL) in the environment."
    );

  const firstName =
    (user.user_metadata?.first_name as string) ?? user.email?.split("@")[0] ?? "there";
  const digest = await buildDigest(supabase);
  const today = new Date().toISOString().slice(0, 10);

  const system = [
    `You are the TacitOS assistant — a concise, helpful copilot inside the Tacit Padel admin panel.`,
    `You're chatting with ${firstName} (staff). Today is ${today}.`,
    `The admin panel manages: events/classes, people (players, parents, coaches), sales, ledger, invoices, employees, organisations, areas, and a WhatsApp CRM inbox.`,
    digest && `Current data snapshot: ${digest}`,
    `Answer briefly and practically. If asked for data you don't have, say what module to check rather than guessing.`,
  ]
    .filter(Boolean)
    .join("\n");

  const base = (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL ?? "gpt-4o-mini";

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        stream: true,
        messages: [{ role: "system", content: system }, ...messages],
      }),
    });
  } catch {
    return text("Couldn't reach the AI provider — check AI_BASE_URL and network access.");
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    return text(`AI provider returned ${upstream.status}: ${detail.slice(0, 300)}`);
  }

  // Re-stream OpenAI-compatible SSE as plain text deltas
  const reader = upstream.body.getReader();
  const dec = new TextDecoder();
  const enc = new TextEncoder();
  let buf = "";
  let full = "";
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        if (buf.trim().startsWith("data:")) {
          try {
            const j = JSON.parse(buf.trim().slice(5).trim());
            const d = j.choices?.[0]?.delta?.content;
            if (d) { full += d; controller.enqueue(enc.encode(d)); }
          } catch { /* ignore */ }
        }
        if (convoId && full) {
          try {
            await supabase.from("ai_messages").insert({
              conversation_id: convoId, role: "assistant", content: full,
            });
            await supabase
              .from("ai_conversations")
              .update({ updated_at: new Date().toISOString() })
              .eq("id", convoId);
          } catch { /* persistence is best-effort */ }
        }
        controller.close();
        return;
      }
      buf += dec.decode(value, { stream: true });
      const parts = buf.split("\n\n");
      buf = parts.pop() ?? "";
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const j = JSON.parse(data);
          const d = j.choices?.[0]?.delta?.content;
          if (d) { full += d; controller.enqueue(enc.encode(d)); }
        } catch { /* ignore non-JSON SSE lines */ }
      }
    },
    cancel() {
      reader.cancel();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
      ...(convoId ? { "x-conversation-id": convoId } : {}),
    },
  });
}
