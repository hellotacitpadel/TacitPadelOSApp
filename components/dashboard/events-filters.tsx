"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import FilterSheet from "@/components/dashboard/filter-sheet";
import EventsSort from "@/components/dashboard/events-sort";

const FILTER_GROUPS = [
  {
    key: "filter",
    label: "Scheduled",
    options: [
      { value: "today", label: "Today" },
      { value: "week", label: "This week" },
      { value: "month", label: "This month" },
      { value: "upcoming", label: "All upcoming" },
    ],
  },
  {
    key: "status",
    label: "Status",
    multi: true,
    options: [
      { value: "inbox", label: "Inbox" },
      { value: "rearrange", label: "Rearrange" },
      { value: "pending", label: "Pending" },
      { value: "payment_processing", label: "Payment Processing" },
      { value: "confirmed", label: "Confirmed" },
      { value: "cancelled", label: "Cancelled" },
    ],
  },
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
    multi: true,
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
      { value: "padel_foundations", label: "Padel Foundations" },
      { value: "racquet_transition", label: "Racquet Transition Programmes" },
      { value: "childrens_programme", label: "Children's Programme" },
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
      { value: "pc", label: "PC — Play with Coach (legacy)" },
      { value: "pwc", label: "PWC — Play with Coach" },
      { value: "mwc", label: "MWC — Match with Coach" },
      { value: "ts", label: "TS — Tacit Socials" },
      { value: "mt", label: "MT — Mini Tournaments" },
      { value: "bc", label: "BC — Beat the Coach (legacy)" },
      { value: "btc", label: "BTC — Beat the Coach" },
      { value: "pf", label: "PF — Padel Foundations" },
      { value: "rtp", label: "RTP — Racquet Transition Programmes" },
      { value: "cp", label: "CP — Children's Programme" },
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

// Compact toolbar cluster: expanding search icon + sort + filter
export default function EventsFilters({ coaches = [] }: { coaches?: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [open, setOpen] = useState(!!searchParams.get("q"));
  const inputRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className="flex items-center gap-2">
      {/* Expanding search — Notion-style magnifier → pill */}
      <AnimatePresence initial={false} mode="wait">
        {open ? (
          <motion.div
            key="search-pill"
            initial={{ width: 36, opacity: 0 }}
            animate={{ width: 230, opacity: 1 }}
            exit={{ width: 36, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
            className="h-9 rounded-full bg-brand-grey/[0.08] flex items-center
              pl-3 pr-1.5 overflow-hidden focus-within:bg-white
              focus-within:ring-2 focus-within:ring-brand-burgundy/30"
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
              onBlur={() => { if (!query) setOpen(false); }}
              onKeyDown={(e) => {
                if (e.key === "Escape") { setQuery(""); setOpen(false); }
              }}
              placeholder="Search events"
              autoFocus
              className="flex-1 min-w-0 bg-transparent px-2 font-body text-[13px]
                text-brand-navy placeholder:text-brand-grey/50 focus:outline-none"
            />
            {query ? (
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="shrink-0 w-6 h-6 rounded-full bg-brand-grey/25
                  text-brand-off-white flex items-center justify-center
                  hover:bg-brand-grey/40 transition-colors"
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : (
              <button
                onClick={() => setOpen(false)}
                aria-label="Close search"
                className="shrink-0 w-6 h-6 rounded-full text-brand-grey/60
                  flex items-center justify-center hover:text-brand-navy"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </motion.div>
        ) : (
          <motion.button
            key="search-icon"
            onClick={() => setOpen(true)}
            aria-label="Search"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-9 h-9 rounded-full flex items-center justify-center border
              bg-brand-navy/5 text-brand-navy border-brand-navy/10
              hover:bg-brand-navy/10 transition-all active:scale-95"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
          </motion.button>
        )}
      </AnimatePresence>
      <EventsSort />
      <FilterSheet
        groups={[
          ...FILTER_GROUPS,
          ...(coaches.length
            ? [{
                key: "coach",
                label: "Coach",
                options: coaches.map((c) => ({ value: c, label: c })),
              }]
            : []),
        ]}
      />
    </div>
  );
}
