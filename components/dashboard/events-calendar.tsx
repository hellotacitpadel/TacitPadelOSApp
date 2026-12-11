"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";

export interface CalendarEvent {
  id: string;
  title: string;
  event_type: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  status: string;
  icon_name: string | null;
  icon_color: string | null;
}

const TZ = "Asia/Jakarta";
const HOUR_MIN = 0;
const HOUR_MAX = 24;
const HOUR_PX = 56;

export const calKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const weekdayFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short" });
const dayNumFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric" });
const hmFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});
const timeRangeFmt = (s: string, e: string | null) =>
  `${hmFmt.format(new Date(s))}${e ? ` – ${hmFmt.format(new Date(e))}` : ""}`;

export const calDayKey = (iso: string) => calKeyFmt.format(new Date(iso));
const minsOf = (iso: string) => {
  const [h, m] = hmFmt.format(new Date(iso)).split(":").map(Number);
  return h * 60 + m;
};

// Product-family accent colors — Apple Calendar-style tinted chips
const FAMILY_HEX: Record<string, string> = {
  player_academy: "#14203E",
  coaches_academy: "#004225",
  private_lesson: "#531D26",
  hybrid_lesson: "#7A4450",
  clinic: "#8A5560",
  match_with_coach: "#B07E0E",
  play_with_coach: "#B07E0E",
  tacit_socials: "#B07E0E",
  mini_tournaments: "#B07E0E",
  beat_the_coach: "#B07E0E",
  overseas_club: "#4A4A4A",
};
const familyHex = (t: string | null) => FAMILY_HEX[t ?? ""] ?? "#14203E";

type Placed = {
  ev: CalendarEvent;
  start: number; // mins
  end: number;
  lane: number;
  lanes: number;
};

