"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

const VIEWS = [
  { value: "active", label: "Active" },
  { value: "mine", label: "Mine" },
  { value: "inbox", label: "Inbox" },
  { value: "in_progress", label: "In progress" },
  { value: "review", label: "Review" },
  { value: "done", label: "Done" },
  { value: "all", label: "All" },
] as const;

export default function TasksFilters({ view, q }: { view: string; q: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(q);

  useEffect(() => {
    const t = setTimeout(() => {
      if (query === (searchParams.get("q") ?? "")) return;
      const p = new URLSearchParams(searchParams);
      if (query) p.set("q", query);
      else p.delete("q");
      router.push(`${pathname}?${p.toString()}`);
    }, 350);
    return () => clearTimeout(t);
  }, [query, pathname, router, searchParams]);

  function setView(v: string) {
    const p = new URLSearchParams(searchParams);
    if (v === "active") p.delete("view");
    else p.set("view", v);
    router.push(`${pathname}?${p.toString()}`);
  }

  const activeView = view || "active";

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <svg
          className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-grey/50"
          width="18" height="18" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.35-4.35" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tasks"
          className="w-full pl-11 pr-10 py-2.5 rounded-xl bg-white border border-brand-grey/10
            font-body text-sm text-brand-navy placeholder:text-brand-grey/50
            focus:outline-none focus:ring-2 focus:ring-brand-burgundy/30
            transition-all appearance-none [&::-webkit-search-cancel-button]:appearance-none"
        />
        <AnimatePresence>
          {query && (
            <motion.button
              initial={{ opacity: 0, scale: 0.5, y: "-50%" }}
              animate={{ opacity: 1, scale: 1, y: "-50%" }}
              exit={{ opacity: 0, scale: 0.5, y: "-50%" }}
              transition={{ type: "spring", damping: 20, stiffness: 400 }}
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 w-6 h-6
                rounded-full bg-brand-grey/25 text-brand-off-white
                flex items-center justify-center
                hover:bg-brand-grey/40 transition-colors"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
        {VIEWS.map((v) => {
          const active = activeView === v.value;
          return (
            <button
              key={v.value}
              onClick={() => setView(v.value)}
              className={`relative snap-start shrink-0 px-4 py-2 min-h-[36px] rounded-full font-body text-[13px]
                capitalize border active:scale-95
                ${active
                  ? "text-brand-off-white border-transparent"
                  : "bg-white text-brand-navy/70 border-brand-grey/15 hover:border-brand-burgundy/40 transition-colors"
                }`}
            >
              {active && (
                <motion.span
                  layoutId="tasks-view-pill"
                  transition={{ type: "spring", damping: 30, stiffness: 400 }}
                  className="absolute inset-0 bg-brand-burgundy rounded-full shadow-sm"
                />
              )}
              <span className="relative z-10">{v.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
