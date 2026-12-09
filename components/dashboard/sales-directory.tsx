"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";

export interface DirectorySale {
  id: string;
  title: string;
  sale_ref: string | null;
  status: string;
  sale_type: string | null;
  sale_role: string | null;
  revenue_date: string | null;
  payment_channel: string | null;
  final_charged_price_idr: number | null;
  icon_name: string | null;
  icon_color: string | null;
}

const TZ = "Asia/Jakarta";

const statusColors: Record<string, string> = {
  confirmed: "bg-brand-green/10 text-brand-green",
  cancelled: "bg-red-500/10 text-red-600",
  late_cancellation: "bg-red-500/10 text-red-600",
  no_show: "bg-red-500/10 text-red-600",
};

// Sale types colored by their product family (Tacit brand palette)
const typeBars: Record<string, string> = {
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

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const dayLabelFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, weekday: "short", day: "numeric", month: "short",
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short",
});

export const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;

function sectionLabel(key: string) {
  const today = dayKey.format(new Date());
  const tomorrow = dayKey.format(new Date(Date.now() + 86400000));
  const yesterday = dayKey.format(new Date(Date.now() - 86400000));
  if (key === today) return "Today";
  if (key === tomorrow) return "Tomorrow";
  if (key === yesterday) return "Yesterday";
  return dayLabelFmt.format(new Date(`${key}T00:00:00+07:00`));
}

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

export default function SalesDirectory({ sales }: { sales: DirectorySale[] }) {
  const sections = useMemo(() => {
    const map = new Map<string, DirectorySale[]>();
    for (const s of sales) {
      const k = s.revenue_date ? dayKey.format(new Date(s.revenue_date)) : "undated";
      const arr = map.get(k) ?? [];
      arr.push(s);
      map.set(k, arr);
    }
    return [...map.entries()];
  }, [sales]);

  return (
    <motion.div variants={list} initial="hidden" animate="show">
      {sections.map(([key, items]) => (
        <div key={key}>
          <div
            className="sticky top-0 z-10 px-2 py-1.5
              bg-brand-off-white/90 backdrop-blur
              font-body text-xs font-semibold text-brand-grey uppercase tracking-wide"
          >
            {key === "undated" ? "Undated" : sectionLabel(key)}
          </div>
          <div className="bg-white rounded-2xl border border-brand-grey/10
            overflow-hidden divide-y divide-brand-grey/10">
            {items.map((s) => (
              <motion.div key={s.id} variants={row}>
                <Link
                  href={`/admin-panel/sales/${s.id}`}
                  className="pl-0 pr-3 py-3 flex items-center gap-3
                    active:bg-brand-off-white transition-colors cursor-pointer block"
                >
                  <span
                    className={`w-1 self-stretch rounded-r-full shrink-0 ${
                      s.sale_type ? typeBars[s.sale_type] ?? "bg-brand-grey/20" : "bg-brand-grey/15"
                    }`}
                  />

                  <div className="flex-1 min-w-0">
                    <p className="font-body text-brand-navy font-medium truncate flex items-center gap-1.5">
                      <NotionIcon name={s.icon_name} color={s.icon_color} className="shrink-0 -mt-px" />
                      <span className="truncate">{clean(s.title)}</span>
                    </p>
                    <p className="font-body text-brand-grey text-[13px] truncate">
                      {[
                        s.sale_ref,
                        s.sale_role && s.sale_role !== "revenue" && s.sale_role,
                        s.payment_channel?.replace(/_/g, " "),
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                      {idr(s.final_charged_price_idr) ?? "—"}
                    </span>
                    <span
                      className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                        statusColors[s.status] ?? "bg-brand-grey/10 text-brand-grey"
                      }`}
                    >
                      {s.status.replace(/_/g, " ")}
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
