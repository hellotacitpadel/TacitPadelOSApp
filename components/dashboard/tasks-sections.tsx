"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedStats, { type Stat } from "@/components/dashboard/animated-stats";
import { ModuleSearchProvider } from "@/components/dashboard/module-search";

export interface Breakdown {
  label: string;
  count: number;
}

const statusBarColors: Record<string, string> = {
  inbox: "bg-brand-grey/50",
  not_started: "bg-brand-grey/40",
  awaiting: "bg-brand-yellow",
  paused: "bg-brand-yellow",
  parked: "bg-brand-grey/30",
  in_progress: "bg-brand-navy",
  review: "bg-brand-navy/70",
  done: "bg-brand-green",
  cancelled: "bg-red-400",
  failed: "bg-red-500",
};
const typeBarColors: Record<string, string> = {
  task: "bg-brand-navy",
  sub_task: "bg-brand-navy/60",
  change_request: "bg-brand-burgundy",
  ops_shift: "bg-brand-green",
};
const priorityBarColors: Record<string, string> = {
  high: "bg-red-500",
  medium: "bg-brand-yellow",
  low: "bg-brand-grey/50",
  none: "bg-brand-grey/25",
};

export default function TasksSections({
  stats,
  statusBreakdown,
  typeBreakdown,
  priorityBreakdown,
  groupBreakdown,
  total,
  children,
  controls,
  updates,
}: {
  stats: Stat[];
  statusBreakdown: Breakdown[];
  typeBreakdown: Breakdown[];
  priorityBreakdown: Breakdown[];
  groupBreakdown: Breakdown[];
  total: number;
  children: React.ReactNode;
  controls?: React.ReactNode;
  updates?: React.ReactNode;
}) {
  const [section, setSection] = useState<"records" | "analytics" | "updates">("records");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onStat(key: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("view");
    if (["mine", "overdue"].includes(key)) p.set("view", key);
    else if (["in_progress", "done", "inbox", "review"].includes(key)) p.set("view", key);
    else if (key === "all") p.set("view", "all");
    // "total"/"active" → default view
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  // Tap a breakdown row -> filtered records view
  function onSlice(param: string, value: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("view");
    p.set(param, value);
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  const breakdownCard = (
    title: string,
    items: Breakdown[],
    colorOf: (l: string) => string,
    param: string
  ) => (
    <div className="bg-white rounded-2xl border border-brand-grey/10 p-5">
      <h3 className="font-body text-sm font-semibold text-brand-navy mb-4">{title}</h3>

      {/* Stacked overview — proportion at a glance */}
      <div className="flex h-2.5 rounded-full overflow-hidden mb-5 bg-brand-grey/10">
        {items.map((b, i) => (
          <motion.div
            key={b.label}
            initial={{ width: 0 }}
            animate={{ width: `${total ? (b.count / total) * 100 : 0}%` }}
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
            <span className="font-body text-xs text-brand-grey capitalize w-28 sm:w-32 shrink-0 truncate text-left">
              {b.label.replace(/_/g, " ")}
            </span>
            <div className="flex-1 h-2 bg-brand-grey/10 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${total ? (b.count / total) * 100 : 0}%` }}
                transition={{ duration: 0.5, delay: 0.1 + i * 0.05, ease: [0.32, 0.72, 0, 1] }}
                className={`h-full rounded-full ${colorOf(b.label)}`}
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

  return (
    <ModuleSearchProvider>
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex p-1 bg-brand-grey/[0.08] rounded-xl w-full sm:w-80 shrink-0 mx-auto sm:mx-0">
          {(["records", "analytics", "updates"] as const).map((s) => (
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
            className="space-y-4"
          >
            <AnimatedStats stats={stats} onStatClick={onStat} />
            <p className="font-body text-[11px] text-brand-grey/60 text-center sm:text-left">
              Tap a card or row to drill into those tasks
            </p>
            {breakdownCard("By status", statusBreakdown, (l) => statusBarColors[l] ?? "bg-brand-grey/40", "view")}
            {breakdownCard("By type", typeBreakdown, (l) => typeBarColors[l] ?? "bg-brand-grey/40", "type")}
            {breakdownCard("By priority", priorityBreakdown, (l) => priorityBarColors[l] ?? "bg-brand-grey/40", "priority")}
            {breakdownCard("By group", groupBreakdown, () => "bg-brand-burgundy/70", "group")}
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
              <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
                <p className="font-body text-brand-grey text-sm">No activity yet.</p>
              </div>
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
