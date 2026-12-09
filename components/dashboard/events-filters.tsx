"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import FilterSheet from "@/components/dashboard/filter-sheet";
import EventsSort from "@/components/dashboard/events-sort";

const STATUSES = [
  "all",
  "inbox",
  "rearrange",
  "pending",
  "payment_processing",
  "confirmed",
  "cancelled",
] as const;

const FILTER_GROUPS = [
  {
    key: "kind",
    label: "Event Kind",
    options: [
      { value: "container", label: "Slot containers" },
      { value: "session", label: "Sessions" },
      { value: "enrollment", label: "Enrollments" },
      { value: "standalone", label: "Standalone" },
    ],
  },
  {
    key: "type",
    label: "Event Type",
    options: [
      { value: "private_lesson", label: "Private Lesson" },
      { value: "hybrid_lesson", label: "Hybrid Lesson" },
      { value: "clinic", label: "Clinic" },
      { value: "match_with_coach", label: "Match with Coach" },
      { value: "play_with_coach", label: "Play with Coach" },
      { value: "player_academy", label: "Player Academy" },
      { value: "coaches_academy", label: "Coaches Academy" },
      { value: "overseas_club", label: "Overseas Club" },
      { value: "promo", label: "Promo" },
    ],
  },
  {
    key: "code",
    label: "Product",
    options: [
      { value: "pl", label: "PL — Private Lesson" },
      { value: "hl", label: "HL — Hybrid Lesson" },
      { value: "pa", label: "PA — Player Academy" },
      { value: "ca", label: "CA — Coaches Academy" },
      { value: "pc", label: "PC — Play with Coach" },
      { value: "ts", label: "TS — Tacit Socials" },
      { value: "mt", label: "MT — Mini Tournaments" },
      { value: "bc", label: "BC — Beat the Coach" },
    ],
  },
  {
    key: "facility",
    label: "Facility",
    options: [
      { value: "tbc", label: "TBC" },
      { value: "on_court", label: "On Court" },
      { value: "classroom", label: "Classroom" },
      { value: "gym", label: "Gym" },
    ],
  },
];

export default function EventsFilters({
  status,
  q,
}: {
  status: string;
  q: string;
}) {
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
      p.delete("page");
      router.push(`${pathname}?${p.toString()}`);
    }, 350);
    return () => clearTimeout(t);
  }, [query, pathname, router, searchParams]);

  function setStatus(s: string) {
    const p = new URLSearchParams(searchParams);
    if (s === "all") p.delete("status");
    else p.set("status", s);
    p.delete("page");
    router.push(`${pathname}?${p.toString()}`);
  }

  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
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
            placeholder="Search"
            className="w-full pl-11 pr-10 py-2.5 rounded-xl bg-brand-grey/[0.08] border border-transparent
              font-body text-sm text-brand-navy placeholder:text-brand-grey/50
              focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-burgundy/30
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
        {/* Mobile: sort + filter sit beside the search field */}
        <div className="sm:hidden flex gap-2">
          <EventsSort />
          <FilterSheet groups={FILTER_GROUPS} />
        </div>
      </div>

      {/* Status chips — horizontally scrollable, controls pinned right */}
      <div className="flex items-start gap-2">
        <div className="flex-1 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x min-w-0">
        {STATUSES.map((s) => {
          const active = (s === "all" && !status) || s === status;
          return (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`relative snap-start shrink-0 px-4 py-2 min-h-[36px] rounded-full font-body text-[13px]
                capitalize border active:scale-95
                ${active
                  ? "text-brand-off-white border-transparent"
                  : "bg-white text-brand-navy/70 border-brand-grey/15 hover:border-brand-burgundy/40 transition-colors"
                }`}
            >
              {active && (
                <motion.span
                  layoutId="event-status-pill"
                  transition={{ type: "spring", damping: 30, stiffness: 400 }}
                  className="absolute inset-0 bg-brand-burgundy rounded-full shadow-sm"
                />
              )}
              <span className="relative z-10">{s.replace(/_/g, " ")}</span>
            </button>
          );
        })}
        </div>
        {/* Desktop: sort + filter pinned at the end of the chips row */}
        <div className="hidden sm:flex gap-2">
          <EventsSort />
          <FilterSheet groups={FILTER_GROUPS} />
        </div>
      </div>
    </div>
  );
}
