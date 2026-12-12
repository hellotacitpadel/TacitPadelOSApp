"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";
import Highlight from "@/components/ui/highlight";

export interface DirectoryEmployee {
  id: string;
  name: string;
  employee_role: string | null;
  title_role: string | null;
  coach_level_label: string | null;
  join_date: string | null;
  bank: string | null;
  payment_count: number;
  icon_name: string | null;
  icon_color: string | null;
}

const roleLabels: Record<string, string> = {
  coach: "Coaches",
  staff: "Staff",
};

const roleBars: Record<string, string> = {
  coach: "bg-brand-green",
  staff: "bg-brand-burgundy",
};

const rolePills: Record<string, string> = {
  coach: "bg-brand-green/10 text-brand-green",
  staff: "bg-brand-burgundy/10 text-brand-burgundy",
};

const joinFmt = new Intl.DateTimeFormat("en-GB", {
  month: "short", year: "numeric",
});

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function EmployeesDirectory({ employees, q = "" }: { employees: DirectoryEmployee[]; q?: string }) {
  const sections = useMemo(() => {
    const order = ["coach", "staff", "other"];
    const map = new Map<string, DirectoryEmployee[]>();
    for (const e of employees) {
      const k = e.employee_role ?? "other";
      const arr = map.get(k) ?? [];
      arr.push(e);
      map.set(k, arr);
    }
    return order.filter((k) => map.has(k)).map((k) => [k, map.get(k)!] as const);
  }, [employees]);

  return (
    <motion.div variants={list} initial="hidden" animate="show">
      {sections.map(([key, items]) => (
        <div key={key}>
          <div
            className="sticky top-0 z-10 px-2 py-1.5
              bg-brand-off-white/90 backdrop-blur
              font-body text-xs font-semibold text-brand-grey uppercase tracking-wide"
          >
            {roleLabels[key] ?? "Other"} · {items.length}
          </div>
          <div className="bg-white rounded-2xl border border-brand-grey/10
            overflow-hidden divide-y divide-brand-grey/10">
            {items.map((e) => (
              <motion.div key={e.id} variants={row}>
                <Link
                  href={`/admin-panel/employees/${e.id}`}
                  className="pl-0 pr-3 py-3 flex items-center gap-3
                    active:bg-brand-off-white transition-colors cursor-pointer block"
                >
                  <span
                    className={`w-1 self-stretch rounded-r-full shrink-0 ${
                      e.employee_role ? roleBars[e.employee_role] ?? "bg-brand-grey/15" : "bg-brand-grey/15"
                    }`}
                  />

                  <span
                    className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center
                      font-body text-[13px] font-semibold
                      ${e.employee_role === "coach"
                        ? "bg-brand-green/10 text-brand-green"
                        : e.employee_role === "staff"
                          ? "bg-brand-burgundy/10 text-brand-burgundy"
                          : "bg-brand-grey/10 text-brand-grey"
                      }`}
                  >
                    {e.icon_name ? (
                      <NotionIcon name={e.icon_name} color={e.icon_color} />
                    ) : (
                      initials(e.name)
                    )}
                  </span>

                  <div className="flex-1 min-w-0">
                    <p className="font-body text-brand-navy font-medium truncate">
                      <Highlight text={e.name} query={q} />
                    </p>
                    <p className="font-body text-brand-grey text-[13px] truncate">
                      {[
                        e.title_role ?? e.coach_level_label,
                        e.join_date && `joined ${joinFmt.format(new Date(e.join_date))}`,
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {e.payment_count > 0 && (
                      <span className="font-body text-[11px] px-2 py-1 rounded-full
                        bg-brand-grey/[0.08] text-brand-grey tabular-nums">
                        {e.payment_count} payments
                      </span>
                    )}
                    {e.employee_role && (
                      <span
                        className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                          rolePills[e.employee_role] ?? "bg-brand-grey/10 text-brand-grey"
                        }`}
                      >
                        {e.employee_role}
                      </span>
                    )}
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
