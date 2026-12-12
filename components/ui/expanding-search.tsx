"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useModuleSearch } from "@/components/dashboard/module-search";

const MAX_RECENTS = 5;

// Expanding search pill — magnifier → pill, debounced ?q= push, recents in localStorage
export default function ExpandingSearch({
  placeholder,
  storageKey,
  scope,
}: {
  placeholder: string;
  storageKey: string;
  scope?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const mod = useModuleSearch();
  const [localQuery, setLocalQuery] = useState(searchParams.get("q") ?? "");
  const query = mod ? mod.q : localQuery;
  const setQuery = (v: string) => (mod ? mod.setQ(v) : setLocalQuery(v));
  const [open, setOpen] = useState(!!searchParams.get("q"));
  const [focused, setFocused] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const lsKey = `recent-search:${storageKey}`;

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- post-hydration read from localStorage
      setRecents(JSON.parse(localStorage.getItem(lsKey) ?? "[]"));
    } catch { /* ignore */ }
  }, [lsKey]);

  const remember = (term: string) => {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...recents.filter((r) => r !== t)].slice(0, MAX_RECENTS);
    setRecents(next);
    localStorage.setItem(lsKey, JSON.stringify(next));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      // Sync ?q= without triggering a navigation — typing filters client-side
      const p = new URLSearchParams(searchParams);
      if (query) p.set("q", query);
      else p.delete("q");
      const url = `${pathname}${p.size ? `?${p.toString()}` : ""}`;
      if (mod) window.history.replaceState(null, "", url);
      else if (query !== (searchParams.get("q") ?? ""))
        router.replace(url, { scroll: false });
    }, 150);
    return () => clearTimeout(t);
  }, [query, pathname, router, searchParams, mod]);

  const showRecents = open && focused && !query && (recents.length > 0 || !!scope);

  return (
    <AnimatePresence initial={false} mode="wait">
      {open ? (
        <motion.div
          key="search-pill"
          initial={{ width: 36 }}
          animate={{ width: 230 }}
          exit={{ width: 36 }}
          transition={{ type: "spring", bounce: 0, duration: 0.35 }}
          className="relative h-9"
        >
          <div className="h-9 rounded-full bg-brand-grey/[0.08] flex items-center
            overflow-hidden pl-3 pr-1.5 focus-within:bg-white
            focus-within:ring-2 focus-within:ring-brand-burgundy/30">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12, delay: 0.08 }}
            className="flex items-center flex-1 min-w-0"
          >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            className="shrink-0 text-brand-grey/50">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              if (query) remember(query);
              else setOpen(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") { remember(query); inputRef.current?.blur(); }
              if (e.key === "Escape") { setQuery(""); setOpen(false); }
            }}
            placeholder={placeholder}
            aria-label={placeholder}
            autoFocus
            className="flex-1 min-w-0 bg-transparent px-2 font-body text-[13px] whitespace-nowrap
              text-brand-navy placeholder:text-brand-grey/50 focus:outline-none"
          />
          {query ? (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="shrink-0 w-5 h-5 mr-1.5 rounded-full bg-brand-grey/30
                text-white flex items-center justify-center
                hover:bg-brand-grey/45 transition-colors"
            >
              <svg width="8" height="8" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          ) : (
            <button
              onClick={() => setOpen(false)}
              aria-label="Close search"
              className="shrink-0 w-9 h-9 rounded-full text-brand-grey/60
                flex items-center justify-center hover:text-brand-navy"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
          </motion.div>
          </div>

          <AnimatePresence>
            {showRecents && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="absolute left-0 right-0 top-11 z-50 bg-white rounded-2xl
                  border border-brand-grey/15 shadow-xl py-1.5 overflow-hidden"
              >
                {scope && (
                  <p className="px-3.5 pt-2 pb-1 font-body text-[11px] text-brand-grey/60">
                    Searching {scope}
                  </p>
                )}
                {recents.length > 0 && (
                <div className="flex items-center justify-between px-3.5 py-1">
                  <p className="font-body text-[10px] font-semibold
                    text-brand-grey/60 uppercase tracking-wide">
                    Recent
                  </p>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { localStorage.removeItem(lsKey); setRecents([]); }}
                    className="font-body text-[10px] font-semibold text-brand-burgundy
                      uppercase tracking-wide hover:underline"
                  >
                    Clear
                  </button>
                </div>
                )}
                {recents.map((r) => (
                  <div
                    key={r}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2
                      font-body text-[13px] text-brand-navy text-left
                      hover:bg-brand-grey/[0.06] group"
                  >
                    <button
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => { setQuery(r); inputRef.current?.focus(); }}
                      className="flex-1 flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                        className="shrink-0 text-brand-grey/50">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v6l4 2" />
                      </svg>
                      <span className="truncate">{r}</span>
                    </button>
                    <button
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const next = recents.filter((x) => x !== r);
                        setRecents(next);
                        if (next.length) localStorage.setItem(lsKey, JSON.stringify(next));
                        else localStorage.removeItem(lsKey);
                      }}
                      aria-label={`Remove ${r}`}
                      className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center
                        text-brand-grey/40 hover:text-brand-navy hover:bg-brand-grey/10
                        opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      ) : (
        <motion.button
          key="search-icon"
          onClick={() => setOpen(true)}
          aria-label={placeholder}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.15 }}
          className="relative shrink-0 w-9 h-9 rounded-full border
            flex items-center justify-center transition-all active:scale-95
            bg-brand-navy/5 text-brand-navy border-brand-navy/10 hover:bg-brand-navy/10"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
