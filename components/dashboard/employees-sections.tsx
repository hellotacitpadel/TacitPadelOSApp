"use client";

import Segmented from "@/components/ui/segmented";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedStats, { type Stat } from "@/components/dashboard/animated-stats";

export interface Breakdown {
  label: string;
  count: number;
}

const roleBarColors: Record<string, string> = {
  coach: "bg-brand-green",
  staff: "bg-brand-burgundy",
  untyped: "bg-brand-grey/60",
};

const kindBarColors: Record<string, string> = {
  payroll: "bg-brand-burgundy",
  dividend_split: "bg-brand-yellow",
};

export default function EmployeesSections({
  stats,
  roleBreakdown,
  kindBreakdown,
  payrollBreakdown,
  payrollTotal,
  total,
  children,
}: {
  stats: Stat[];
  roleBreakdown: Breakdown[];
  kindBreakdown: Breakdown[];
  payrollBreakdown: Breakdown[];
  payrollTotal: number;
  total: number;
  children: React.ReactNode;
}) {
  const [section, setSection] = useState<"records" | "analytics">("records");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onStat(key: string) {
    const p = new URLSearchParams(searchParams);
    p.delete("page");
    p.delete("role");
    if (["coach", "staff", "untyped"].includes(key)) {
      p.set("role", key);
    }
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  const breakdownCard = (
    title: string,
    items: Breakdown[],
    colorOf: (l: string) => string,
    fmt: (n: number) => string = String,
    denom: number = total,
  ) => (
    <div className="bg-white rounded-2xl border border-brand-grey/10 p-5">
      <h3 className="font-body text-sm font-semibold text-brand-navy mb-4">
        {title}
      </h3>
      <div className="space-y-3">
        {items.map((b, i) => (
          <div key={b.label} className="flex items-center gap-3">
            <span className="font-body text-xs text-brand-grey capitalize w-28 shrink-0 truncate">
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
            <span className="font-body text-xs text-brand-navy w-20 text-right tabular-nums shrink-0">
              {fmt(b.count)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  const money = (n: number) =>
    `Rp ${Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n * 1000)}`;

  return (
    <div className="space-y-5">
      <Segmented
          options={[{ v: "records", l: "Records" }, { v: "analytics", l: "Analytics" }] as const}
          value={section}
          onChange={setSection}
          className="w-full sm:w-64 mx-auto sm:mx-0"
        />

      <AnimatePresence mode="popLayout">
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
              Tap a card to view those employees
            </p>
            {breakdownCard("By role", roleBreakdown, (l) => roleBarColors[l] ?? "bg-brand-grey/40")}
            {breakdownCard("Payments by kind", kindBreakdown, (l) => kindBarColors[l] ?? "bg-brand-grey/40")}
            {breakdownCard(
              "Payroll by period",
              payrollBreakdown,
              () => "bg-brand-burgundy",
              money,
              payrollTotal,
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
  );
}
