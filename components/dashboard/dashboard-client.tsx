"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";
import { StatusPill } from "./detail";

const TZ = "Asia/Jakarta";

interface EventItem {
  id: string;
  title: string;
  status: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  event_type?: string | null;
  icon_name?: string | null;
  icon_color?: string | null;
  court_name?: string | null;
}

interface SaleItem {
  id: string;
  title: string;
  sale_ref: string | null;
  status: string | null;
  total_income_idr: number | null;
  final_charged_price_idr: number | null;
  icon_name: string | null;
  icon_color: string | null;
  revenue_date: string | null;
}

interface Props {
  firstName: string;
  isSupervisor: boolean;
  todayEvents: EventItem[];
  upNext: EventItem[];
  weekCount: number;
  revenueToday: number;
  salesTodayCount: number;
  inboxCount: number;
  unpaidCount: number;
  draftCount: number;
  recentSales: SaleItem[];
}

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});
const dayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, weekday: "short", day: "numeric", month: "short",
});
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});

const idr = (n: number) =>
  `Rp ${Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n * 1000)}`;
const idrFull = (n: number) => `Rp ${(n * 1000).toLocaleString("id-ID")}`;
const clean = (s: string) =>
  s.replace(/[“”"']/g, "").replace(/\s*\?\?\?/g, "").trim();

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};
const item = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.32, 0.72, 0, 1] } },
};

function greeting() {
  const h = parseInt(
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date()),
    10
  );
  return h < 11 ? "Good morning" : h < 15 ? "Good afternoon" : h < 19 ? "Good evening" : "Good night";
}

