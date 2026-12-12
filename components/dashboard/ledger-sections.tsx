"use client";

import { useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedStats, { type Stat } from "@/components/dashboard/animated-stats";
import { ModuleSearchProvider } from "@/components/dashboard/module-search";

export interface Breakdown {
  label: string;
  count: number;
}

const statusBarColors: Record<string, string> = {
  paid: "bg-brand-green",
  reconciled: "bg-brand-navy",
  unpaid: "bg-red-500",
  deferred: "bg-brand-yellow",
};

const directionBarColors: Record<string, string> = {
  incoming: "bg-brand-green",
  outgoing: "bg-red-500",
};

const typeBarColors: Record<string, string> = {
  transaction: "bg-brand-navy",
  forecast: "bg-brand-yellow",
  container: "bg-brand-grey/60",
};

export interface MonthPoint {
  key: string;   // YYYY-MM
  label: string; // "Dec"
  sub: string;   // "'26"
  count: number; // absolute money movement, thousands IDR
  parts: { label: string; count: number }[]; // incoming/outgoing stack
}

const idrCompact = (n: number) =>
  `Rp ${Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n * 1000)}`;

export default function LedgerSections({
  stats,
  statusBreakdown,
  directionBreakdown,
  typeBreakdown,
  categoryBreakdown,
  moneyBreakdown,
  moneyTotal,
  monthSeries,
  period,
  total,
  updates,
  children,
  controls,
}: {
  stats: Stat[];
  statusBreakdown: Breakdown[];
  directionBreakdown: Breakdown[];
  typeBreakdown: Breakdown[];
  categoryBreakdown: Breakdown[];
  moneyBreakdown: Breakdown[];
  moneyTotal: number;
  monthSeries: MonthPoint[];
  period: string;
  total: number;
  updates?: React.ReactNode;
  children: React.ReactNode;
  controls?: React.ReactNode;
}) {
  const [section, setSection] = useState<"records" | "analytics" | "updates">("records");
  const [monthTip, setMonthTip] = useState<{ m: MonthPoint; x: number } | null>(null);
  const monthChartRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Stat card -> filtered records view
  function onStat(key: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("page");
    p.delete("status");
    p.delete("direction");
    p.delete("filter");
    if (["paid", "reconciled", "unpaid", "deferred"].includes(key)) {
      p.set("status", key);
      if (period !== "all") p.set("filter", period);
    } else if (["incoming", "outgoing"].includes(key)) {
      p.set("direction", key);
      if (period !== "all") p.set("filter", period);
    } else if (key === "month") {
      p.set("filter", "month");
    }
    p.delete("period");
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  // Tap a breakdown row -> filtered records view (carries the active period)
  function onSlice(param: string, value: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("page");
    p.delete("period");
    p.set(param, value);
    if (period !== "all") p.set("filter", period);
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

  const breakdownCard = (
    title: string,
    items: Breakdown[],
    colorOf: (l: string) => string,
    param: string,
    fmt: (n: number) => string = String,
    denom: number = total,
  ) => (
    <div className="bg-white rounded-2xl border border-brand-grey/10 p-5">
      <h3 className="font-body text-sm font-semibold text-brand-navy mb-4">
        {title}
      </h3>

      {/* Stacked overview — proportion at a glance */}
      <div className="flex h-2.5 rounded-full overflow-hidden mb-5 bg-brand-grey/10">
        {items.map((b, i) => (
          <motion.div
            key={b.label}
            initial={{ width: 0 }}
            animate={{ width: `${denom ? (b.count / denom) * 100 : 0}%` }}
            transition={{ duration: 0.6, delay: 0.05 + i * 0.03, ease: [0.32, 0.72, 0, 1] }}
            className={`h-full shrink-0 ${colorOf(b.label)}`}
          />
        ))}
      </div>

      <div className="-mx-2">
        {items.map((b, i) => (
          <button
            key={b.label}
            onClick={() => onSlice(param, b.label)}
            className="w-full flex items-center gap-3 px-2 py-2 rounded-lg
              hover:bg-brand-grey/[0.05] active:bg-brand-grey/[0.08]
              transition-colors group"
          >
            <span title={b.label.replace(/_/g, " ")}
              className="font-body text-xs text-brand-grey capitalize w-28 sm:w-32 shrink-0 truncate text-left">
              {b.label.replace(/_/g, " ")}
            </span>
            <div className="flex-1 h-2 bg-brand-grey/10 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${denom ? (b.count / denom) * 100 : 0}%` }}
                transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: [0.32, 0.72, 0, 1] }}
                className={`h-full rounded-full ${colorOf(b.label)}`}
              />
            </div>
            <span className="font-body text-xs text-brand-navy w-24 text-right tabular-nums shrink-0">
              {fmt(b.count)}
            </span>
            <span className="font-body text-[11px] text-brand-grey/60 w-9 text-right tabular-nums shrink-0">
              {denom ? Math.round((b.count / denom) * 100) : 0}%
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

  // Column chart — money movement per month, stacked by direction, hover + tap
  const maxMonth = Math.max(1, ...monthSeries.map((m) => m.count));
  const monthChartCard = monthSeries.length > 0 && (
    <div ref={monthChartRef} className="relative bg-white rounded-2xl border border-brand-grey/10 p-5">
      <h3 className="font-body text-sm font-semibold text-brand-navy mb-5">Money by month</h3>

      {/* Card-level tooltip — sits outside the scroll container so it never clips */}
      {monthTip && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2"
          style={{ left: monthTip.x, top: 52 }}
        >
          <div className="bg-brand-navy text-white rounded-lg px-2.5 py-1.5 shadow-lg whitespace-nowrap">
            <p className="font-body text-[11px] font-medium">
              {monthTip.m.label}<span className="text-white/60">{monthTip.m.sub}</span>
              <span className="text-white/60"> · {idrCompact(monthTip.m.count)}</span>
            </p>
            <div className="mt-1 space-y-0.5">
              {monthTip.m.parts.map((p) => (
                <p key={p.label} className="font-body text-[10px] text-white/80 flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${directionBarColors[p.label] ?? "bg-brand-grey"}`} />
                  <span className="capitalize">{p.label.replace(/_/g, " ")}</span>
                  <span className="text-white/60 ml-auto pl-3 tabular-nums">{idrCompact(p.count)}</span>
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="overflow-x-auto -mx-1 px-1">
        <div className="flex items-stretch gap-1 h-40 min-w-max sm:min-w-0">
          {monthSeries.map((m, i) => (
            <button
              key={m.key}
              onClick={() => onSlice("month", m.key)}
              onMouseEnter={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const card = monthChartRef.current?.getBoundingClientRect();
                if (!card) return;
                const x = Math.min(
                  Math.max(r.left - card.left + r.width / 2, 96),
                  card.width - 96
                );
                setMonthTip({ m, x });
              }}
              onMouseLeave={() => setMonthTip(null)}
              className="relative flex-1 min-w-9 flex flex-col items-center justify-end gap-1 group"
            >
              <span className="font-body text-[10px] text-brand-navy tabular-nums whitespace-nowrap">
                {idrCompact(m.count)}
              </span>
              <div className="w-full max-w-9 h-28 flex items-end">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${(m.count / maxMonth) * 100}%` }}
                  transition={{ duration: 0.5, delay: 0.1 + i * 0.03, ease: [0.32, 0.72, 0, 1] }}
                  className={`w-full rounded-t-md overflow-hidden flex flex-col gap-px
                    transition-[filter]
                    ${monthTip?.m.key === m.key ? "brightness-110" : "group-hover:brightness-110"}`}
                >
                  {m.parts.map((p) => (
                    <div
                      key={p.label}
                      style={{ height: `${(p.count / m.count) * 100}%` }}
                      className={`w-full shrink-0 ${directionBarColors[p.label] ?? "bg-brand-navy/70"}`}
                    />
                  ))}
                </motion.div>
              </div>
              <span className="font-body text-[10px] text-brand-grey whitespace-nowrap">
                {m.label}<span className="text-brand-grey/50">{m.sub}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <ModuleSearchProvider>
    <div className="space-y-5">
      {/* Tabs + table controls on one row */}
      <div className="flex items-center gap-3">
        <div className="flex p-1 bg-brand-grey/[0.08] rounded-xl w-full sm:w-[21rem] mx-auto sm:mx-0 shrink-0">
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
              <div className="space-y-4">
                <AnimatedStats stats={stats} onStatClick={onStat} />
                {monthChartCard}
                {moneyBreakdown.length > 0 &&
                  breakdownCard(
                    "Money movement",
                    moneyBreakdown,
                    (l) => directionBarColors[l] ?? "bg-brand-grey/40",
                    "direction",
                    idrCompact,
                    moneyTotal,
                  )}
              </div>
            </section>

            {/* Breakdown */}
            <section className="space-y-2.5">
              <h3 className="font-body text-[11px] font-medium uppercase tracking-wide text-brand-grey px-1">
                Breakdown
              </h3>
              <div className="space-y-4">
                {breakdownCard("By payment status", statusBreakdown, (l) => statusBarColors[l] ?? "bg-brand-grey/40", "status")}
                <div className="grid gap-4 lg:grid-cols-2">
                  {directionBreakdown.length > 0 &&
                    breakdownCard("By direction", directionBreakdown, (l) => directionBarColors[l] ?? "bg-brand-grey/40", "direction")}
                  {typeBreakdown.length > 0 &&
                    breakdownCard("By record type", typeBreakdown, (l) => typeBarColors[l] ?? "bg-brand-navy/70", "rectype")}
                </div>
                {categoryBreakdown.length > 0 &&
                  breakdownCard("By budget category", categoryBreakdown, () => "bg-brand-burgundy", "category")}
              </div>
            </section>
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
