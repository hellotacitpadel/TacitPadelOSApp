"use client";

import { useState } from "react";
import { motion } from "framer-motion";

export interface PricingItem {
  product: string;
  price_idr: number;
}

export interface Framework {
  id: string;
  period: string;
  status: string;
  effective_start: string | null;
  effective_end: string | null;
  approved_at: string | null;
  approved_by: string[] | null;
  change_note: string | null;
  framework_version: string | null;
  items: PricingItem[];
}

const statusColors: Record<string, string> = {
  active: "bg-brand-green/10 text-brand-green",
  proposed: "bg-brand-yellow/20 text-brand-burgundy",
  previous: "bg-brand-grey/10 text-brand-grey",
  draft: "bg-brand-grey/10 text-brand-grey/60",
};

const LEVELS = ["head_coach", "senior_coach", "coach", "instructor", "trainee"];
const RATIOS = ["1_1", "1_2", "1_3", "1_4"];

const idr = (n: number) => `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const fmtLevel = (s: string) => s.replace(/_/g, " ");
// Strip redundant status prefixes from Notion titles ("Active — 15 June…" -> "15 June…")
const cleanPeriod = (s: string) =>
  s.replace(/^(active|previous|current|draft|proposed)\s*[—–-]\s*/i, "").trim();
// Extract a short version token from strings like "v10 rate card; carried forward…"
const shortVersion = (s: string | null) => s?.match(/^v[\d.]+/i)?.[0] ?? null;
const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;

function priceOf(items: PricingItem[], product: string) {
  return items.find((i) => i.product === product)?.price_idr;
}

// Tacit product colors — navy = Player Academy, green = Coaching Academy,
// burgundy = Tacit core (lessons), yellow = brand accent (socials)
const FAMILY = {
  lessons: { bar: "bg-brand-burgundy", tile: "bg-brand-burgundy/5", label: "text-brand-burgundy", head: "bg-brand-burgundy/5" },
  socials: { bar: "bg-brand-yellow", tile: "bg-brand-yellow/15", label: "text-brand-burgundy", head: "bg-brand-yellow/15" },
  players_academy: { bar: "bg-brand-navy", tile: "bg-brand-navy/[0.07]", label: "text-brand-navy", head: "bg-brand-navy/[0.07]" },
  coaches_academy: { bar: "bg-brand-green", tile: "bg-brand-green/[0.08]", label: "text-brand-green", head: "bg-brand-green/[0.08]" },
  other: { bar: "bg-brand-grey/40", tile: "bg-brand-grey/[0.06]", label: "text-brand-grey", head: "bg-brand-grey/[0.06]" },
} as const;

function SectionHead({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider mb-2 flex items-center gap-1.5">
      <span className={`w-1 h-3.5 rounded-full ${color}`} />
      {children}
    </p>
  );
}

export default function PricingFrameworks({ frameworks }: { frameworks: Framework[] }) {
  const [open, setOpen] = useState<string | null>(
    frameworks.find((f) => f.status === "active")?.id ?? frameworks[0]?.id ?? null
  );

  return (
    <div className="space-y-4">
      {frameworks.map((f, fi) => {
        const expanded = open === f.id;
        const lessons = LEVELS.map((level) => ({
          level,
          prices: RATIOS.map((r) => priceOf(f.items, `${level}_${r}`)),
        })).filter((l) => l.prices.some((p) => p != null));
        // v12 Offerings: Social & Promotional Events, Lessons, Academies
        const socials = f.items.filter(
          (i) => i.product.startsWith("match_") || i.product === "tacit_socials"
        );
        const academies = f.items.filter(
          (i) => i.product === "players_academy" || i.product === "coaches_academy"
        );
        const grouped = new Set([
          ...socials, ...academies,
          ...f.items.filter((i) => LEVELS.some((l) => i.product.startsWith(l + "_"))),
        ]);
        const other = f.items.filter((i) => !grouped.has(i));

        return (
          <motion.div
            key={f.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: fi * 0.06, ease: [0.32, 0.72, 0, 1] }}
            className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden"
          >
            {/* Header */}
            <button
              onClick={() => setOpen(expanded ? null : f.id)}
              className="w-full px-5 py-4 flex items-center gap-3 text-left
                hover:bg-brand-off-white/60 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-body text-brand-navy font-medium">
                    {shortVersion(f.framework_version)
                      ? `${shortVersion(f.framework_version)} · `
                      : ""}
                    {cleanPeriod(f.period)}
                  </p>
                  <span className={`font-body text-[11px] px-2.5 py-0.5 rounded-full capitalize ${statusColors[f.status] ?? statusColors.draft}`}>
                    {f.status}
                  </span>
                </div>
                <p className="font-body text-xs text-brand-grey mt-1">
                  {f.effective_start
                    ? `${fmtDate(f.effective_start)} → ${fmtDate(f.effective_end) ?? "ongoing"}`
                    : f.effective_end
                      ? `through ${fmtDate(f.effective_end)}`
                      : "dates unknown"}
                  {f.approved_by?.length ? ` · approved by ${f.approved_by.join(", ")}` : ""}
                </p>
              </div>
              <motion.svg
                animate={{ rotate: expanded ? 90 : 0 }}
                transition={{ duration: 0.2 }}
                className="text-brand-grey/40 shrink-0"
                width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 6l6 6-6 6" />
              </motion.svg>
            </button>

            {/* Rate card */}
            {expanded && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="px-5 pb-5 space-y-5"
              >
                {/* Private lessons matrix */}
                {lessons.length > 0 && (
                  <div>
                    <SectionHead color={FAMILY.lessons.bar}>Private Lessons</SectionHead>
                    <div className="rounded-xl border border-brand-grey/10 overflow-hidden">
                      <table className="w-full font-body text-[13px]">
                        <thead>
                          <tr className={`${FAMILY.lessons.head} text-brand-grey text-left`}>
                            <th className="px-3 py-2 font-medium">Coach level</th>
                            {RATIOS.map((r) => (
                              <th key={r} className="px-3 py-2 font-medium text-right">
                                {r.replace("_", ":")}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-grey/10">
                          {lessons.map((l) => (
                            <tr key={l.level}>
                              <td className="px-3 py-2 text-brand-navy capitalize">{fmtLevel(l.level)}</td>
                              {l.prices.map((p, i) => (
                                <td key={i} className="px-3 py-2 text-right text-brand-navy tabular-nums">
                                  {p != null ? idr(p) : "—"}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Social & Promotional Events */}
                {socials.length > 0 && (
                  <div>
                    <SectionHead color={FAMILY.socials.bar}>Social & Promotional Events</SectionHead>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {socials.map((i) => (
                        <div key={i.product} className={`rounded-xl ${FAMILY.socials.tile} px-3 py-2.5`}>
                          <p className={`font-body text-[10px] uppercase tracking-wide ${FAMILY.socials.label} capitalize`}>
                            {i.product === "tacit_socials"
                              ? "Tacit Socials"
                              : `Match · ${i.product.replace("match_", "").replace(/_/g, " ")}`}
                          </p>
                          <p className="font-body text-sm font-medium text-brand-navy tabular-nums mt-0.5">
                            {idr(i.price_idr)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Academies */}
                {academies.length > 0 && (
                  <div>
                    <SectionHead color={FAMILY.players_academy.bar}>Academies</SectionHead>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {academies.map((i) => {
                        const fam = FAMILY[i.product as keyof typeof FAMILY] ?? FAMILY.other;
                        return (
                          <div key={i.product} className={`rounded-xl ${fam.tile} px-3 py-2.5`}>
                            <p className={`font-body text-[10px] uppercase tracking-wide ${fam.label} capitalize`}>
                              {i.product.replace(/_/g, " ")}
                            </p>
                            <p className="font-body text-sm font-medium text-brand-navy tabular-nums mt-0.5">
                              {idr(i.price_idr)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Ungrouped products */}
                {other.length > 0 && (
                  <div>
                    <SectionHead color={FAMILY.other.bar}>Other</SectionHead>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {other.map((i) => (
                        <div key={i.product} className={`rounded-xl ${FAMILY.other.tile} px-3 py-2.5`}>
                          <p className="font-body text-[10px] uppercase tracking-wide text-brand-grey capitalize">
                            {i.product.replace(/_/g, " ")}
                          </p>
                          <p className="font-body text-sm font-medium text-brand-navy tabular-nums mt-0.5">
                            {idr(i.price_idr)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
