"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";
import { offeringOf } from "@/lib/finance";

export interface DirectoryEvent {
  id: string;
  title: string;
  status: string;
  scheduled_start: string | null;
  scheduled_end: string | null;
  event_type: string | null;
  product_code: string | null;
  court_name: string | null;
  kind: "container" | "session" | "enrollment" | "standalone";
  children: number;
  students: number;
  student_names: string[];
  icon_name: string | null;
  icon_color: string | null;
  coaches: string[];
  organisations: string[];
  areas: string[];
  club_acronyms: string[];
  parent_id: string | null;
  parent_title: string | null;
  created_at: string | null;
  updated_at: string | null;
  created_by_name: string | null;
  updated_by_name: string | null;
  coach_levels: string[];
}

const TZ = "Asia/Jakarta"; // WIB — Tacit Padel operates in Jakarta

const statusColors: Record<string, string> = {
  confirmed: "bg-brand-green/10 text-brand-green",
  inbox: "bg-brand-grey/10 text-brand-grey",
  rearrange: "bg-brand-yellow/20 text-brand-burgundy",
  pending: "bg-brand-yellow/20 text-brand-burgundy",
  payment_processing: "bg-brand-navy/10 text-brand-navy",
  cancelled: "bg-red-500/10 text-red-600",
};

// Tacit product colors — row accent bars:
// navy = Player Academy, green = Coaching Academy, burgundy = Tacit core
// (lessons), grey = Community/Life Academy, yellow = brand accent (socials)
const productBars: Record<string, string> = {
  pa: "bg-brand-navy",
  ca: "bg-brand-green",
  la: "bg-brand-grey",
  pl: "bg-brand-burgundy",
  ol: "bg-brand-burgundy",
  hl: "bg-brand-burgundy",
  ts: "bg-brand-yellow",
  mt: "bg-brand-yellow",
  pc: "bg-brand-yellow",
  bc: "bg-brand-yellow",
  pf: "bg-brand-yellow",
};

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const dayLabelFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, weekday: "short", day: "numeric", month: "short",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});

function dayKeyOf(iso: string) {
  return dayKey.format(new Date(iso));
}
function sectionLabel(key: string) {
  const today = dayKey.format(new Date());
  const tomorrow = dayKey.format(new Date(Date.now() + 86400000));
  const yesterday = dayKey.format(new Date(Date.now() - 86400000));
  if (key === today) return "Today";
  if (key === tomorrow) return "Tomorrow";
  if (key === yesterday) return "Yesterday";
  return dayLabelFmt.format(new Date(`${key}T00:00:00+07:00`));
}

// Strip Notion artifacts: straight+curly quotes, "???" placeholders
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

const TYPE_LABELS: Record<string, string> = {
  private_lesson: "Private Lesson",
  open_lesson: "Open Lessons",
  hybrid_lesson: "Hybrid Lessons",
  clinic: "Clinic",
  match_with_coach: "Match with Coach",
  play_with_coach: "Play with Coach",
  player_academy: "Player Academy",
  coaches_academy: "Coaches Academy",
  beat_the_coach: "Beat the Coach",
  tacit_socials: "Tacit Socials",
  mini_tournaments: "Mini Tournaments",
  padel_foundations: "Padel Foundations",
  overseas_club: "Overseas Club",
  promo: "Promo",
};

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "2-digit", month: "short", year: "2-digit",
});

// Table columns — Notion-style: resizable, reorderable, hideable
const TABLE_COLS = [
  { key: "event", label: "Event", w: 300, locked: true },
  { key: "parent", label: "Parent Event", w: 170 },
  { key: "sub", label: "Sub Event", w: 96 },
  { key: "offering", label: "Offering", w: 130 },
  { key: "scheduled", label: "Scheduled", w: 140 },
  { key: "status", label: "Status", w: 120 },
  { key: "orgs", label: "Organisations", w: 160 },
  { key: "venue", label: "Venue", w: 130 },
  { key: "areas", label: "Areas", w: 120 },
  { key: "coaches", label: "Coaches", w: 140 },
  { key: "students", label: "Students", w: 90 },
  { key: "coach_level", label: "Coach Level", w: 110, defaultHidden: true },
  { key: "created_by", label: "Created By", w: 130, defaultHidden: true },
  { key: "created_at", label: "Created Time", w: 150, defaultHidden: true },
  { key: "updated_by", label: "Updated By", w: 130, defaultHidden: true },
  { key: "updated_at", label: "Updated Time", w: 150, defaultHidden: true },
] as const;
type ColKey = (typeof TABLE_COLS)[number]["key"];
const COL_BY_KEY = Object.fromEntries(TABLE_COLS.map((c) => [c.key, c])) as Record<
  ColKey,
  (typeof TABLE_COLS)[number]
