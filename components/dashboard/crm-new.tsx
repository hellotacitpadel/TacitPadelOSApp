"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { searchPeople, startConversation } from "@/app/admin-panel/(modules)/crm/actions";

interface PersonHit {
  id: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
}

export default function CrmNew({ iconOnly }: { iconOnly?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PersonHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [pending, start] = useTransition();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  useEffect(() => {
    const t = setTimeout(async () => {
      const query = q.trim();
      if (query.length < 2) { setResults([]); setSearching(false); return; }
      setSearching(true);
      const res = await searchPeople(query);
      setResults(res.people ?? []);
      setSearching(false);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  function start_(personId: string) {
    start(async () => {
      const res = await startConversation(personId);
      if (res.id) router.push(`/admin-panel/crm?c=${res.id}`);
    });
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="New conversation"
        className={iconOnly
          ? "w-9 h-9 rounded-full bg-brand-burgundy text-brand-off-white shrink-0 " +
            "flex items-center justify-center hover:bg-brand-burgundy/90 " +
            "active:scale-95 transition-all shadow-sm"
          : "px-4 py-2 min-h-[36px] rounded-full bg-brand-burgundy " +
            "font-body text-[13px] font-medium text-brand-off-white " +
            "hover:bg-brand-burgundy/90 active:scale-95 transition-all shadow-sm " +
            "flex items-center gap-1.5"}
      >
        {iconOnly ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 3a2.828 2.828 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
          </svg>
        ) : (
          <>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 z-50 w-72 bg-white rounded-2xl
              border border-brand-grey/15 shadow-xl shadow-brand-navy/10 p-2"
          >
            <input
              autoFocus
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find a person…"
              className="w-full px-3.5 py-2.5 rounded-xl bg-brand-grey/[0.08]
                font-body text-sm text-brand-navy placeholder:text-brand-grey/50
                focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-burgundy/30
                appearance-none [&::-webkit-search-cancel-button]:appearance-none"
            />
            <div className="mt-1.5 max-h-64 overflow-y-auto">
              {searching && (
                <p className="font-body text-xs text-brand-grey px-3.5 py-2">Searching…</p>
              )}
              {!searching && q.trim().length >= 2 && results.length === 0 && (
                <p className="font-body text-xs text-brand-grey px-3.5 py-2">
                  No people with a phone number match.
                </p>
              )}
              {results.map((p) => (
                <button
                  key={p.id}
                  onClick={() => start_(p.id)}
                  disabled={pending}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl
                    hover:bg-brand-grey/[0.06] active:bg-brand-grey/[0.08] transition-colors"
                >
                  <p className="font-body text-sm text-brand-navy">
                    {[p.first_name, p.last_name].filter(Boolean).join(" ")}
                  </p>
                  <p className="font-body text-xs text-brand-grey">{p.phone}</p>
                </button>
              ))}
              {q.trim().length < 2 && (
                <p className="font-body text-xs text-brand-grey/70 px-3.5 py-2">
                  Type a name or phone number — starts a WhatsApp thread.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