function layoutDay(events: CalendarEvent[]): Placed[] {
  const items = events
    .map((ev) => ({
      ev,
      start: minsOf(ev.scheduled_start!),
      end: ev.scheduled_end
        ? Math.max(minsOf(ev.scheduled_end), minsOf(ev.scheduled_start!) + 30)
        : minsOf(ev.scheduled_start!) + 60,
      lane: 0,
      lanes: 1,
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const laneEnds: number[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const n = Math.max(1, ...cluster.map((p) => p.lane + 1));
    for (const p of cluster) p.lanes = n;
    cluster = [];
    clusterEnd = -1;
  };
  for (const p of items) {
    if (cluster.length && p.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((e) => e <= p.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(p.end);
    } else {
      laneEnds[lane] = p.end;
    }
    p.lane = lane;
    cluster.push(p);
    clusterEnd = Math.max(clusterEnd, p.end);
  }
  flush();
  return items;
}

/** Hour-grid body — day columns × hour rows. `days` are the visible JS Dates (week or single day). */
export function EventsHourGrid({
  events,
  days,
}: {
  events: CalendarEvent[];
  days: Date[];
}) {
  const router = useRouter();
  const todayKey = calKeyFmt.format(new Date());
  const nowMins = minsOf(new Date().toISOString());
  const week = days.length > 1;

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarEvent[]>();
    for (const e of events)
      if (e.scheduled_start) {
        const k = calDayKey(e.scheduled_start);
        m.set(k, [...(m.get(k) ?? []), e]);
      }
    return m;
  }, [events]);

  // Full 24h grid — every hour row visible, events placed within it
  const placedByDay = useMemo(
    () => days.map((d) => layoutDay(byDay.get(calKeyFmt.format(d)) ?? [])),
    [days, byDay]
  );
  const hourStart = HOUR_MIN;
  const hourEnd = HOUR_MAX;

  const hours = Array.from({ length: hourEnd - hourStart }, (_, i) => hourStart + i);
  const gridH = (hourEnd - hourStart) * HOUR_PX;
  const colCls = week ? "min-w-[88px] sm:min-w-[120px]" : "";
  const todayInView = days.some((d) => calKeyFmt.format(d) === todayKey);

  // Apple Calendar behaviour — land on "now" (today in view) or the morning
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const target = todayInView ? Math.max(0, nowMins - 90) : 6 * 60;
    el.scrollTop = (target / 60) * HOUR_PX;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayInView, days]);

  return (
    <div className="overflow-x-auto overscroll-x-contain">
      <div>
        {/* Day header */}
        <div className="flex border-b border-brand-grey/10 sticky top-0 bg-white z-20">
          <div className="sticky left-0 z-10 w-10 sm:w-14 shrink-0 border-r border-brand-grey/10 bg-white" />
          {days.map((d, i) => {
            const isToday = calKeyFmt.format(d) === todayKey;
            return (
              <div
                key={i}
                className={`flex-1 py-2 text-center border-r border-brand-grey/10 last:border-r-0
                  ${isToday ? "bg-brand-burgundy/[0.04]" : ""} ${colCls}`}
              >
                <p className={`font-body text-[10px] sm:text-[11px] uppercase tracking-wide ${isToday ? "text-brand-burgundy font-semibold" : "text-brand-grey"}`}>
                  {weekdayFmt.format(d)}
                </p>
                <p className={`font-heading text-[15px] leading-5 mt-0.5
                  ${isToday
                    ? "w-7 h-7 mx-auto rounded-full bg-brand-burgundy text-white flex items-center justify-center"
                    : "text-brand-navy"
                  }`}
                >
                  {dayNumFmt.format(d)}
                </p>
              </div>
            );
          })}
        </div>

        {/* Hour grid */}
        <div ref={scrollRef} className="flex overflow-y-auto" style={{ maxHeight: "70dvh" }}>
          {/* Time gutter — pinned left on horizontal scroll */}
          <div className="sticky left-0 z-10 w-10 sm:w-14 shrink-0 border-r border-brand-grey/10 relative bg-white" style={{ height: gridH }}>
            {hours.map((h, i) => (
              <div key={h} className="relative" style={{ height: HOUR_PX }}>
                <span className={`absolute right-1 sm:right-2 font-body text-[9px] sm:text-[10px] text-brand-grey/70 ${i === 0 ? "top-0.5" : "-top-2"}`}>
                  {h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`}
                </span>
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((d, i) => {
            const k = calKeyFmt.format(d);
            const isToday = k === todayKey;
            const placed = placedByDay[i];
            return (
              <div
                key={i}
                className={`flex-1 relative border-r border-brand-grey/10 last:border-r-0
                  ${isToday ? "bg-brand-burgundy/[0.025]" : ""} ${colCls}`}
                style={{ height: gridH }}
              >
                {/* hour + half-hour lines */}
                {hours.map((h) => (
                  <div
                    key={h}
                    className="relative border-t border-brand-grey/10"
                    style={{ height: HOUR_PX }}
                  >
                    <div className="absolute inset-x-0 top-1/2 border-t border-brand-grey/[0.05]" />
                  </div>
                ))}

                {/* now-line */}
                {isToday && nowMins >= hourStart * 60 && nowMins <= hourEnd * 60 && (
                  <div
                    className="absolute left-0 right-0 z-20 pointer-events-none"
                    style={{ top: ((nowMins - hourStart * 60) / 60) * HOUR_PX }}
                  >
                    <div className="h-[2px] bg-red-500 relative">
                      <div className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-red-500" />
                    </div>
                  </div>
                )}

                {/* event chips */}
                {placed.map((p) => {
                  const top = Math.max(0, ((p.start - hourStart * 60) / 60) * HOUR_PX);
                  const height = Math.min(
                    gridH - top,
                    Math.max(20, ((p.end - Math.max(p.start, hourStart * 60)) / 60) * HOUR_PX)
                  );
                  const wPct = 100 / p.lanes;
                  const cancelled = p.ev.status === "cancelled";
                  const hex = familyHex(p.ev.event_type);
                  return (
                    <button
                      key={p.ev.id}
                      onClick={() => router.push(`/admin-panel/events/${p.ev.id}`)}
                      title={p.ev.title}
                      className={`absolute rounded-[6px] pl-2 pr-1 py-1 text-left overflow-hidden
                        transition-opacity active:opacity-70
                        ${cancelled ? "opacity-40" : ""}`}
                      style={{
                        top,
                        height,
                        left: `${p.lane * wPct + 0.4}%`,
                        width: `${wPct - 0.8}%`,
                        backgroundColor: `${hex}14`,
                        boxShadow: `inset 3px 0 0 ${hex}`,
                        color: hex,
                      }}
                    >
                      <p className={`font-body text-[10px] font-semibold leading-tight line-clamp-2
                        ${cancelled ? "line-through" : ""}`}>
                        {p.ev.title}
                      </p>
                      {height >= 34 && (
                        <p className="font-body text-[9px] mt-0.5 opacity-80">
                          {timeRangeFmt(p.ev.scheduled_start!, p.ev.scheduled_end)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
