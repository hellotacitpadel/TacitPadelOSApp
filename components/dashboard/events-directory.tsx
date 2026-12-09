"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";

export interface DirectoryEvent {
  id: string;
  title: string;
  status: string;
  scheduled_start: string | null;
  event_type: string | null;
  product_code: string | null;
  court_name: string | null;
  kind: "container" | "session" | "enrollment" | "standalone";
  children: number;
  students: number;
  icon_name: string | null;
  icon_color: string | null;
}

const TZ = "Asia/Jakarta"; // WIB — Tacit Padel operates in Jakarta

const statusColors: Record<string, string> = {
  confirmed: "bg-brand-green/10 text-brand-green",
  inbox: "bg-brand-grey/10 text-brand-grey",
  rearrange: "bg-brand-yellow/20 text-brand-burgundy",
  pending: "bg-brand-yellow/20 text-brand-burgundy",
  payment_processing: "bg-brand-navy/10 text-brand-navy",
  cancelled: "bg-red-500/10 text-red-600",
};

// Tacit product colors — row accent bars:
// navy = Player Academy, green = Coaching Academy, burgundy = Tacit core
// (lessons), grey = Community/Life Academy, yellow = brand accent (socials)
const productBars: Record<string, string> = {
  pa: "bg-brand-navy",
  ca: "bg-brand-green",
  la: "bg-brand-grey",
  pl: "bg-brand-burgundy",
  ol: "bg-brand-burgundy",
  hl: "bg-brand-burgundy",
  ts: "bg-brand-yellow",
  mt: "bg-brand-yellow",
  pc: "bg-brand-yellow",
  bc: "bg-brand-yellow",
  pf: "bg-brand-yellow",
};

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const dayLabelFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, weekday: "short", day: "numeric", month: "short",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});

function dayKeyOf(iso: string) {
  return dayKey.format(new Date(iso));
}
function sectionLabel(key: string) {
  const today = dayKey.format(new Date());
  const tomorrow = dayKey.format(new Date(Date.now() + 86400000));
  const yesterday = dayKey.format(new Date(Date.now() - 86400000));
  if (key === today) return "Today";
  if (key === tomorrow) return "Tomorrow";
  if (key === yesterday) return "Yesterday";
  return dayLabelFmt.format(new Date(`${key}T00:00:00+07:00`));
}

// Strip Notion artifacts: straight+curly quotes, "???" placeholders
const clean = (s: string) =>
  s.replace(/[“”"']/g, "").replace(/\s*\?\?\?/g, "").trim();

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.015 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function EventsDirectory({
  events,
}: {
  events: DirectoryEvent[];
}) {
  // iOS Calendar/Reminders-style date sections — grouped in the order
  // events arrive (sorted upstream), so "upcoming" shows Today first
  const sections = useMemo(() => {
    const map = new Map<string, DirectoryEvent[]>();
    for (const e of events) {
      const k = e.scheduled_start ? dayKeyOf(e.scheduled_start) : "unscheduled";
      const arr = map.get(k) ?? [];
      arr.push(e);
      map.set(k, arr);
    }
    return [...map.entries()];
  }, [events]);

  return (
    <motion.div variants={list} initial="hidden" animate="show">
      {sections.map(([key, items]) => (
        <div key={key}>
          {/* Sticky day header — iOS grouped list style */}
          <div
            className="sticky top-0 z-10 px-2 py-1.5
              bg-brand-off-white/90 backdrop-blur
              font-body text-xs font-semibold text-brand-grey uppercase tracking-wide"
          >
            {key === "unscheduled" ? "Unscheduled" : sectionLabel(key)}
          </div>
          <div className="bg-white rounded-2xl border border-brand-grey/10
            overflow-hidden divide-y divide-brand-grey/10">
            {items.map((e) => (
              <motion.div
                key={e.id}
                variants={row}
              >
              <Link
                href={`/admin-panel/events/${e.id}`}
                className="pl-0 pr-3 py-3 flex items-center gap-3
                  active:bg-brand-off-white transition-colors cursor-pointer block"
              >
                {/* Product color spine — flush with the card's left edge */}
                <span
                  className={`w-1 self-stretch rounded-r-full shrink-0 ${
                    e.product_code ? productBars[e.product_code] ?? "bg-brand-grey/20" : "bg-brand-grey/15"
                  }`}
                />
                {/* Notion page icon */}
                <div className="w-8 shrink-0 flex items-center justify-center">
                  <NotionIcon name={e.icon_name} color={e.icon_color} size={20} />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-body text-brand-navy font-medium truncate flex items-center gap-1.5">
                    {(e.kind === "session" || e.kind === "enrollment") && (
                      <span className="text-brand-grey/50 mr-0">↳</span>
                    )}
                    <span className="truncate">{clean(e.title)}</span>
                  </p>
                  <p className="font-body text-brand-grey text-[13px] truncate">
                    {[
                      e.scheduled_start && timeFmt.format(new Date(e.scheduled_start)),
                      e.court_name,
                      e.students > 0 && `${e.students} student${e.students === 1 ? "" : "s"}`,
                      e.children > 0 && `${e.children} item${e.children === 1 ? "" : "s"}`,
                    ].filter(Boolean).join(" · ") || (e.event_type?.replace(/_/g, " ") ?? "")}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                      statusColors[e.status] ?? statusColors.inbox
                    }`}
                  >
                    {e.status.replace(/_/g, " ")}
                  </span>
                  <svg
                    className="text-brand-grey/40"
                    width="16" height="16" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </div>
              </Link>
              </motion.div>
            ))}
          </div>
        </div>
      ))}
    </motion.div>
  );
}