export default function DashboardClient({
  firstName,
  isSupervisor,
  todayEvents,
  upNext,
  weekCount,
  revenueToday,
  salesTodayCount,
  inboxCount,
  unpaidCount,
  draftCount,
  recentSales,
}: Props) {
  const today = new Date();

  const attention = [
    inboxCount > 0 && {
      label: "Events in inbox", count: inboxCount, href: "/admin-panel/events?status=inbox",
      color: "bg-brand-burgundy/10 text-brand-burgundy",
    },
    draftCount > 0 && {
      label: "Draft sales", count: draftCount, href: "/admin-panel/sales",
      color: "bg-brand-yellow/20 text-brand-burgundy",
    },
    isSupervisor && unpaidCount > 0 && {
      label: "Unpaid ledger", count: unpaidCount, href: "/admin-panel/ledger?status=unpaid",
      color: "bg-red-500/10 text-red-600",
    },
  ].filter(Boolean) as { label: string; count: number; href: string; color: string }[];

  const actions = [
    {
      label: "New Event", href: "/admin-panel/events", bg: "bg-brand-burgundy",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 2v4M16 2v4M3 10h18M12 14v6M9 17h6" />
        </svg>
      ),
    },
    {
      label: "Record Sale", href: "/admin-panel/sales", bg: "bg-brand-navy",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7h16v13H4zM4 7l2-3h12l2 3M9 12h6" />
        </svg>
      ),
    },
    {
      label: "Add Person", href: "/admin-panel/people", bg: "bg-brand-green",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="10" cy="8" r="4" />
          <path d="M4 21c0-4 3-6 6-6s6 2 6 6M19 8v6M16 11h6" />
        </svg>
      ),
    },
    isSupervisor
      ? {
          label: "Ledger", href: "/admin-panel/ledger", bg: "bg-brand-grey",
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5" />
            </svg>
          ),
        }
      : {
          label: "Tasks", href: "/admin-panel/tasks", bg: "bg-brand-grey",
          icon: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12l4 4L19 6" />
            </svg>
          ),
        },
  ];

  const eventRow = (e: EventItem, showDay: boolean) => (
    <motion.div key={e.id} variants={item}>
      <Link
        href={`/admin-panel/events/${e.id}`}
        className="px-4 sm:px-5 py-3 flex items-center gap-3
          active:bg-brand-off-white transition-colors"
      >
        <span className="w-12 shrink-0 text-right font-body text-[12px] font-semibold
          text-brand-navy tabular-nums leading-tight">
          {showDay && (
            <span className="block text-[10px] font-medium text-brand-grey/60">
              {dayFmt.format(new Date(e.scheduled_start!))}
            </span>
          )}
          {e.scheduled_start ? timeFmt.format(new Date(e.scheduled_start)) : "—"}
        </span>
        <NotionIcon name={e.icon_name ?? null} color={e.icon_color ?? null} size={16} className="shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block font-body text-[13px] font-medium text-brand-navy truncate">
            {clean(e.title)}
          </span>
          {e.court_name && (
            <span className="block font-body text-[11px] text-brand-grey/60 truncate">
              {e.court_name}
            </span>
          )}
        </span>
        {e.status && <StatusPill status={e.status} />}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" className="shrink-0 text-brand-grey/30">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    </motion.div>
  );

  return (
    <motion.div variants={list} initial="hidden" animate="show" className="space-y-5">
      {/* Greeting */}
      <motion.div variants={item}>
        <h3 className="font-heading text-2xl text-brand-navy">
          {greeting()}, {firstName}
        </h3>
        <p className="font-body text-brand-grey text-sm mt-0.5">
          {new Intl.DateTimeFormat("en-GB", {
            timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric",
          }).format(today)}
        </p>
      </motion.div>

      {/* Today hero */}
      <motion.div
        variants={item}
        className="bg-brand-burgundy rounded-2xl p-5 text-white
          flex items-stretch divide-x divide-white/15"
      >
        <Link href="/admin-panel/sales?filter=today" className="flex-1 pr-4 active:opacity-80">
          <p className="font-body text-[11px] uppercase tracking-widest text-white/50">
            Revenue today
          </p>
          <p className="font-heading text-[26px] leading-8 mt-1 text-brand-yellow">
            {idr(revenueToday)}
          </p>
          <p className="font-body text-[11px] text-white/50 mt-0.5">
            {salesTodayCount} sale{salesTodayCount === 1 ? "" : "s"}
          </p>
        </Link>
        <Link href="/admin-panel/events?filter=today" className="flex-1 pl-4 active:opacity-80">
          <p className="font-body text-[11px] uppercase tracking-widest text-white/50">
            Events today
          </p>
          <p className="font-heading text-[26px] leading-8 mt-1">
            {todayEvents.length}
          </p>
          <p className="font-body text-[11px] text-white/50 mt-0.5">
            {weekCount} this week
          </p>
        </Link>
      </motion.div>

      {/* Needs attention — tappable chips, only what needs action */}
      {attention.length > 0 && (
        <motion.div variants={item} className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
          {attention.map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full
                font-body text-[12px] font-medium ${a.color} active:scale-95 transition-transform`}
            >
              {a.label}
              <span className="font-semibold tabular-nums">{a.count}</span>
            </Link>
          ))}
        </motion.div>
      )}

      {/* Today's schedule */}
      <motion.section variants={item}>
        <div className="flex items-center justify-between mb-2 px-1">
          <h4 className="font-heading text-[15px] text-brand-navy">Today&apos;s schedule</h4>
        </div>
        <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
          {todayEvents.length === 0 ? (
            <p className="px-5 py-8 font-body text-sm text-brand-grey text-center">
              Nothing scheduled today — enjoy the quiet.
            </p>
          ) : (
            <div className="divide-y divide-brand-grey/10">
              {todayEvents.map((e) => eventRow(e, false))}
            </div>
          )}
        </div>
      </motion.section>

      {/* Quick actions — app-grid icons */}
      <motion.section variants={item}>
        <h4 className="font-heading text-[15px] text-brand-navy mb-2 px-1">Quick actions</h4>
        <div className="grid grid-cols-4 gap-2.5">
          {actions.map((a) => (
            <Link
              key={a.label}
              href={a.href}
              className="bg-white rounded-2xl border border-brand-grey/10 p-3
                flex flex-col items-center gap-2 active:scale-95 transition-transform"
            >
              <span
                className={`w-10 h-10 rounded-full ${a.bg} text-white
                  flex items-center justify-center`}
              >
                {a.icon}
              </span>
              <span className="font-body text-[11px] font-medium text-brand-navy text-center leading-tight">
                {a.label}
              </span>
            </Link>
          ))}
        </div>
      </motion.section>

      {/* Up next — tomorrow onwards */}
      {upNext.length > 0 && (
        <motion.section variants={item}>
          <h4 className="font-heading text-[15px] text-brand-navy mb-2 px-1">Up next</h4>
          <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
            <div className="divide-y divide-brand-grey/10">
              {upNext.map((e) => eventRow(e, true))}
            </div>
          </div>
        </motion.section>
      )}

      {/* Recent sales */}
      <motion.section variants={item}>
        <div className="flex items-center justify-between mb-2 px-1">
          <h4 className="font-heading text-[15px] text-brand-navy">Recent sales</h4>
          <Link href="/admin-panel/sales" className="font-body text-xs text-brand-burgundy">
            All sales
          </Link>
        </div>
        <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
          {recentSales.length === 0 ? (
            <p className="px-5 py-8 font-body text-sm text-brand-grey text-center">
              No sales recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-brand-grey/10">
              {recentSales.map((s) => (
                <motion.div key={s.id} variants={item}>
                  <Link
                    href={`/admin-panel/sales/${s.id}`}
                    className="px-4 sm:px-5 py-3 flex items-center gap-3
                      active:bg-brand-off-white transition-colors"
                  >
                    <NotionIcon name={s.icon_name} color={s.icon_color} size={16} className="shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-body text-[13px] font-medium text-brand-navy truncate">
                        {clean(s.title)}
                      </span>
                      <span className="block font-body text-[11px] text-brand-grey/60 truncate">
                        {[s.sale_ref, s.revenue_date && dayFmt.format(new Date(s.revenue_date))]
                          .filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums shrink-0">
                      {idrFull(s.total_income_idr ?? s.final_charged_price_idr ?? 0)}
                    </span>
                    {s.status && <StatusPill status={s.status} />}
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </motion.section>
    </motion.div>
  );
}
