"use client";

import Link from "next/link";
import { motion } from "framer-motion";

export interface ClubRow {
  id: string;
  acronym: string;
  name: string;
  organisation: string;
  courts: number;
  events: number;
}

const row = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0 },
  transition: { duration: 0.18 },
};

export default function ClubsDirectory({ clubs }: { clubs: ClubRow[] }) {
  if (clubs.length === 0) return null;

  return (
    <>
      {/* Desktop table */}
      <div className="hidden sm:block bg-white rounded-2xl border border-brand-grey/10
        overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-brand-off-white/60 text-left">
              <th className="px-4 sm:px-6 py-2.5 font-body text-[11px] font-semibold
                text-brand-grey uppercase tracking-wider">Acronym</th>
              <th className="px-4 py-2.5 font-body text-[11px] font-semibold
                text-brand-grey uppercase tracking-wider">Name</th>
              <th className="px-4 py-2.5 font-body text-[11px] font-semibold
                text-brand-grey uppercase tracking-wider">Organisation</th>
              <th className="px-4 py-2.5 font-body text-[11px] font-semibold
                text-brand-grey uppercase tracking-wider text-right">Courts</th>
              <th className="px-4 sm:px-6 py-2.5 font-body text-[11px] font-semibold
                text-brand-grey uppercase tracking-wider text-right">Events</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-grey/10">
            {clubs.map((c) => (
              <motion.tr
                key={c.id}
                variants={row}
                tabIndex={0}
                role="link"
                aria-label={c.name || c.acronym}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  window.location.href = `/admin-panel/clubs/${c.id}`;
                }}
                onClick={() => { window.location.href = `/admin-panel/clubs/${c.id}`; }}
                className="cursor-pointer hover:bg-brand-off-white/60 transition-colors"
              >
                <td className="px-4 sm:px-6 py-3 font-heading text-sm font-bold text-brand-burgundy">
                  {c.acronym || "—"}
                </td>
                <td className="px-4 py-3 font-body text-[14px] text-brand-navy">
                  {c.name || "—"}
                </td>
                <td className="px-4 py-3 font-body text-[13px] text-brand-navy/70">
                  {c.organisation}
                </td>
                <td className="px-4 py-3 font-body text-[14px] text-brand-navy text-right tabular-nums">
                  {c.courts}
                </td>
                <td className="px-4 sm:px-6 py-3 font-body text-[14px] text-brand-navy text-right tabular-nums">
                  {c.events}
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="sm:hidden space-y-2">
        {clubs.map((c) => (
          <motion.div key={c.id} variants={row}>
            <Link
              href={`/admin-panel/clubs/${c.id}`}
              className="block bg-white rounded-2xl border border-brand-grey/10 p-4
                active:bg-brand-off-white transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-brand-burgundy/[0.08]
                  flex items-center justify-center font-heading text-xs font-bold
                  text-brand-burgundy shrink-0">
                  {c.acronym?.slice(0, 3) || "—"}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-[15px] font-medium text-brand-navy truncate">
                    {c.name || c.acronym || "Unnamed club"}
                  </p>
                  <p className="font-body text-[12px] text-brand-grey truncate">
                    {c.organisation}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-body text-[11px] text-brand-grey">
                    {c.courts} courts · {c.events} events
                  </p>
                </div>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </>
  );
}
