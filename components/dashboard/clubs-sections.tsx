"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedStats, { type Stat } from "@/components/dashboard/animated-stats";
import { ModuleSearchProvider } from "@/components/dashboard/module-search";

export interface ClubBreakdown {
  value: string;
  label: string;
  count: number;
}

const idrCompact = (n: number) =>
  `Rp ${Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n * 1000)}`;

export interface ClubTopRow {
  id: string;
  acronym: string;
  name: string;
  sub: string;
  count: number;
}

export default function ClubsSections({
  stats,
  finStats,
  courtsBreakdown,
  topEvents,
  topCourts,
  paidBreakdown,
  shareBreakdown,
  rentBreakdown,
  period,
  total,
  children,
  controls,
}: {
  stats: Stat[];
  finStats: Stat[];
  courtsBreakdown: ClubBreakdown[];
  topEvents: ClubTopRow[];
  topCourts: ClubTopRow[];
  paidBreakdown: ClubTopRow[];
  shareBreakdown: ClubTopRow[];
  rentBreakdown: ClubTopRow[];
  period: string;
  total: number;
  children: React.ReactNode;
  controls?: React.ReactNode;
}) {
  const [section, setSection] = useState<"records" | "analytics">("records");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Stat card -> filtered records view
  function onStat(key: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("page");
    p.delete("org");
    p.delete("flag");
    p.delete("courts");
    p.delete("events");
    if (key === "linked_org") p.set("flag", "linked_org");
    else if (key !== "total") p.set("flag", key);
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

  // Financial stat card -> records sorted by that metric
  function onFinStat(key: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("page");
    p.set("sort", `${key}_desc`);
    p.set("flag", "sales");
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  // Dashboard period scoper — reslices every stat/chart on this tab
  function onPeriod(v: string) {
    const p = new URLSearchParams(searchParams);
    if (v === "all") p.delete("period");
    else p.set("period", v);
    router.push(`${pathname}?${p.toString()}`);
  }

  // Bars card — stacked overview + drillable rows (events-sections pattern)
  const barsCard = (
    title: string,
    items: ClubBreakdown[],
    colorOf: (i: number) => string,
    param: string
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
            className={`h-full shrink-0 ${colorOf(i)}`}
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
            <span title={b.label}
              className="font-body text-xs text-brand-grey w-28 sm:w-32 shrink-0 truncate text-left">
              {b.label}
            </span>
            <div className="flex-1 h-2 bg-brand-grey/10 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${total ? (b.count / total) * 100 : 0}%` }}
                transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: [0.32, 0.72, 0, 1] }}
                className={`h-full rounded-full ${colorOf(i)}`}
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

  const topCard = (title: string, rows: ClubTopRow[], countLabel: string, money = false) =>
    rows.length > 0 && (
      <div className="bg-white rounded-2xl border border-brand-grey/10 p-5">
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <h3 className="font-body text-sm font-semibold text-brand-navy">
            {title}
          </h3>
          {money && (
            <span className="font-body text-xs text-brand-grey tabular-nums">
              {idrCompact(rows.reduce((s, r) => s + r.count, 0))}
            </span>
          )}
        </div>
        <div className="-mx-2 divide-y divide-brand-grey/[0.07]">
          {rows.map((r) => (
            <Link
              key={r.id}
              href={`/admin-panel/clubs/${r.id}`}
              className="flex items-center gap-3 px-2 py-2.5 rounded-lg
                hover:bg-brand-grey/[0.05] active:bg-brand-grey/[0.08]
                transition-colors group"
            >
              <span className="w-9 h-9 rounded-full bg-brand-burgundy/[0.08]
                flex items-center justify-center font-heading font-bold
                text-brand-burgundy shrink-0 px-1">
                <span className={`leading-none truncate ${r.acronym.length <= 3 ? "text-[10px]" : r.acronym.length <= 6 ? "text-[8px]" : "text-[7px]"}`}>
                  {r.acronym || "—"}
                </span>
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-body text-[13px] font-medium text-brand-navy truncate">
                  {r.name || r.acronym}
                </span>
                <span className="block font-body text-[11px] text-brand-grey truncate">
                  {r.sub}
                </span>
              </span>
              <span className="font-body text-xs text-brand-navy tabular-nums shrink-0">
                {money ? idrCompact(r.count) : `${r.count} ${countLabel}`}
              </span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                className="shrink-0 text-brand-grey/25 group-hover:text-brand-grey/50 transition-colors">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </Link>
          ))}
        </div>
      </div>
    );

  return (
    <ModuleSearchProvider>
    <div className="space-y-5">
      {/* Tabs + table controls on one row */}
      <div className="flex items-center gap-3">
        <div className="flex p-1 bg-brand-grey/[0.08] rounded-xl w-full sm:w-64 mx-auto sm:mx-0 shrink-0">
          {(["records", "analytics"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSection(s)}
              className={`flex-1 py-1.5 rounded-[10px] font-body text-[13px] capitalize
                transition-all active:scale-[0.98]
                ${section === s
                  ? "bg-white text-brand-navy shadow-sm font-medium"
                  : "text-brand-grey hover:text-brand-navy"
                }`}
            >
              {s}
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

            {/* Paid to clubs */}
            <section className="space-y-2.5">
              <h3 className="font-body text-[11px] font-medium uppercase tracking-wide text-brand-grey px-1">
                Paid to Clubs
              </h3>
              <AnimatedStats stats={finStats} onStatClick={onFinStat} />
              <div className="grid gap-4 lg:grid-cols-3">
                {topCard("Revenue share", shareBreakdown, "", true)}
                {topCard("Court rent", rentBreakdown, "", true)}
                {topCard("Paid to clubs", paidBreakdown, "", true)}
              </div>
            </section>

            {/* Activity */}
            <section className="space-y-2.5">
              <h3 className="font-body text-[11px] font-medium uppercase tracking-wide text-brand-grey px-1">
                Activity
              </h3>
              <div className="space-y-4">
                {courtsBreakdown.length > 0 &&
                  barsCard("By courts", courtsBreakdown, () => "bg-brand-green", "courts")}
                <div className="grid gap-4 lg:grid-cols-2">
                  {topCard("Most events", topEvents, "events")}
                  {topCard("Most courts", topCourts, "courts")}
                </div>
              </div>
            </section>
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
