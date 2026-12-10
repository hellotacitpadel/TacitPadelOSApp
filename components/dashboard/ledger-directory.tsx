"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";

export interface DirectoryEntry {
  id: string;
  item: string;
  sale_ref: string | null;
  record_type: string | null;
  direction: string | null;
  payment_status: string | null;
  audit_batch: string | null;
  transaction_date: string | null;
  signed_amount_idr: number | null;
  icon_name: string | null;
  icon_color: string | null;
}

const TZ = "Asia/Jakarta";

const statusColors: Record<string, string> = {
  paid: "bg-brand-green/10 text-brand-green",
  reconciled: "bg-brand-navy/10 text-brand-navy",
  unpaid: "bg-red-500/10 text-red-600",
  deferred: "bg-brand-yellow/20 text-brand-burgundy",
};

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const dayLabelFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, weekday: "short", day: "numeric", month: "short",
});

const idr = (n: number | null) =>
  n == null ? null : `Rp ${Math.abs(n * 1000).toLocaleString("id-ID")}`;

function sectionLabel(key: string) {
  const today = dayKey.format(new Date());
  const yesterday = dayKey.format(new Date(Date.now() - 86400000));
  const tomorrow = dayKey.format(new Date(Date.now() + 86400000));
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

export default function LedgerDirectory({ entries }: { entries: DirectoryEntry[] }) {
  const sections = useMemo(() => {
    const map = new Map<string, DirectoryEntry[]>();
    for (const e of entries) {
      const k = e.transaction_date ? dayKey.format(new Date(e.transaction_date)) : "undated";
      const arr = map.get(k) ?? [];
      arr.push(e);
      map.set(k, arr);
    }
    return [...map.entries()];
  }, [entries]);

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
            {items.map((e) => {
              const incoming = e.direction === "incoming";
              return (
                <motion.div key={e.id} variants={row}>
                  <Link
                    href={`/admin-panel/ledger/${e.id}`}
                    className="pl-0 pr-3 py-3 flex items-center gap-3
                      active:bg-brand-off-white transition-colors cursor-pointer block"
                  >
                    {/* Direction spine — green in / red out */}
                    <span
                      className={`w-1 self-stretch rounded-r-full shrink-0 ${
                        e.direction
                          ? incoming ? "bg-brand-green" : "bg-red-500"
                          : "bg-brand-grey/15"
                      }`}
                    />

                    <div className="flex-1 min-w-0">
                      <p className="font-body text-brand-navy font-medium truncate flex items-center gap-1.5">
                        <NotionIcon name={e.icon_name} color={e.icon_color} className="shrink-0 -mt-px" />
                        <span className="truncate">{clean(e.item)}</span>
                      </p>
                      <p className="font-body text-brand-grey text-[13px] truncate">
                        {[
                          e.sale_ref,
                          e.record_type !== "transaction" && e.record_type,
                          e.audit_batch,
                        ].filter(Boolean).join(" · ")}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-body text-[13px] font-semibold tabular-nums ${
                          e.direction
                            ? incoming ? "text-brand-green" : "text-red-600"
                            : "text-brand-navy"
                        }`}
                      >
                        {e.signed_amount_idr != null
                          ? `${incoming ? "+" : e.direction ? "−" : ""}${idr(e.signed_amount_idr)}`
                          : idr(e.signed_amount_idr) ?? "—"}
                      </span>
                      {e.payment_status && (
                        <span
                          className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                            statusColors[e.payment_status] ?? "bg-brand-grey/10 text-brand-grey"
                          }`}
                        >
                          {e.payment_status}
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
              );
            })}
          </div>
        </div>
      ))}
    </motion.div>
  );
}
