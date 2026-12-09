"use client";

import Link from "next/link";
import { motion } from "framer-motion";

export interface DirectoryArea {
  id: string;
  name: string;
  people: number;
  organisations: number;
}

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.02 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function AreasDirectory({ areas }: { areas: DirectoryArea[] }) {
  return (
    <motion.div
      variants={list}
      initial="hidden"
      animate="show"
      className="bg-white rounded-2xl border border-brand-grey/10
        overflow-hidden divide-y divide-brand-grey/10"
    >
      {areas.map((area) => (
        <motion.div
          key={area.id}
          variants={row}
        >
        <Link
          href={`/admin-panel/areas/${area.id}`}
          className="pl-4 sm:pl-6 pr-3 py-3 flex items-center gap-3
            active:bg-brand-off-white transition-colors cursor-pointer block"
        >
          <div className="w-10 h-10 rounded-full bg-brand-green/10 flex items-center justify-center shrink-0">
            <svg
              width="18" height="18" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
              strokeLinejoin="round" className="text-brand-green"
            >
              <path d="M12 21s-7-5.5-7-11a7 7 0 1114 0c0 5.5-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-body text-brand-navy font-medium truncate">
              {area.name}
            </p>
            <p className="font-body text-brand-grey text-sm truncate">
              {[
                area.people ? `${area.people} people` : null,
                area.organisations
                  ? `${area.organisations} organisation${area.organisations === 1 ? "" : "s"}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ") || "No linked records"}
            </p>
          </div>
          <svg
            className="text-brand-grey/40 shrink-0"
            width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
        </Link>
        </motion.div>
      ))}
    </motion.div>
  );
}
