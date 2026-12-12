"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedStats, { type Stat } from "@/components/dashboard/animated-stats";
import { ModuleSearchProvider } from "@/components/dashboard/module-search";

export interface StatusBreakdown {
  status: string;
  count: number;
}

export interface PersonBar {
  value: string;
  label: string;
  count: number;
}

export interface PersonTopRow {
  id: string;
  label: string;
  sub: string;
  count: number;
}

const statusBarColors: Record<string, string> = {
  active: "bg-brand-green",
  inbox: "bg-brand-yellow",
  prospect: "bg-brand-navy",
  dormant: "bg-brand-grey/60",
  alumni: "bg-brand-navy/60",
  revisit: "bg-brand-yellow/60",
  blocked: "bg-red-500",
  archived: "bg-brand-grey/30",
};

const barPalette = [
  "bg-brand-green",
  "bg-brand-yellow",
  "bg-brand-navy",
  "bg-brand-burgundy",
  "bg-brand-grey/60",
];

export default function PeopleSections({
  stats,
  breakdown,
  typeBreakdown,
  eoiBreakdown,
  genderBreakdown,
  levelBreakdown,
  topEvents,
  topSales,
  period,
  total,
  children,
  controls,
  updates,
}: {
  stats: Stat[];
  breakdown: StatusBreakdown[];
  typeBreakdown: PersonBar[];
  eoiBreakdown: PersonBar[];
  genderBreakdown: PersonBar[];
  levelBreakdown: PersonBar[];
  topEvents: PersonTopRow[];
  topSales: PersonTopRow[];
  period: string;
  total: number;
  children: React.ReactNode;
  controls?: React.ReactNode;
  updates?: React.ReactNode;
}) {
  const [section, setSection] = useState<"records" | "analytics" | "updates">("records");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Stat card -> filtered records view
  function onStat(key: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("page");
    p.delete("status");
    p.delete("filter");
    if (key === "active" || key === "inbox") {
      p.set("status", key);
    } else if (key === "ai") {
      p.set("type", "AI");
    } else if (key !== "total") {
      p.set("filter", key);
    }
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  // Tap a breakdown row -> filtered records view
  function onSlice(param: string, value: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("page");
    p.set(param, value);
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  // Dashboard period scoper — reslices the whole tab to people added in the window
  function onPeriod(v: string) {
    const p = new URLSearchParams(searchParams);
    if (v === "all") p.delete("period");
    else p.set("period", v);
    router.push(`${pathname}?${p.toString()}`);
  }

  // Generic bars card — stacked overview + drillable rows
  const barsCard = (
    title: string,
    items: PersonBar[],
    param: string,
    colorOf: (b: PersonBar, i: number) => string
  ) => (
    <div className="bg-white rounded-2xl border border-brand-grey/10 p-5">
      <h3 className="font-body text-sm font-semibold text-brand-navy mb-4">
        {title}
      </h3>

      {/* Stacked overview — proportion at a glance */}
      <div className="flex h-2.5 rounded-full overflow-hidden mb-5 bg-brand-grey/10">
        {items.map((b, i) => (
          <motion.div
            key={b.value}
            initial={{ width: 0 }}
            animate={{ width: `${total ? (b.count / total) * 100 : 0}%` }}
            transition={{ duration: 0.6, delay: 0.05 + i * 0.03, ease: [0.32, 0.72, 0, 1] }}
            className={`h-full shrink-0 ${colorOf(b, i)}`}
          />
        ))}
      </div>

      <div className="-mx-2">
        {items.map((b, i) => (
          <button
            key={b.value}
            onClick={() => onSlice(param, b.value)}
            className="w-full flex items-center gap-3 px-2 py-2 rounded-lg
              hover:bg-brand-grey/[0.05] active:bg-brand-grey/[0.08]
              transition-colors group"
          >
            <span className="font-body text-xs text-brand-grey capitalize w-28 sm:w-32 shrink-0 truncate text-left">
              {b.label}
            </span>
            <div className="flex-1 h-2 bg-brand-grey/10 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${total ? (b.count / total) * 100 : 0}%` }}
                transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: [0.32, 0.72, 0, 1] }}
                className={`h-full rounded-full ${colorOf(b, i)}`}
              />
            </div>
            <span className="font-body text-xs text-brand-navy w-12 text-right tabular-nums shrink-0">
              {b.count}
            </span>
            <span className="font-body text-[11px] text-brand-grey/60 w-9 text-right tabular-nums shrink-0">
              {total ? Math.round((b.count / total) * 100) : 0}%
            </span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              className="shrink-0 text-brand-grey/25 group-hover:text-brand-grey/50 transition-colors">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );

  // Top-10 card — links to person detail pages
  const topCard = (title: string, rows: PersonTopRow[], countLabel: string) => (
    <div className="bg-white rounded-2xl border border-brand-grey/10 p-5">
      <h3 className="font-body text-sm font-semibold text-brand-navy mb-4">
        {title}
      </h3>
      <div className="-mx-2">
        {rows.map((r) => (
          <Link
            key={r.id}
            href={`/admin-panel/people/${r.id}`}
            className="flex items-center gap-3 px-2 py-2 rounded-lg
              hover:bg-brand-grey/[0.05] active:bg-brand-grey/[0.08]
              transition-colors group"
          >
            <span className="font-body text-xs text-brand-navy flex-1 min-w-0 truncate">
              {r.label}
            </span>
            <span className="font-body text-xs text-brand-navy tabular-nums shrink-0">
              {r.count} {countLabel}
            </span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              className="shrink-0 text-brand-grey/25 group-hover:text-brand-grey/50 transition-colors">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </Link>
        ))}
        {rows.length === 0 && (
          <p className="px-2 py-4 font-body text-xs text-brand-grey">No data.</p>
        )}
      </div>
    </div>
  );

  return (
    <ModuleSearchProvider>
    <div className="space-y-5">
      {/* iOS segmented control + table controls on one row */}
      <div className="flex items-center gap-3">
        <div className="flex p-1 bg-brand-grey/[0.08] rounded-xl w-full sm:w-[21rem] shrink-0 mx-auto sm:mx-0">
          {(["records", "analytics", "updates"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSection(s)}
              className={`flex-1 py-1.5 rounded-[10px] font-body text-[13px]
                transition-all active:scale-[0.98]
                ${section === s
                  ? "bg-white text-brand-navy shadow-sm font-medium"
                  : "text-brand-grey hover:text-brand-navy"
                }`}
            >
              {s === "updates" ? "Audit Log" : s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
        {controls && section === "records" && (
          <div className="hidden sm:flex items-center gap-2 ml-auto">
            {controls}
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {section === "analytics" ? (
          <motion.div
            key="analytics"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="space-y-5"
          >
            {/* Dashboard period scoper */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex p-1 bg-brand-grey/[0.08] rounded-xl overflow-x-auto">
                {[
                  { v: "all", l: "All time" },
                  { v: "today", l: "Today" },
                  { v: "week", l: "This week" },
                  { v: "month", l: "This month" },
                ].map((o) => (
                  <button
                    key={o.v}
                    onClick={() => onPeriod(o.v)}
                    className={`px-3 py-1.5 rounded-[10px] font-body text-[12px] whitespace-nowrap
                      transition-all active:scale-[0.98]
                      ${period === o.v
                        ? "bg-white text-brand-navy shadow-sm font-medium"
                        : "text-brand-grey hover:text-brand-navy"
                      }`}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
              <p className="font-body text-[11px] text-brand-grey/60">
                Tap a card or row to drill in
              </p>
            </div>

            {/* Overview */}
            <section className="space-y-2.5">
              <h3 className="font-body text-[11px] font-medium uppercase tracking-wide text-brand-grey px-1">
                Overview
              </h3>
              <AnimatedStats stats={stats} onStatClick={onStat} />
            </section>

            {/* Breakdown */}
            <section className="space-y-2.5">
              <h3 className="font-body text-[11px] font-medium uppercase tracking-wide text-brand-grey px-1">
                Breakdown
              </h3>
              <div className="space-y-4">
                {breakdown.length > 0 &&
                  barsCard(
                    "By status",
                    breakdown.map((b) => ({ value: b.status, label: b.status, count: b.count })),
                    "status",
                    (b) => statusBarColors[b.value] ?? "bg-brand-grey/40"
                  )}
                <div className="grid gap-4 lg:grid-cols-2">
                  {typeBreakdown.length > 0 &&
                    barsCard("By type", typeBreakdown, "type", (_b, i) => barPalette[i % barPalette.length])}
                  {eoiBreakdown.length > 0 &&
                    barsCard("By EOI", eoiBreakdown, "interest", (_b, i) => barPalette[i % barPalette.length])}
                  {genderBreakdown.length > 0 &&
                    barsCard("By gender", genderBreakdown, "gender", (_b, i) => barPalette[i % barPalette.length])}
                  {levelBreakdown.length > 0 &&
                    barsCard("By coach level", levelBreakdown, "level", (_b, i) => barPalette[i % barPalette.length])}
                </div>
              </div>
            </section>

            {/* Activity */}
            {(topEvents.length > 0 || topSales.length > 0) && (
              <section className="space-y-2.5">
                <h3 className="font-body text-[11px] font-medium uppercase tracking-wide text-brand-grey px-1">
                  Activity
                </h3>
                <div className="grid gap-4 lg:grid-cols-2">
                  {topEvents.length > 0 && topCard("Most events", topEvents, "events")}
                  {topSales.length > 0 && topCard("Most sales", topSales, "sales")}
                </div>
              </section>
            )}
          </motion.div>
        ) : section === "updates" ? (
          <motion.div
            key="updates"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          >
            {updates ?? (
              <p className="font-body text-sm text-brand-grey text-center py-10">No activity yet.</p>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="records"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="space-y-5"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </ModuleSearchProvider>
  );
}
