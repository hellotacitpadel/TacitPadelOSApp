"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { Icon } from "./dashboard-shell";

export type AiMode = "sidebar" | "floating" | "full";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

interface ConvoRow {
  id: string;
  title: string | null;
  updated_at: string;
}

const SUGGESTIONS = [
  "What's in the system today?",
  "How many open conversations are there?",
  "Summarise what this admin panel tracks",
  "What can you help me with?",
];

const MIN_W = 320;
const MAX_W = 760;
const FLOAT_W = 400;
const FLOAT_H = 620;

function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3.6e6);
  if (h < 1) return "now";
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  if (d < 30) return `${Math.floor(d / 7)}w`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(iso));
}

function groupOf(iso: string) {
  const t = new Date(iso);
  const now = new Date();
  if (t.toDateString() === now.toDateString()) return "Today";
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (t.toDateString() === y.toDateString()) return "Yesterday";
  if (now.getTime() - t.getTime() < 30 * 864e5) return "Past 30 days";
  return "Older";
}

const GROUP_ORDER = ["Today", "Yesterday", "Past 30 days", "Older"];

export default function AiChat({
  open,
  onOpenChange,
  width,
  onWidthChange,
  mode,
  onModeChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  width: number;
  onWidthChange: (w: number) => void;
  mode: AiMode;
  onModeChange: (m: AiMode) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const reduce = useReducedMotion();
  const fabControls = useAnimationControls();
  const fabDragged = useRef(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [convoId, setConvoId] = useState<string | null>(null);
  const [history, setHistory] = useState<ConvoRow[]>([]);
  const [panel, setPanel] = useState<null | "history" | "menu">(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [floatPos, setFloatPos] = useState<{ left: number; top: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const dragX = useRef({ startX: 0, startW: 0 });
  const dragPos = useRef({ startX: 0, startY: 0, startL: 0, startT: 0 });
  const supabase = useRef(createClient()).current;

  useEffect(() => setMounted(true), []);

  // ⌘J toggles · ⌘⇧; new chat · Esc closes (panel first, then drawer)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === ";") {
        e.preventDefault();
        newChat();
        onOpenChange(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape") {
        if (panel) setPanel(null);
        else if (open) onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onOpenChange, panel]);

  // lock body scroll while the mobile sheet / full mode is open
  useEffect(() => {
    if (!open) return;
    const lockMobileSheet = window.innerWidth < 1024;
    const lockFull = window.innerWidth >= 1024 && mode === "full";
    if (!lockMobileSheet && !lockFull) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, mode]);

  // close dropdowns on outside click
  useEffect(() => {
    if (!panel) return;
    function onDown(e: MouseEvent) {
      if (!headerRef.current?.contains(e.target as Node)) setPanel(null);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [panel]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const refreshHistory = useCallback(async () => {
    const { data } = await supabase
      .from("ai_conversations")
      .select("id, title, updated_at")
      .order("updated_at", { ascending: false })
      .limit(60);
    if (data) setHistory(data as ConvoRow[]);
  }, [supabase]);

  useEffect(() => {
    if (open) refreshHistory();
  }, [open, refreshHistory]);

  function newChat() {
    setMessages([]);
    setConvoId(null);
    setPanel(null);
  }

  async function loadConvo(id: string) {
    const { data } = await supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    setMessages(
      ((data ?? []) as { role: string; content: string }[]).map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.content,
      }))
    );
    setConvoId(id);
    setPanel(null);
  }

  async function deleteConvo(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    await supabase.from("ai_conversations").delete().eq("id", id);
    if (id === convoId) newChat();
    refreshHistory();
  }

  // ---- sidebar resize (left-edge drag) ----
  function startResize(e: React.PointerEvent) {
    e.preventDefault();
    dragX.current = { startX: e.clientX, startW: width };
    setResizing(true);
    let latest = width;
    const onMove = (ev: PointerEvent) => {
      latest = Math.min(
        MAX_W,
        Math.max(MIN_W, dragX.current.startW + (dragX.current.startX - ev.clientX))
      );
      onWidthChange(latest);
    };
    const onUp = () => {
      setResizing(false);
      try {
        localStorage.setItem("ai-chat-width", String(latest));
      } catch { /* ignore */ }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // ---- floating window drag (header) ----
  function startFloatDrag(e: React.PointerEvent) {
    if (mode !== "floating") return;
    const el = (e.currentTarget as HTMLElement).closest("[data-ai-window]");
    if (!el) return;
    const r = el.getBoundingClientRect();
    dragPos.current = { startX: e.clientX, startY: e.clientY, startL: r.left, startT: r.top };
    const onMove = (ev: PointerEvent) => {
      const left = Math.min(
        window.innerWidth - r.width - 8,
        Math.max(8, dragPos.current.startL + (ev.clientX - dragPos.current.startX))
      );
      const top = Math.min(
        window.innerHeight - 80,
        Math.max(8, dragPos.current.startT + (ev.clientY - dragPos.current.startY))
      );
      setFloatPos({ left, top });
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  async function send(raw?: string) {
    const content = (raw ?? input).trim();
    if (!content || busy) return;
    setInput("");
    setPanel(null);
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages([...next, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, conversationId: convoId }),
      });
      const cid = res.headers.get("x-conversation-id");
      if (cid && cid !== convoId) setConvoId(cid);
      if (!res.ok || !res.body) {
        const detail = res.ok ? "" : await res.text().catch(() => "");
        throw new Error(detail || `Request failed (${res.status})`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const snapshot = acc;
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: snapshot };
          return copy;
        });
      }
      if (!acc)
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: "…no response." };
          return copy;
        });
      refreshHistory();
    } catch (e) {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = {
          role: "assistant",
          content: `Something went wrong — ${e instanceof Error ? e.message : "try again."}`,
        };
        return copy;
      });
    } finally {
      setBusy(false);
    }
  }

  const currentTitle =
    history.find((c) => c.id === convoId)?.title ??
    (messages.find((m) => m.role === "user")?.content.slice(0, 50) || "New AI chat");

  const header = (
    <div
      ref={headerRef}
      onPointerDown={startFloatDrag}
      className={`shrink-0 px-4 pt-2 pb-2.5 lg:pt-3 lg:pb-3 border-b border-brand-grey/10 relative
        ${mode === "floating" ? "cursor-grab active:cursor-grabbing select-none" : ""}`}
    >
      {/* mobile grabber — iOS sheet handle */}
      <div className="lg:hidden w-9 h-[5px] rounded-full bg-brand-grey/30 mx-auto mt-0.5 mb-2" />
      <div className="relative flex items-center gap-1.5">
        <img src="/images/assistant-mark.png" alt="" className="w-7 h-7 object-contain shrink-0" />

        {/* title → history dropdown (centered like an iOS nav bar on mobile) */}
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setPanel((p) => (p === "history" ? null : "history"))}
          className="absolute left-1/2 -translate-x-1/2 lg:static lg:translate-x-0
            flex items-center gap-1 max-w-[52%] lg:max-w-none min-w-0
            px-1.5 py-1 rounded-lg
            font-body text-[16px] lg:text-[15px] font-semibold text-brand-navy
            hover:bg-brand-grey/[0.07] transition-colors"
        >
          <span className="truncate">{currentTitle}</span>
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={`shrink-0 text-brand-grey transition-transform ${panel === "history" ? "rotate-180" : ""}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <div className="flex-1" />

        {/* new chat */}
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={newChat}
          aria-label="New chat"
          title="Start new chat (⌘⇧;)"
          className="w-9 h-9 lg:w-8 lg:h-8 rounded-full flex items-center justify-center
            text-brand-grey hover:text-brand-navy hover:bg-brand-grey/[0.07]
            active:scale-95 transition-all"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>

        {/* position menu — desktop only */}
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setPanel((p) => (p === "menu" ? null : "menu"))}
          aria-label="Chat options"
          title="Chat options"
          className="hidden lg:flex w-8 h-8 rounded-full items-center justify-center
            text-brand-grey hover:text-brand-navy hover:bg-brand-grey/[0.07]
            active:scale-95 transition-all"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
          </svg>
        </button>

        {/* hide — » on desktop, ✕ on mobile */}
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onOpenChange(false)}
          aria-label="Hide chat"
          title="Hide chat (⌘J)"
          className="hidden lg:flex w-8 h-8 rounded-full items-center justify-center
            text-brand-grey hover:text-brand-navy hover:bg-brand-grey/[0.07]
            active:scale-95 transition-all"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 6l6 6-6 6M5 6l6 6-6 6" />
          </svg>
        </button>
        <button
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onOpenChange(false)}
          aria-label="Close assistant"
          className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center
            text-brand-grey hover:text-brand-navy hover:bg-brand-grey/[0.07] active:scale-95 transition-all"
        >
          <Icon name="close" className="w-4 h-4" />
        </button>
      </div>

      {/* history dropdown */}
      <AnimatePresence>
        {panel === "history" && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute left-3 right-3 top-full mt-1 z-20 bg-white rounded-2xl
              border border-brand-grey/15 shadow-xl shadow-brand-navy/10
              max-h-[320px] overflow-y-auto overscroll-contain py-1.5"
          >
            {history.length === 0 && (
              <p className="px-4 py-3 font-body text-[13px] text-brand-grey">
                No past chats yet.
              </p>
            )}
            {GROUP_ORDER.map((g) => {
              const rows = history.filter((c) => groupOf(c.updated_at) === g);
              if (!rows.length) return null;
              return (
                <div key={g}>
                  <p className="px-4 pt-2.5 pb-1 font-body text-[10px] font-semibold
                    uppercase tracking-wider text-brand-grey/60">
                    {g}
                  </p>
                  {rows.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => loadConvo(c.id)}
                      className={`w-full text-left px-4 py-2 flex items-center gap-2.5 group
                        hover:bg-brand-grey/[0.06] transition-colors
                        ${c.id === convoId ? "bg-brand-burgundy/[0.06]" : ""}`}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                        className="text-brand-grey/60 shrink-0">
                        <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                      </svg>
                      <span className="flex-1 min-w-0 font-body text-[13px] text-brand-navy truncate">
                        {c.title ?? "Untitled chat"}
                      </span>
                      <span className="font-body text-[11px] text-brand-grey/60 shrink-0 tabular-nums">
                        {relTime(c.updated_at)}
                      </span>
                      <span
                        role="button"
                        aria-label="Delete chat"
                        onClick={(e) => deleteConvo(e, c.id)}
                        className="w-6 h-6 rounded-md hidden group-hover:flex items-center justify-center
                          text-brand-grey/50 hover:text-red-500 hover:bg-red-50 transition-colors"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <path d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                        </svg>
                      </span>
                    </button>
                  ))}
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* position menu (desktop) */}
      <AnimatePresence>
        {panel === "menu" && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-3 top-full mt-1 z-20 w-48 bg-white rounded-2xl
              border border-brand-grey/15 shadow-xl shadow-brand-navy/10 py-1.5"
          >
            {(
              [
                { value: "sidebar", label: "Sidebar", icon: "M15 4h5v16h-5M3 4h12v16H3z" },
                { value: "floating", label: "Floating", icon: "M5 8h14v12H5zM5 8a2 2 0 012-2h10a2 2 0 012 2M9 11h6" },
                { value: "full", label: "Full screen", icon: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" },
              ] as { value: AiMode; label: string; icon: string }[]
            ).map((m) => (
              <button
                key={m.value}
                onClick={() => {
                  onModeChange(m.value);
                  setPanel(null);
                }}
                className="w-full text-left px-4 py-2 flex items-center gap-2.5
                  hover:bg-brand-grey/[0.06] transition-colors"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                  className="text-brand-grey shrink-0">
                  <path d={m.icon} />
                </svg>
                <span className="flex-1 font-body text-[13px] text-brand-navy">{m.label}</span>
                {mode === m.value && (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                    className="text-brand-burgundy">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  const body = (
    <>
      {/* messages */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", damping: 15 }}
              className="w-14 h-14 rounded-2xl bg-brand-burgundy
                flex items-center justify-center mb-4 overflow-hidden"
            >
              <img src="/images/assistant-mark.png" alt="" className="w-9 h-9 object-contain" />
            </motion.div>
            <p className="font-heading text-brand-navy text-lg">How can I help?</p>
            <p className="font-body text-sm text-brand-grey mt-1 mb-5">
              Ask about events, people, sales, or the inbox.
            </p>
            <div className="w-full max-w-xs space-y-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="w-full text-left px-4 py-2.5 rounded-2xl bg-brand-grey/[0.07]
                    font-body text-[13px] text-brand-navy
                    hover:bg-brand-grey/[0.12] active:scale-[0.98] transition-all"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-[18px] font-body text-[16px] lg:text-[14px] leading-relaxed
                    ${m.role === "user"
                      ? "bg-brand-burgundy text-brand-off-white rounded-br-[6px]"
                      : "bg-brand-grey/[0.08] text-brand-navy rounded-bl-[6px]"
                    }`}
                >
                  <p className="whitespace-pre-wrap break-words">
                    {m.content || (busy && i === messages.length - 1 ? "…" : "")}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* composer */}
      <div className="shrink-0 border-t border-brand-grey/10 bg-white
        px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); send(); }
            }}
            placeholder="Ask anything…"
            enterKeyHint="send"
            disabled={busy}
            autoComplete="off"
            className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-brand-grey/[0.08] border border-transparent
              font-body text-[16px] lg:text-[15px] text-brand-navy placeholder:text-brand-grey/50
              focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-burgundy/30
              transition-all disabled:opacity-60"
          />
          <button
            onClick={() => send()}
            disabled={!input.trim() || busy}
            className="w-10 h-10 rounded-full bg-brand-burgundy text-brand-off-white
              flex items-center justify-center shrink-0
              hover:bg-brand-burgundy/90 active:scale-95 transition-all
              disabled:opacity-40 disabled:pointer-events-none"
            aria-label="Send"
          >
            {busy ? (
              <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </>
  );

  const chat = (
    <div className="flex flex-col h-full min-h-0">
      {header}
      {body}
    </div>
  );

  if (!mounted) return null;
  return createPortal(
    <>
      {/* mobile backdrop */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="ai-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-[68] bg-black/40 backdrop-blur-sm"
            onClick={() => onOpenChange(false)}
          />
        )}
      </AnimatePresence>

      {/* full-mode backdrop (desktop) */}
      <AnimatePresence>
        {open && mode === "full" && (
          <motion.div
            key="ai-full-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="hidden lg:block fixed inset-0 z-[68] bg-black/40 backdrop-blur-sm"
            onClick={() => onOpenChange(false)}
          />
        )}
      </AnimatePresence>

      {/* mobile bottom sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="ai-sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onOpenChange(false);
            }}
            className="lg:hidden fixed inset-x-0 bottom-0 z-[70] h-[92dvh]
              bg-white rounded-t-[28px] shadow-2xl overflow-hidden flex flex-col"
          >
            {chat}
          </motion.div>
        )}
      </AnimatePresence>

      {/* desktop: sidebar drawer */}
      <AnimatePresence>
        {open && mode === "sidebar" && (
          <motion.div
            key="ai-drawer"
            data-ai-window
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}
            style={{ width }}
            className="hidden lg:flex fixed right-0 top-0 z-[70] h-dvh
              bg-white border-l border-brand-grey/15 shadow-[-8px_0_30px_rgba(0,0,0,0.08)]
              flex-col"
          >
            <div
              onPointerDown={startResize}
              className={`absolute left-0 top-0 bottom-0 w-[5px] cursor-ew-resize z-10
                transition-colors ${resizing ? "bg-brand-burgundy/50" : "hover:bg-brand-burgundy/30"}`}
              title="Drag to resize"
            />
            {chat}
          </motion.div>
        )}
      </AnimatePresence>

      {/* desktop: floating window */}
      <AnimatePresence>
        {open && mode === "floating" && (
          <motion.div
            key="ai-float"
            data-ai-window
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            style={
              floatPos
                ? { left: floatPos.left, top: floatPos.top, width: FLOAT_W, height: `min(${FLOAT_H}px, 82dvh)` }
                : { right: 24, bottom: 24, width: FLOAT_W, height: `min(${FLOAT_H}px, 82dvh)` }
            }
            className="hidden lg:flex fixed z-[70] bg-white rounded-2xl
              border border-brand-grey/15 shadow-2xl shadow-brand-navy/15
              overflow-hidden flex-col"
          >
            {chat}
          </motion.div>
        )}
      </AnimatePresence>

      {/* desktop: full screen */}
      <AnimatePresence>
        {open && mode === "full" && (
          <motion.div
            key="ai-full"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="hidden lg:flex fixed inset-4 z-[70] bg-white rounded-3xl
              border border-brand-grey/15 shadow-2xl overflow-hidden flex-col"
          >
            {chat}
          </motion.div>
        )}
      </AnimatePresence>

      {/* FAB — hidden while open; draggable, snaps to the nearest side edge */}
      <AnimatePresence>
        {!open && (
          <motion.div
            key="ai-fab-wrap"
            drag
            dragMomentum={false}
            dragElastic={0.1}
            dragConstraints={{
              left: -(window.innerWidth - 84),
              right: 0,
              top: -(window.innerHeight - 160),
              bottom: 0,
            }}
            animate={fabControls}
            onDragStart={() => { fabDragged.current = true; }}
            onDragEnd={(e) => {
              const r = (e.target as HTMLElement).getBoundingClientRect();
              const vw = window.innerWidth;
              const margin = vw >= 1024 ? 24 : 16;
              const fabW = 52;
              const baseLeft = vw - margin - fabW;
              const centerX = r.left + r.width / 2;
              const snapX = centerX < vw / 2 ? margin - baseLeft : 0;
              fabControls.start({
                x: snapX,
                transition: reduce
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 400, damping: 28 },
              });
              navigator.vibrate?.(10);
              setTimeout(() => { fabDragged.current = false; }, 0);
            }}
            className="fixed z-[71] right-4 lg:right-6
              bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6"
          >
            <motion.button
              key="ai-fab"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
              onClick={() => {
                if (fabDragged.current) return;
                onOpenChange(true);
              }}
              whileTap={{ scale: 0.9 }}
              whileDrag={{ scale: 1.05 }}
              aria-label="Open AI assistant"
              title="AI assistant (⌘J)"
              className="w-[52px] h-[52px] rounded-full flex items-center justify-center
                bg-brand-burgundy shadow-lg shadow-brand-burgundy/30 overflow-hidden
                cursor-grab active:cursor-grabbing"
            >
              <img src="/images/assistant-mark.png" alt="" className="w-8 h-8 object-contain pointer-events-none" draggable={false} />
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body
  );
}
