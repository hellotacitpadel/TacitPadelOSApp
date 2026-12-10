"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AnimatedStats, { type Stat } from "@/components/dashboard/animated-stats";
import type { StatusBreakdown } from "@/components/dashboard/people-sections";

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

export default function OrganisationSections({
  stats,
  breakdown,
  total,
  children,
}: {
  stats: Stat[];
  breakdown: StatusBreakdown[];
  total: number;
  children: React.ReactNode;
}) {
  const [section, setSection] = useState<"records" | "analytics">("records");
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
    } else if (key !== "total") {
      p.set("filter", key);
    }
    setSection("records");
    router.push(`${pathname}?${p.toString()}`);
  }

  return (
    <div className="space-y-5">
      {/* iOS segmented control */}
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
              Tap a card to view its records
            </p>

            {/* Status breakdown bars */}
            <div className="bg-white rounded-2xl border border-brand-grey/10 p-5">
              <h3 className="font-body text-sm font-semibold text-brand-navy mb-4">
                By status
              </h3>
              <div className="space-y-3">
                {breakdown.map((b, i) => (
                  <div key={b.status} className="flex items-center gap-3">
                    <span className="font-body text-xs text-brand-grey capitalize w-20 shrink-0">
                      {b.status}
                    </span>
                    <div className="flex-1 h-2 bg-brand-grey/10 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${total ? (b.count / total) * 100 : 0}%`,
                        }}
                        transition={{
                          duration: 0.5,
                          delay: 0.1 + i * 0.05,
                          ease: [0.32, 0.72, 0, 1],
                        }}
                        className={`h-full rounded-full ${
                          statusBarColors[b.status] ?? "bg-brand-grey/40"
                        }`}
                      />
                    </div>
                    <span className="font-body text-xs text-brand-navy w-12 text-right tabular-nums shrink-0">
                      {b.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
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