>;
const LS_KEY = "tacit.events.table.v1";
const GROUP_OPTIONS = [
  { value: "none", label: "None" },
  { value: "date", label: "Scheduled date" },
  { value: "status", label: "Status" },
  { value: "offering", label: "Offering" },
  { value: "areas", label: "Areas" },
] as const;

// ---- Shared view prefs: order / hidden / widths / group-by / view menu ----
interface TablePrefs {
  colOrder: ColKey[];
  setColOrder: React.Dispatch<React.SetStateAction<ColKey[]>>;
  hiddenCols: ColKey[];
  setHiddenCols: React.Dispatch<React.SetStateAction<ColKey[]>>;
  colWidths: Record<string, number>;
  setColWidths: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  groupBy: string;
  setGroupBy: React.Dispatch<React.SetStateAction<string>>;
  viewOpen: boolean;
  setViewOpen: React.Dispatch<React.SetStateAction<boolean>>;
  dragging: ColKey | null;
  dragKey: React.MutableRefObject<ColKey | null>;
  startColDrag: (
    key: ColKey,
    ev: React.PointerEvent,
    attr: "data-colrow" | "data-colhead",
    axis: "x" | "y"
  ) => void;
}
const TablePrefsCtx = React.createContext<TablePrefs | null>(null);
function useTablePrefs() {
  const ctx = React.useContext(TablePrefsCtx);
  if (!ctx) throw new Error("useTablePrefs must be used within TablePrefsProvider");
  return ctx;
}

const DEFAULT_HIDDEN = TABLE_COLS.filter(
  (c) => "defaultHidden" in c && c.defaultHidden
).map((c) => c.key);

