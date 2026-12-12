"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";
import Highlight from "@/components/ui/highlight";

export interface DirectoryInvoice {
  id: string;
  title: string;
  invoice_ref: string | null;
  status: string | null;
  period: string | null;
  invoice_date: string | null;
  due_date: string | null;
  net_payable_idr: number | null;
  icon_name: string | null;
  icon_color: string | null;
}

const statusColors: Record<string, string> = {
  paid: "bg-brand-green/10 text-brand-green",
  sent: "bg-brand-navy/10 text-brand-navy",
  draft: "bg-brand-grey/10 text-brand-grey",
};

const statusBars: Record<string, string> = {
  paid: "bg-brand-green",
  sent: "bg-brand-navy",
  draft: "bg-brand-grey/40",
};

const dayLabelFmt = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short",
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric",
});

export const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;

function sectionLabel(key: string) {
  const today = key === "undated" ? null : new Date().toISOString().slice(0, 10);
  if (key === today) return "Today";
  return dayLabelFmt.format(new Date(`${key}T00:00:00Z`));
}

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function InvoicesDirectory({ invoices, q = "" }: { invoices: DirectoryInvoice[]; q?: string }) {
  const sections = useMemo(() => {
    const map = new Map<string, DirectoryInvoice[]>();
    for (const s of invoices) {
      const k = s.invoice_date ?? "undated";
      const arr = map.get(k) ?? [];
      arr.push(s);
      map.set(k, arr);
    }
    return [...map.entries()];
  }, [invoices]);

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
                  href={`/admin-panel/invoices/${s.id}`}
                  className="pl-0 pr-3 py-3 flex items-center gap-3
                    active:bg-brand-off-white transition-colors cursor-pointer block"
                >
                  <span
                    className={`w-1 self-stretch rounded-r-full shrink-0 ${
                      s.status ? statusBars[s.status] ?? "bg-brand-grey/15" : "bg-brand-grey/15"
                    }`}
                  />

                  <div className="flex-1 min-w-0">
                    <p className="font-body text-brand-navy font-medium truncate flex items-center gap-1.5">
                      <NotionIcon name={s.icon_name} color={s.icon_color} className="shrink-0 -mt-px" />
                      <span className="truncate"><Highlight text={s.title.replace(/_/g, " — ").replace(/\s+/g, " ").trim()} query={q} /></span>
                    </p>
                    <p className="font-body text-brand-grey text-[13px] truncate">
                      {[
                        s.period,
                        s.due_date && s.status !== "paid" && `due ${dateFmt.format(new Date(s.due_date))}`,
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                      {idr(s.net_payable_idr) ?? "—"}
                    </span>
                    {s.status && (
                      <span
                        className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                          statusColors[s.status] ?? "bg-brand-grey/10 text-brand-grey"
                        }`}
                      >
                        {s.status}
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
