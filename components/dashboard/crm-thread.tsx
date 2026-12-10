"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { sendMessage } from "@/app/admin-panel/(modules)/crm/actions";

export interface ThreadMessage {
  id: string;
  direction: "inbound" | "outbound";
  body: string;
  status: string;
  sent_at: string;
  sender_name: string | null;
}

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", minute: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short",
});

function dayKey(iso: string) {
  return new Date(iso).toDateString();
}

const statusTick: Record<string, string> = {
  queued: "…",
  sent: "✓",
  delivered: "✓✓",
  read: "✓✓",
  failed: "!",
};

export default function CrmThread({
  conversationId,
  messages,
}: {
  conversationId: string;
  messages: ThreadMessage[];
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  function autoGrow() {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 120) + "px";
  }

  function send() {
    const body = text.trim();
    if (!body || pending) return;
    setError(null);
    setText("");
    if (taRef.current) taRef.current.style.height = "auto";
    start(async () => {
      const res = await sendMessage(conversationId, body);
      if (res?.error) { setError(res.error); setText(body); }
      router.refresh();
    });
  }

  // group into day sections preserving order
  const sections: [string, ThreadMessage[]][] = [];
  for (const m of messages) {
    const k = dayKey(m.sent_at);
    const last = sections[sections.length - 1];
    if (last && last[0] === k) last[1].push(m);
    else sections.push([k, [m]]);
  }

  return (
    <div className="flex flex-col h-full min-h-0 bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
      {/* thread */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain
        bg-brand-off-white/50 px-4 sm:px-5 py-4">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center py-8">
            <p className="font-body text-sm text-brand-grey">
              No messages yet — say hello below.
            </p>
          </div>
        )}
        {sections.map(([day, items]) => (
          <div key={day}>
            <div className="sticky top-0 z-10 text-center py-2">
              <span className="font-body text-[11px] font-semibold text-brand-grey
                bg-white/90 backdrop-blur shadow-sm px-3 py-1 rounded-full
                border border-brand-grey/10">
                {dayFmt.format(new Date(day))}
              </span>
            </div>
            <div>
              {items.map((m, i) => {
                const outbound = m.direction === "outbound";
                const prev = items[i - 1];
                const next = items[i + 1];
                const firstOfGroup =
                  !prev || prev.direction !== m.direction || prev.sender_name !== m.sender_name;
                const lastOfGroup =
                  !next || next.direction !== m.direction || next.sender_name !== m.sender_name;
                return (
                  <motion.div
                    key={m.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className={`flex ${outbound ? "justify-end" : "justify-start"} ${
                      firstOfGroup ? "mt-3" : "mt-0.5"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] sm:max-w-[70%] px-3.5 py-2 font-body text-[15px] leading-relaxed
                        rounded-[18px]
                        ${outbound
                          ? `bg-brand-burgundy text-brand-off-white shadow-sm ${lastOfGroup ? "rounded-br-[6px]" : ""}`
                          : `bg-white text-brand-navy shadow-sm border border-brand-grey/[0.06] ${lastOfGroup ? "rounded-bl-[6px]" : ""}`
                        }`}
                    >
                      {!outbound && firstOfGroup && m.sender_name && (
                        <p className="font-body text-[11px] font-semibold text-brand-burgundy">
                          {m.sender_name}
                        </p>
                      )}
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p className={`text-[10px] mt-0.5 flex items-center gap-1 ${
                        outbound ? "text-brand-off-white/70 justify-end" : "text-brand-grey justify-end"
                      }`}>
                        {outbound && m.sender_name && <span className="mr-auto">{m.sender_name}</span>}
                        <span className="tabular-nums">{timeFmt.format(new Date(m.sent_at))}</span>
                        {outbound && (
                          <span className={m.status === "read" ? "text-brand-yellow" : m.status === "failed" ? "text-red-300" : ""}>
                            {statusTick[m.status] ?? ""}
                          </span>
                        )}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* composer */}
      <div className="shrink-0 border-t border-brand-grey/10 bg-white
        px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {error && (
          <p className="font-body text-xs text-red-500 px-1 pb-1.5">{error}</p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={taRef}
            value={text}
            onChange={(e) => { setText(e.target.value); autoGrow(); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
            }}
            placeholder="Message"
            rows={1}
            enterKeyHint="send"
            className="flex-1 resize-none px-4 py-2.5 rounded-[22px] bg-brand-grey/[0.08] border border-transparent
              font-body text-[15px] text-brand-navy placeholder:text-brand-grey/50
              focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-burgundy/30
              transition-all"
          />
          <button
            onClick={send}
            disabled={!text.trim() || pending}
            className="w-10 h-10 rounded-full bg-brand-burgundy text-brand-off-white
              flex items-center justify-center shrink-0
              hover:bg-brand-burgundy/90 active:scale-95 transition-all
              disabled:opacity-40 disabled:pointer-events-none"
            aria-label="Send"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