export function TablePrefsProvider({ children }: { children: React.ReactNode }) {
  const [colOrder, setColOrder] = useState<ColKey[]>(() => TABLE_COLS.map((c) => c.key));
  const [hiddenCols, setHiddenCols] = useState<ColKey[]>(DEFAULT_HIDDEN);
  const [colWidths, setColWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(TABLE_COLS.map((c) => [c.key, c.w]))
  );
  const [groupBy, setGroupBy] = useState<string>("none");
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [dragging, setDragging] = useState<ColKey | null>(null);
  const dragKey = useRef<ColKey | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (Array.isArray(p.order)) {
          const known = new Set<string>(TABLE_COLS.map((c) => c.key));
          setColOrder([
            ...p.order.filter((k: string) => known.has(k)),
            ...TABLE_COLS.map((c) => c.key).filter((k) => !p.order.includes(k)),
          ]);
        }
        if (Array.isArray(p.hidden)) {
          // Columns added since the prefs were saved start hidden again —
          // unless the user had explicitly un-hidden them before (they'd be
          // absent from stored order AND stored hidden).
          const storedOrder = new Set<string>(Array.isArray(p.order) ? p.order : []);
          const newlyAdded = DEFAULT_HIDDEN.filter((k) => !storedOrder.has(k));
          setHiddenCols([...new Set([...p.hidden, ...newlyAdded])]);
        }
        if (p.widths) setColWidths((w) => ({ ...w, ...p.widths }));
        if (p.groupBy) setGroupBy(p.groupBy);
      }
    } catch { /* ignore corrupt prefs */ }
    setPrefsLoaded(true);
  }, []);
  useEffect(() => {
    if (!prefsLoaded) return;
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ order: colOrder, hidden: hiddenCols, widths: colWidths, groupBy })
    );
  }, [colOrder, hiddenCols, colWidths, groupBy, prefsLoaded]);

  const reorderTo = (targetKey: ColKey) => {
    setColOrder((prev) => {
      const from = prev.indexOf(dragKey.current!);
      const to = prev.indexOf(targetKey);
      if (from === -1 || to === -1 || from === to) return prev;
      const next = [...prev];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };

  const startColDrag = (
    key: ColKey,
    ev: React.PointerEvent,
    attr: "data-colrow" | "data-colhead",
    axis: "x" | "y"
  ) => {
    ev.preventDefault();
    ev.stopPropagation();
    dragKey.current = key;
    setDragging(key);
    const onMove = (e2: PointerEvent) => {
      if (!dragKey.current) return;
      const els = [...document.querySelectorAll<HTMLElement>(`[${attr}]`)];
      const over = els.find((el) => {
        const b = el.getBoundingClientRect();
        return axis === "y"
          ? e2.clientY >= b.top && e2.clientY <= b.bottom
          : e2.clientX >= b.left && e2.clientX <= b.right;
      });
      if (!over) return;
      const target = over.dataset[attr === "data-colrow" ? "colrow" : "colhead"] as ColKey;
      if ("locked" in COL_BY_KEY[target] && COL_BY_KEY[target].locked) return;
      reorderTo(target);
    };
    const onUp = () => {
      dragKey.current = null;
      setDragging(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <TablePrefsCtx.Provider
      value={{
        colOrder, setColOrder, hiddenCols, setHiddenCols, colWidths, setColWidths,
        groupBy, setGroupBy, viewOpen, setViewOpen, dragging, dragKey, startColDrag,
      }}
    >
      {children}
    </TablePrefsCtx.Provider>
  );
}

export default function EventsDirectory({
  events,
}: {
  events: DirectoryEvent[];
}) {
  const router = useRouter();
  const {
    hiddenCols, colWidths, setColWidths, groupBy, dragging, startColDrag, colOrder,
  } = useTablePrefs();

  const visibleCols = colOrder.filter((k) => !hiddenCols.includes(k));

  const startResize = (key: ColKey, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = colWidths[key] ?? COL_BY_KEY[key].w;
    const onMove = (ev: PointerEvent) => {
      setColWidths((w) => ({ ...w, [key]: Math.max(56, startW + ev.clientX - startX) }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // iOS Calendar/Reminders-style date sections — grouped in the order
  // events arrive (sorted upstream), so "upcoming" shows Today first
  const sections = useMemo(() => {
    const map = new Map<string, DirectoryEvent[]>();
    for (const e of events) {
      const k = e.scheduled_start ? dayKeyOf(e.scheduled_start) : "unscheduled";
      const arr = map.get(k) ?? [];
      arr.push(e);
      map.set(k, arr);
    }
    return [...map.entries()];
  }, [events]);

  const statusPill = (s: string) => (
    <span
      className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize whitespace-nowrap ${
        statusColors[s] ?? statusColors.inbox
      }`}
    >
      {s.replace(/_/g, " ")}
    </span>
  );

  // Notion-style sub-items: children collapse under their parent row.
  // Orphans (parent filtered out of this result set) stay top-level.
  const eventIds = useMemo(() => new Set(events.map((e) => e.id)), [events]);
  const childrenOf = useMemo(() => {
    const m = new Map<string, DirectoryEvent[]>();
    for (const e of events) {
      if (e.parent_id && eventIds.has(e.parent_id)) {
        m.set(e.parent_id, [...(m.get(e.parent_id) ?? []), e]);
      }
    }
    for (const arr of m.values())
      arr.sort((a, b) => (a.scheduled_start ?? "9999").localeCompare(b.scheduled_start ?? "9999"));
    return m;
  }, [events, eventIds]);
  const topLevel = events.filter((e) => !(e.parent_id && eventIds.has(e.parent_id)));

  // Group-by: partition top-level rows into labeled sections (order preserved)
  const groups = useMemo(() => {
    if (groupBy === "none") return [{ key: "all", label: null as string | null, items: topLevel }];
    const m = new Map<string, DirectoryEvent[]>();
    for (const e of topLevel) {
      // Multi-relation group-by: an event appears in each of its area groups (Notion semantics)
      const keys =
        groupBy === "areas"
          ? (e.areas.length ? e.areas : ["No area"])
          : [
              groupBy === "date"
                ? e.scheduled_start ? dayKeyOf(e.scheduled_start) : "unscheduled"
                : groupBy === "status"
                  ? e.status || "none"
                  : groupBy === "offering"
                    ? (e.event_type && offeringOf(e.event_type)?.label) || "No offering"
                    : "none",
            ];
      for (const k of keys) m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()].map(([key, items]) => ({
      key,
      label:
        groupBy === "date"
          ? key === "unscheduled" ? "Unscheduled" : sectionLabel(key)
          : groupBy === "status"
            ? key.replace(/_/g, " ")
            : key,
      items,
    }));
  }, [topLevel, groupBy]);

  const onHeaderDown = (key: ColKey, ev: React.PointerEvent) => {
    if ("locked" in COL_BY_KEY[key] && COL_BY_KEY[key].locked) return;
    startColDrag(key, ev, "data-colhead", "x");
  };

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const toggleExpand = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  const toggleGroup = (key: string) =>
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  const td =
    "px-4 py-2.5 font-body text-[13px] text-brand-grey align-top overflow-hidden";
  // Text cells wrap to two lines, Notion-style
  const wrap = (c: React.ReactNode) => (
    <span className="block line-clamp-2 leading-5 min-w-0">{c}</span>
  );
  // Relation cells render one entry per line, Notion-style
  const lines = (names: string[]) =>
    names.length === 0
      ? "—"
      : names.map((n, i) => (
          <span key={i} className="block truncate leading-5">
            {n}
          </span>
        ));
  const renderRow = (e: DirectoryEvent, depth: number): React.ReactNode => {
    const kids = childrenOf.get(e.id) ?? [];
    const open = expanded.has(e.id);
    const cells: Record<ColKey, React.ReactNode> = {
      event: (
        <td
          key="event"
          className="sticky left-0 z-10 px-4 py-2.5 overflow-hidden bg-white
            group-hover:bg-brand-off-white transition-colors
            shadow-[inset_-1px_0_0_0_rgba(120,119,116,0.25)]"
        >
          <span className="flex items-center gap-1.5" style={{ paddingLeft: depth * 22 }}>
            {kids.length > 0 ? (
              <button
                onClick={(ev) => { ev.stopPropagation(); toggleExpand(e.id); }}
                className="w-5 h-5 rounded flex items-center justify-center shrink-0
                  text-brand-grey hover:bg-brand-grey/10 transition-colors"
                aria-label={open ? "Collapse" : "Expand"}
              >
                <svg
                  width="12" height="12" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`transition-transform duration-150 ${open ? "rotate-90" : ""}`}
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            ) : (
              <span className="w-5 shrink-0" />
            )}
            <NotionIcon name={e.icon_name} color={e.icon_color} size={14} chip />
            <span className="font-body text-[13px] font-medium text-brand-navy
              leading-5 line-clamp-2 min-w-0">
              {depth === 0 && e.parent_id && "↳ "}
              {clean(e.title)}
            </span>
          </span>
        </td>
      ),
      parent: <td key="parent" className={td}>{wrap(e.parent_title ? clean(e.parent_title) : "—")}</td>,
      sub: (
        <td key="sub" className={`${td} text-brand-navy tabular-nums`}>
          {e.children || "—"}
        </td>
      ),
      offering: (
        <td key="offering" className={td}>
          {wrap((e.event_type && offeringOf(e.event_type)?.label) ?? "—")}
        </td>
      ),
      scheduled: (
        <td key="scheduled" className={`${td} text-brand-navy`}>
          {wrap(
            e.scheduled_start
              ? `${dateFmt.format(new Date(e.scheduled_start))} · ${timeFmt.format(new Date(e.scheduled_start))}${
                  e.scheduled_end ? ` → ${timeFmt.format(new Date(e.scheduled_end))}` : ""}`
              : "—"
          )}
        </td>
      ),
      status: <td key="status" className="px-4 py-2.5 align-top overflow-hidden">{statusPill(e.status)}</td>,
      orgs: (
        <td key="orgs" className={td}>
          {lines(e.organisations)}
        </td>
      ),
      venue: (
        <td key="venue" className={td}>
          {wrap(e.court_name || e.club_acronyms.join(", ") || "—")}
        </td>
      ),
      areas: (
        <td key="areas" className={td}>
          {lines(e.areas)}
        </td>
      ),
      coaches: (
        <td key="coaches" className={td}>
          {lines(e.coaches)}
        </td>
      ),
      students: (
        <td key="students" className={td}>
          {lines(e.student_names)}
        </td>
      ),
      coach_level: (
        <td key="coach_level" className={td}>
          {lines(e.coach_levels.map((l) => l.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())))}
        </td>
      ),
      created_by: <td key="created_by" className={td}>{wrap(e.created_by_name ?? "—")}</td>,
      created_at: (
        <td key="created_at" className={td}>
          {wrap(
            e.created_at
              ? `${dateFmt.format(new Date(e.created_at))} · ${timeFmt.format(new Date(e.created_at))}`
              : "—"
          )}
        </td>
      ),
      updated_by: <td key="updated_by" className={td}>{wrap(e.updated_by_name ?? "—")}</td>,
      updated_at: (
        <td key="updated_at" className={td}>
          {wrap(
            e.updated_at
              ? `${dateFmt.format(new Date(e.updated_at))} · ${timeFmt.format(new Date(e.updated_at))}`
              : "—"
          )}
        </td>
      ),
    };
    return (
      <React.Fragment key={e.id}>
        <tr
          onClick={() => router.push(`/admin-panel/events/${e.id}`)}
          className="group cursor-pointer hover:bg-brand-off-white/60 transition-colors
            divide-x divide-brand-grey/10"
        >
          {visibleCols.map((k) => cells[k])}
        </tr>
        {open && kids.map((k) => renderRow(k, depth + 1))}
      </React.Fragment>
    );
  };

  return (
    <>
    {/* Notion-style table — desktop default */}
    <div className="hidden sm:block relative">
      <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-auto
        max-h-[calc(100dvh-11rem)]">
      <table
        className="table-fixed text-left border-collapse"
        style={{ width: visibleCols.reduce((a, k) => a + (colWidths[k] ?? COL_BY_KEY[k].w), 0) }}
      >
        <colgroup>
          {visibleCols.map((k) => (
            <col key={k} style={{ width: colWidths[k] ?? COL_BY_KEY[k].w }} />
          ))}
        </colgroup>
        <thead>
          <tr className="divide-x divide-brand-grey/10">
            {visibleCols.map((k) => (
              <th
                key={k}
                data-colhead={k}
                onPointerDown={(e) => onHeaderDown(k, e)}
                className={`sticky top-0 bg-white px-4 py-2.5 font-body text-[11px] font-semibold
                  uppercase tracking-wider whitespace-nowrap select-none cursor-grab
                  active:cursor-grabbing transition-colors
                  border-b border-brand-grey/15
                  ${k === "event"
                    ? "left-0 z-30 shadow-[inset_0_-1px_0_0_rgba(120,119,116,0.25),inset_-1px_0_0_0_rgba(120,119,116,0.25)]"
                    : "z-20 shadow-[inset_0_-1px_0_0_rgba(120,119,116,0.25)]"}
                  ${dragging === k ? "text-brand-burgundy bg-brand-burgundy/5" : "text-brand-grey"}`}
              >
                <span className="block truncate pr-2">{COL_BY_KEY[k].label}</span>
                <span
                  onPointerDown={(e) => startResize(k, e)}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute -right-1 top-0 z-10 h-full w-2.5 cursor-col-resize
                    hover:bg-brand-burgundy/25 active:bg-brand-burgundy/40 rounded"
                  />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-grey/10">
          {groups.map((g) => (
            <React.Fragment key={g.key}>
              {g.label !== null && (
                <tr className="bg-brand-off-white/70 hover:bg-brand-off-white transition-colors">
                  <td colSpan={visibleCols.length} className="px-4 py-2.5">
                    <button
                      onClick={() => toggleGroup(g.key)}
                      className="flex items-center gap-2 font-body text-[13px] font-semibold
                        text-brand-navy capitalize
                        transition-colors"
                      aria-label={collapsedGroups.has(g.key) ? "Expand group" : "Collapse group"}
                    >
                      <svg
                        width="13" height="13" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                        strokeLinejoin="round"
                        className={`text-brand-grey transition-transform duration-150 ${
                          collapsedGroups.has(g.key) ? "" : "rotate-90"
                        }`}
                      >
                        <path d="M9 6l6 6-6 6" />
                      </svg>
                      {g.label}
                      <span className="font-normal text-brand-grey"> · {g.items.length}</span>
                    </button>
                  </td>
                </tr>
              )}
              {!collapsedGroups.has(g.key) && g.items.map((e) => renderRow(e, 0))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
      {events.length === 0 && (
        <p className="px-4 py-10 text-center font-body text-sm text-brand-grey">No events.</p>
      )}
      </div>
    </div>

    {/* Grouped card list — mobile */}
    <motion.div variants={list} initial="hidden" animate="show" className="sm:hidden">
      {sections.map(([key, items]) => (
        <div key={key}>
          {/* Sticky day header — iOS grouped list style */}
          <div
            className="sticky top-0 z-10 px-2 py-1.5
              bg-brand-off-white/90 backdrop-blur
              font-body text-xs font-semibold text-brand-grey uppercase tracking-wide"
          >
            {key === "unscheduled" ? "Unscheduled" : sectionLabel(key)}
          </div>
          <div className="bg-white rounded-2xl border border-brand-grey/10
            overflow-hidden divide-y divide-brand-grey/10">
            {items.map((e) => (
              <motion.div
                key={e.id}
                variants={row}
              >
              <Link
                href={`/admin-panel/events/${e.id}`}
                className="pl-0 pr-3 py-3 flex items-center gap-3
                  active:bg-brand-off-white transition-colors cursor-pointer block"
              >
                {/* Product color spine — flush with the card's left edge */}
                <span
                  className={`w-1 self-stretch rounded-r-full shrink-0 ${
                    e.product_code ? productBars[e.product_code] ?? "bg-brand-grey/20" : "bg-brand-grey/15"
                  }`}
                />
                {/* Notion page icon */}
                <div className="w-8 shrink-0 flex items-center justify-center">
                  <NotionIcon name={e.icon_name} color={e.icon_color} size={20} />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="font-body text-brand-navy font-medium truncate flex items-center gap-1.5">
                    {(e.kind === "session" || e.kind === "enrollment") && (
                      <span className="text-brand-grey/50 mr-0">↳</span>
                    )}
                    <span className="truncate">{clean(e.title)}</span>
                  </p>
                  <p className="font-body text-brand-grey text-[13px] truncate">
                    {[
                      e.scheduled_start && timeFmt.format(new Date(e.scheduled_start)),
                      e.court_name,
                      e.students > 0 && `${e.students} student${e.students === 1 ? "" : "s"}`,
                      e.children > 0 && `${e.children} item${e.children === 1 ? "" : "s"}`,
                    ].filter(Boolean).join(" · ") || (e.event_type?.replace(/_/g, " ") ?? "")}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {statusPill(e.status)}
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
    </>
  );
}

// View settings — lives in the tabs row (with search/sort/filter), controls the table
export function TableViewMenu() {
  const {
    colOrder, setColOrder, hiddenCols, setHiddenCols, setColWidths,
    groupBy, setGroupBy, viewOpen, setViewOpen, dragging, startColDrag,
  } = useTablePrefs();
  const onGripDown = (key: ColKey, ev: React.PointerEvent) =>
    startColDrag(key, ev, "data-colrow", "y");
  const customized = hiddenCols.length > 0 || groupBy !== "none";

  return (
    <div className="relative">
      <button
        onClick={() => setViewOpen((v) => !v)}
        aria-label="View settings"
        className={`relative w-9 h-9 rounded-full flex items-center justify-center border
          transition-all active:scale-95
          ${viewOpen || customized
            ? "bg-brand-navy text-brand-yellow border-brand-navy shadow-sm"
            : "bg-brand-navy/5 text-brand-navy border-brand-navy/10 hover:bg-brand-navy/10"}`}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 8h16M4 16h16" />
          <circle cx="9" cy="8" r="2" fill="currentColor" stroke="none" />
          <circle cx="15" cy="16" r="2" fill="currentColor" stroke="none" />
        </svg>
        {customized && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-brand-burgundy
            font-body text-[9px] font-semibold text-brand-off-white
            flex items-center justify-center">
            {hiddenCols.length + (groupBy !== "none" ? 1 : 0)}
          </span>
        )}
      </button>

      {viewOpen && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setViewOpen(false)} />
          <div
            className="absolute right-0 top-11 z-[80] w-[280px] bg-white rounded-2xl
              border border-brand-grey/15 shadow-2xl p-4 space-y-4"
          >
            <div className="flex items-center justify-between px-1">
              <h3 className="font-heading text-brand-navy text-xs tracking-wide uppercase">
                View
              </h3>
              <button
                onClick={() => {
                  setColOrder(TABLE_COLS.map((c) => c.key));
                  setHiddenCols([]);
                  setColWidths(Object.fromEntries(TABLE_COLS.map((c) => [c.key, c.w])));
                  setGroupBy("none");
                }}
                className="font-body text-xs text-brand-burgundy hover:underline"
              >
                Reset
              </button>
            </div>

            <div>
              <p className="font-body text-[11px] font-semibold text-brand-grey uppercase
                tracking-wider px-1 mb-1.5">
                Group by
              </p>
              <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10
                overflow-hidden">
                {GROUP_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    onClick={() => setGroupBy(o.value)}
                    className={`w-full flex items-center justify-between px-4 py-2.5
                      font-body text-[13px] text-left transition-colors
                      ${groupBy === o.value
                        ? "text-brand-navy font-medium bg-brand-burgundy/5"
                        : "text-brand-navy/70 hover:bg-brand-navy/5"}`}
                  >
                    {o.label}
                    {groupBy === o.value && (
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                        strokeLinejoin="round" className="text-brand-burgundy">
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-body text-[11px] font-semibold text-brand-grey uppercase
                tracking-wider px-1 mb-1.5">
                Columns
              </p>
              <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10
                overflow-hidden max-h-[280px] overflow-y-auto">
                {colOrder.map((k) => {
                  const col = COL_BY_KEY[k];
                  const hidden = hiddenCols.includes(k);
                  const locked = "locked" in col && col.locked;
                  return (
                    <motion.div
                      key={k}
                      data-colrow={k}
                      layout
                      transition={{ type: "spring", damping: 30, stiffness: 500 }}
                      className={`flex items-center gap-2.5 px-3.5 py-2.5
                        ${dragging === k ? "bg-brand-burgundy/5" : ""}`}
                    >
                      {!locked && (
                        <span
                          onPointerDown={(e) => onGripDown(k, e)}
                          className="shrink-0 cursor-grab active:cursor-grabbing
                            text-brand-grey/30 touch-none"
                          title="Drag to reorder"
                        >
                          <svg width="8" height="13" viewBox="0 0 8 13" fill="currentColor">
                            <circle cx="1.8" cy="1.8" r="1.2" /><circle cx="6.2" cy="1.8" r="1.2" />
                            <circle cx="1.8" cy="6.5" r="1.2" /><circle cx="6.2" cy="6.5" r="1.2" />
                            <circle cx="1.8" cy="11.2" r="1.2" /><circle cx="6.2" cy="11.2" r="1.2" />
                          </svg>
                        </span>
                      )}
                      <span className={`flex-1 font-body text-[13px] truncate
                        ${hidden ? "text-brand-grey/50" : "text-brand-navy"}
                        ${locked ? "font-medium" : ""}`}>
                        {col.label}
                      </span>
                      {locked ? (
                        <span className="font-body text-[10px] text-brand-grey/40">Always shown</span>
                      ) : (
                        <button
                          onClick={() =>
                            setHiddenCols((h) =>
                              hidden ? h.filter((x) => x !== k) : [...h, k]
                            )
                          }
                          role="switch"
                          aria-checked={!hidden}
                          aria-label={`${col.label} column`}
                          className={`relative w-[32px] h-[19px] rounded-full shrink-0
                            transition-colors duration-200
                            ${hidden ? "bg-brand-grey/25" : "bg-brand-burgundy"}`}
                        >
                          <span
                            className={`absolute left-[2px] top-[2px] w-[15px] h-[15px] rounded-full
                              bg-white shadow-sm transition-transform duration-200
                              ${hidden ? "" : "translate-x-[13px]"}`}
                          />
                        </button>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
