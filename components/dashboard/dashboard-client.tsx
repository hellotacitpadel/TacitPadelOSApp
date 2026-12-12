"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";
import { StatusPill } from "./detail";
import RollingNumber from "@/components/ui/rolling-number";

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

export default function DashboardClient({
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
    <motion.div variants={list} initial="hidden" animate="show" className="relative space-y-5">
      {/* Greeting */}
      <motion.div variants={item} className="sm:hidden">
        <Link href="/admin-panel" aria-label="Tacit Padel home" className="inline-block">
          <Image
            src="/images/tacit-padel-logo-burgundy.png"
            alt="tacit padel"
            width={1689}
            height={810}
            priority
            className="w-32 h-auto"
          />
        </Link>
      </motion.div>

      {/* Today hero — unified split card on mobile, separate tiles on desktop */}
      <motion.div
        variants={item}
        className="relative overflow-hidden bg-brand-burgundy rounded-2xl p-5 text-white
          flex items-stretch sm:p-0 sm:bg-transparent sm:rounded-none sm:overflow-visible
          sm:grid sm:grid-cols-2 sm:gap-4"
      >
        <div
          aria-hidden
          className="pointer-events-none select-none absolute inset-0 opacity-[0.07] blur-[1.5px] sm:hidden"
          style={{
            backgroundImage: "url('/images/tacit-padel-logo.png')",
            backgroundSize: "76px auto",
            backgroundRepeat: "repeat",
          }}
        />
        <Link
          href="/admin-panel/sales?filter=today"
          className="relative flex-1 pr-4 active:opacity-80
            sm:rounded-2xl sm:bg-brand-burgundy sm:p-6 sm:overflow-hidden"
        >
          <div
            aria-hidden
            className="pointer-events-none select-none hidden sm:block absolute inset-0 opacity-[0.07] blur-[1.5px]"
            style={{
              backgroundImage: "url('/images/tacit-padel-logo.png')",
              backgroundSize: "76px auto",
              backgroundRepeat: "repeat",
            }}
          />
          <div className="relative">
            <p className="font-body text-[11px] uppercase tracking-widest text-white/50">
              Revenue today
            </p>
            <p className="font-heading text-[26px] sm:text-[34px] leading-8 sm:leading-10 mt-1 text-brand-yellow">
              <RollingNumber value={idr(revenueToday)} />
            </p>
            <p className="font-body text-[11px] text-white/50 mt-0.5">
              {salesTodayCount} sale{salesTodayCount === 1 ? "" : "s"}
            </p>
          </div>
        </Link>
        <Link
          href="/admin-panel/events?filter=today"
          className="relative flex-1 pl-4 border-l border-white/15 active:opacity-80
            sm:border-l-0 sm:pl-6 sm:rounded-2xl sm:bg-brand-burgundy sm:p-6 sm:overflow-hidden"
        >
          <div
            aria-hidden
            className="pointer-events-none select-none hidden sm:block absolute inset-0 opacity-[0.07] blur-[1.5px]"
            style={{
              backgroundImage: "url('/images/tacit-padel-logo.png')",
              backgroundSize: "76px auto",
              backgroundRepeat: "repeat",
            }}
          />
          <div className="relative">
            <p className="font-body text-[11px] uppercase tracking-widest text-white/50">
              Events today
            </p>
            <p className="font-heading text-[26px] sm:text-[34px] leading-8 sm:leading-10 mt-1">
              <RollingNumber value={String(todayEvents.length)} />
            </p>
            <p className="font-body text-[11px] text-white/50 mt-0.5">
              {weekCount} this week
            </p>
          </div>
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
          <h4 className="font-heading text-[15px] text-brand-navy sm:static sticky top-0 z-10 bg-brand-off-white py-2 -my-1">Today&apos;s schedule</h4>
        </div>
        <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
          {todayEvents.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="font-body text-sm text-brand-grey">
                Nothing scheduled today — enjoy the quiet.
              </p>
              <Link
                href="/admin-panel/events"
                className="inline-block mt-3 font-body text-sm font-semibold text-brand-burgundy
                  px-4 py-2 rounded-xl active:bg-brand-burgundy/[0.06]"
              >
                Schedule an event
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-brand-grey/10">
              {todayEvents.map((e) => eventRow(e, false))}
            </div>
          )}
        </div>
      </motion.section>

      {/* Up next — tomorrow onwards */}
      {upNext.length > 0 && (
        <motion.section variants={item}>
          <h4 className="font-heading text-[15px] text-brand-navy mb-2 px-1 sm:static sticky top-0 z-10 bg-brand-off-white py-2 -my-1">Up next</h4>
          <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
            <div className="divide-y divide-brand-grey/10">
              {upNext.map((e) => eventRow(e, true))}
            </div>
            <Link
              href="/admin-panel/events"
              className="flex items-center justify-center gap-1 px-5 py-3 border-t border-brand-grey/10
                font-body text-[13px] font-medium text-brand-burgundy active:bg-brand-off-white"
            >
              All events
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2.5" strokeLinecap="round">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </Link>
          </div>
        </motion.section>
      )}

      {/* Recent sales */}
      <motion.section variants={item}>
        <div className="flex items-center justify-between mb-2 px-1">
          <h4 className="font-heading text-[15px] text-brand-navy sm:static sticky top-0 z-10 bg-brand-off-white py-2 -my-1">Recent sales</h4>
        </div>
        <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
          {recentSales.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="font-body text-sm text-brand-grey">
                No sales recorded yet.
              </p>
              <Link
                href="/admin-panel/sales"
                className="inline-block mt-3 font-body text-sm font-semibold text-brand-burgundy
                  px-4 py-2 rounded-xl active:bg-brand-burgundy/[0.06]"
              >
                Record a sale
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-brand-grey/10">
              {recentSales.map((s) => (
                <motion.div key={s.id} variants={item}>
                  <Link
                    href={`/admin-panel/sales/${s.id}`}
                    className="px-4 sm:px-5 py-3 flex items-center gap-3
                      active:bg-brand-off-white transition-colors"
                  >
                    <NotionIcon name={s.icon_name} color={s.icon_color} fallback="barcode" size={16} className="shrink-0" />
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
          <Link
            href="/admin-panel/sales"
            className="flex items-center justify-center gap-1 px-5 py-3 border-t border-brand-grey/10
              font-body text-[13px] font-medium text-brand-burgundy active:bg-brand-off-white"
          >
            All sales
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.5" strokeLinecap="round">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </Link>
        </div>
      </motion.section>
    </motion.div>
  );
}
