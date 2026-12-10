"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedStats, { type Stat } from "@/components/dashboard/animated-stats";

export interface Breakdown {
  label: string;
  count: number;
}

const statusBarColors: Record<string, string> = {
  confirmed: "bg-brand-green",
  cancelled: "bg-red-500",
  late_cancellation: "bg-red-500/70",
  no_show: "bg-red-500/40",
};

const typeBarColors: Record<string, string> = {
  player_academy: "bg-brand-navy",
  coaches_academy: "bg-brand-green",
  private_lesson: "bg-brand-burgundy",
  hybrid_lesson: "bg-brand-burgundy/70",
  clinic: "bg-brand-burgundy/40",
  match_with_coach: "bg-brand-yellow",
  play_with_coach: "bg-brand-yellow",
  tacit_socials: "bg-brand-yellow",
  mini_tournaments: "bg-brand-yellow",
  beat_the_coach: "bg-brand-yellow",
  padel_foundations: "bg-brand-yellow",
  overseas_club: "bg-brand-grey/60",
};

const channelBarColors: Record<string, string> = {
  courtside: "bg-brand-navy",
  bank_transfer: "bg-brand-burgundy",
  club: "bg-brand-green",
  ayo: "bg-brand-yellow",
  reclub: "bg-brand-yellow/70",
  wallet: "bg-brand-grey/60",
  cost: "bg-brand-grey/40",
};

export default function SalesSections({
  stats,
  statusBreakdown,
  typeBreakdown,
  channelBreakdown,
  incomeBreakdown,
  incomeTotal,
  total,
  children,
}: {
  stats: Stat[];
  statusBreakdown: Breakdown[];
  typeBreakdown: Breakdown[];
  channelBreakdown: Breakdown[];
  incomeBreakdown: Breakdown[];
  incomeTotal: number;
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
    p.delete("status");
    p.delete("role");
    p.delete("filter");
    if (["confirmed", "cancelled", "late_cancellation", "no_show"].includes(key)) {
      p.set("status", key);
    } else if (["revenue", "cost", "wallet"].includes(key)) {
      p.set("role", key);
    } else if (key === "month") {
      p.set("filter", "month");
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

  return (
    <div className="space-y-5">
      <div className="flex p-1 bg-brand-grey/[0.08] rounded-xl w-full sm:w-64 mx-auto sm:mx-0">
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
              Tap a card to view its sales
            </p>
            {breakdownCard("By status", statusBreakdown, (l) => statusBarColors[l] ?? "bg-brand-grey/40")}
            {breakdownCard(
              "Income by type",
              incomeBreakdown,
              (l) => typeBarColors[l] ?? "bg-brand-navy/70",
              (n) => `Rp ${Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n * 1000)}`,
              incomeTotal,
            )}
            {breakdownCard("By type", typeBreakdown, (l) => typeBarColors[l] ?? "bg-brand-navy/70")}
            {breakdownCard("By payment channel", channelBreakdown, (l) => channelBarColors[l] ?? "bg-brand-grey/40")}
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
