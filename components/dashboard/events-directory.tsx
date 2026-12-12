"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import NotionIcon, { notionColors } from "./notion-icon";
import { offeringOf } from "@/lib/finance";
import dynamic from "next/dynamic";
const EventsHourGrid = dynamic(
  () => import("./events-calendar").then((m) => m.EventsHourGrid),
  { ssr: false }
);
import SwipeableRow, { type SwipeAction } from "@/components/ui/swipeable-row";
import RowContextMenu from "@/components/ui/row-context-menu";
import SelectCheck from "@/components/ui/select-check";
import Highlight from "@/components/ui/highlight";
import SelectionBar from "@/components/ui/selection-bar";
import { useExpandNav } from "@/components/ui/expand-nav";
import { useToast } from "@/components/ui/toast";
import { useModuleSearch } from "@/components/dashboard/module-search";
import { callOrQueue, queuedDeletedIds, QUEUE_CHANGED } from "@/components/ui/offline-queue";
import { deleteEvent } from "@/app/admin-panel/(modules)/events/actions";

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
  parent_icon_name: string | null;
  parent_icon_color: string | null;
  created_at: string | null;
  updated_at: string | null;
  created_by_name: string | null;
  updated_by_name: string | null;
  coach_levels: string[];
  sales: { id: string; title: string; status: string | null }[];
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
  show: { transition: { staggerChildren: 0.04 } },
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
  racquet_transition: "Racquet Transition Programmes",
  childrens_programme: "Children's Programme",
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
  { key: "sub", label: "Sub Event", w: 200 },
  { key: "sales", label: "Sales", w: 200 },
  { key: "offering", label: "Offering", w: 175 },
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
  { value: "coaches", label: "Coaches" },
] as const;

// ---- Shared view prefs: order / hidden / widths / group-by / view menu ----
interface TablePrefs {
  layout: "table" | "calendar";
  setLayout: React.Dispatch<React.SetStateAction<"table" | "calendar">>;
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
  const [layout, setLayout] = useState<"table" | "calendar">("table");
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
        if (p.layout === "calendar" || p.layout === "table") setLayout(p.layout);
      }
    } catch { /* ignore corrupt prefs */ }
    setPrefsLoaded(true);
  }, []);
  useEffect(() => {
    if (!prefsLoaded) return;
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ order: colOrder, hidden: hiddenCols, widths: colWidths, groupBy, layout })
    );
  }, [colOrder, hiddenCols, colWidths, groupBy, layout, prefsLoaded]);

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
        layout, setLayout,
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
  q = "",
}: {
  events: DirectoryEvent[];
  q?: string;
}) {
  const router = useRouter();
  const expandNav = useExpandNav();
  const mod = useModuleSearch();
  const liveQ = (mod ? mod.q : q).trim().toLowerCase();
  const { info, error: toastError } = useToast();
  const deleteTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // Optimistic delete — hidden rows vanish instantly; Undo restores them.
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  // Hide rows whose delete is still sitting in the offline queue (queued
  // from a detail page), so they don't reappear as ghosts until synced.
  // On queue changes (cancel/sync), un-hide ids no longer queued — but
  // never touch ids hidden by in-flight optimistic deletes.
  const queuedIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const apply = () => {
      const qd = queuedDeletedIds("deleteEvent");
      setHiddenIds((prev) => {
        const n = new Set(prev);
        queuedIdsRef.current.forEach((id) => n.delete(id));
        qd.forEach((id) => n.add(id));
        return n;
      });
      queuedIdsRef.current = qd;
    };
    apply();
    window.addEventListener(QUEUE_CHANGED, apply);
    return () => window.removeEventListener(QUEUE_CHANGED, apply);
  }, []);
  const unhide = (ids: string[]) =>
    setHiddenIds((prev) => {
      const n = new Set(prev);
      ids.forEach((id) => n.delete(id));
      return n;
    });
  const doDelete = (e: DirectoryEvent) => doDeleteMany([e.id], clean(e.title));
  const doDeleteMany = (ids: string[], label: string) => {
    setHiddenIds((prev) => new Set([...prev, ...ids]));
    info(`Deleting ${label}…`, {
      label: "Undo",
      onClick: () => {
        ids.forEach((id) => clearTimeout(deleteTimers.current[id]));
        unhide(ids);
      },
    });
    ids.forEach((id) => {
      deleteTimers.current[id] = setTimeout(async () => {
        const r = await callOrQueue("deleteEvent", id, () => deleteEvent(id));
        if (r.queued) {
          info("Offline — delete queued, will sync when reconnected");
        } else if (r.error) {
          toastError(r.error);
          unhide([id]);
        } else router.refresh();
      }, 4800);
    });
  };
  const rowActions = (e: DirectoryEvent): SwipeAction[] => [{
    label: "Delete",
    color: "bg-red-600",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      </svg>
    ),
    onAction: () => doDelete(e),
  }];

  // Batch selection — null = not selecting. Entered via row context menu
  // ("Select") on mobile or right-click on a desktop table row.
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const selecting = selected !== null;
  const sel = selected ?? new Set<string>();
  const toggleSel = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev ?? []);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  const batchDelete = () => {
    const ids = [...sel];
    setSelected(null);
    doDeleteMany(ids, `${ids.length} event${ids.length === 1 ? "" : "s"}`);
  };
  useEffect(() => {
    if (!selecting) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [selecting]);

  const {
    layout, hiddenCols, colWidths, setColWidths, groupBy, dragging, startColDrag, colOrder,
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

  // Client-side search — every word must match somewhere on the row:
  // title, court, type/code, people, clubs, areas, linked sales, parent
  const filtered = useMemo(() => {
    if (!liveQ) return events;
    const words = liveQ.split(/\s+/).filter(Boolean);
    return events.filter((e) =>
      words.every((w) =>
        [
          e.title, e.court_name, e.status, e.event_type, e.product_code,
          e.student_names.join(" "), e.coaches.join(" "),
          e.organisations.join(" "), e.areas.join(" "),
          e.club_acronyms.join(" "), e.parent_title,
          e.sales.map((s) => s.title).join(" "),
          e.created_by_name, e.updated_by_name, e.coach_levels.join(" "),
        ]
          .filter(Boolean).join(" ").replace(/_/g, " ").toLowerCase()
          .includes(w)
      )
    );
  }, [events, liveQ]);

  // Client-side pagination — the server sends every row; we reveal 50 at a
  // time via a scroll sentinel so the URL never needs ?page=.
  const PAGE = 50;
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [filtered]);
  const hasMore = shown < filtered.length;
  // Sentinels live inside each scrollable view (desktop table + mobile list);
  // the observer watches whichever is rendered.
  const sentinelsRef = useRef<HTMLElement[]>([]);
  const addSentinel = (el: HTMLElement | null) => {
    if (el && !sentinelsRef.current.includes(el)) sentinelsRef.current.push(el);
  };
  useEffect(() => {
    if (!hasMore) return;
    const obs = new IntersectionObserver(
      (es) => { if (es.some((e) => e.isIntersecting)) setShown((s) => s + PAGE); },
      { rootMargin: "400px" }
    );
    sentinelsRef.current.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [hasMore, shown]);
  const loadMore = () => setShown((s) => s + PAGE);

  // iOS Calendar/Reminders-style date sections — grouped in the order
  // events arrive (sorted upstream), so "upcoming" shows Today first
  const sections = useMemo(() => {
    const map = new Map<string, DirectoryEvent[]>();
    for (const e of filtered.slice(0, shown)) {
      if (hiddenIds.has(e.id)) continue;
      const k = e.scheduled_start ? dayKeyOf(e.scheduled_start) : "unscheduled";
      const arr = map.get(k) ?? [];
      arr.push(e);
      map.set(k, arr);
    }
    return [...map.entries()];
  }, [filtered, shown, hiddenIds]);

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
  const eventIds = useMemo(() => new Set(filtered.map((e) => e.id)), [filtered]);
  const childrenOf = useMemo(() => {
    const m = new Map<string, DirectoryEvent[]>();
    for (const e of filtered) {
      if (hiddenIds.has(e.id)) continue;
      if (e.parent_id && eventIds.has(e.parent_id)) {
        m.set(e.parent_id, [...(m.get(e.parent_id) ?? []), e]);
      }
    }
    for (const arr of m.values())
      arr.sort((a, b) => (a.scheduled_start ?? "9999").localeCompare(b.scheduled_start ?? "9999"));
    return m;
  }, [filtered, eventIds, hiddenIds]);
  const topLevel = filtered.filter(
    (e) => !hiddenIds.has(e.id) && !(e.parent_id && eventIds.has(e.parent_id))
  );

  // Group-by: partition top-level rows into labeled sections (order preserved)
  const groups = useMemo(() => {
    const paged = topLevel.slice(0, shown);
    if (groupBy === "none") return [{ key: "all", label: null as string | null, items: paged }];
    const m = new Map<string, DirectoryEvent[]>();
    for (const e of paged) {
      // Multi-relation group-by: an event appears in each of its area groups (Notion semantics)
      const keys =
        groupBy === "areas"
          ? (e.areas.length ? e.areas : ["No area"])
          : groupBy === "coaches"
            ? (e.coaches.length ? e.coaches : ["No coach"])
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
  }, [topLevel, groupBy, shown]);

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
  // Relation cells render one entry per line, Notion-style, with the
  // entity's page icon (person / building / puzzle — orange like Notion)
  const lines = (names: string[], icon?: string) =>
    names.length === 0
      ? "—"
      : names.map((n, i) => (
          <span key={i} className="flex items-center gap-1.5 leading-5 min-w-0">
            {icon && <NotionIcon name={icon} color="orange" size={13} />}
            <span className="truncate min-w-0">{n}</span>
          </span>
        ));
  const renderRow = (e: DirectoryEvent, depth: number): React.ReactNode => {
    const kids = childrenOf.get(e.id) ?? [];
    const open = expanded.has(e.id);
    const cells: Record<ColKey, React.ReactNode> = {
      event: (
        <td
          key="event"
          className={`sticky left-0 z-10 px-4 py-2.5 overflow-hidden transition-colors
            shadow-[inset_-1px_0_0_0_rgba(120,119,116,0.25)]
            ${sel.has(e.id) ? "bg-brand-burgundy/5" : "bg-white group-hover:bg-brand-off-white"}`}
        >
          <span className="flex items-center gap-1.5" style={{ paddingLeft: depth * 22 }}>
            {selecting && <SelectCheck checked={sel.has(e.id)} />}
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
            <NotionIcon name={e.icon_name} color={e.icon_color} size={16} />
            <span className="font-body text-[13px] font-medium text-brand-navy
              leading-5 line-clamp-2 min-w-0">
              {depth === 0 && e.parent_id && "↳ "}
              <Highlight text={clean(e.title)} query={liveQ} />
            </span>
          </span>
        </td>
      ),
      parent: (
        <td key="parent" className={td}>
          {e.parent_id && e.parent_title ? (
            <Link
              href={`/admin-panel/events/${e.parent_id}`}
              onClick={(ev) => ev.stopPropagation()}
              className="flex items-center gap-1.5 leading-5 font-medium text-brand-navy
                hover:text-brand-burgundy hover:underline min-w-0"
            >
              <NotionIcon name={e.parent_icon_name} color={e.parent_icon_color} size={16} />
              <span className="line-clamp-2 min-w-0">{clean(e.parent_title)}</span>
            </Link>
          ) : "—"}
        </td>
      ),
      sub: (
        <td key="sub" className={td}>
          {kids.length === 0
            ? "—"
            : kids.map((k) => (
                <Link
                  key={k.id}
                  href={`/admin-panel/events/${k.id}`}
                  onClick={(ev) => ev.stopPropagation()}
                  className="flex items-center gap-1.5 leading-5 font-medium text-brand-navy
                    hover:text-brand-burgundy hover:underline"
                >
                  <NotionIcon name={k.icon_name} color={k.icon_color} size={16} />
                  <span className="truncate min-w-0">{clean(k.title)}</span>
                </Link>
              ))}
        </td>
      ),
      sales: (
        <td key="sales" className={td}>
          {e.sales.length === 0
            ? "—"
            : e.sales.map((s) => (
                <Link
                  key={s.id}
                  href={`/admin-panel/sales/${s.id}`}
                  onClick={(ev) => ev.stopPropagation()}
                  className="flex items-center gap-1.5 leading-5 font-medium text-brand-navy
                    hover:text-brand-burgundy hover:underline"
                >
                  <NotionIcon name="barcode" color="brown" size={16} />
                  <span className="truncate min-w-0">{clean(s.title)}</span>
                </Link>
              ))}
        </td>
      ),
      offering: (
        <td key="offering" className="px-4 py-2.5 align-top overflow-hidden">
          {(() => {
            const off = e.event_type ? offeringOf(e.event_type) : undefined;
            if (!off) return wrap("—");
            const cls: Record<string, string> = {
              lessons: "bg-brand-burgundy/10 text-brand-burgundy",
              social_events: "bg-brand-yellow/25 text-brand-burgundy",
              academies: "bg-brand-navy/10 text-brand-navy",
              legacy: "bg-brand-grey/10 text-brand-grey",
            };
            return (
              <span
                title={off.label}
                className={`inline-block max-w-full truncate font-body text-[11px] px-2.5 py-1
                  rounded-full whitespace-nowrap align-middle
                  ${cls[off.key] ?? "bg-brand-grey/10 text-brand-grey"}`}
              >
                {off.label}
              </span>
            );
          })()}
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
          {e.organisations.length === 0
            ? "—"
            : e.organisations.map((n, i) => (
                <span key={i} className="flex items-start gap-1.5 leading-5 min-w-0">
                  <NotionIcon name="building" color="orange" size={13} className="mt-0.5" />
                  <span className="line-clamp-2 min-w-0">{n}</span>
                </span>
              ))}
        </td>
      ),
      venue: (
        <td key="venue" className={td}>
          {wrap(e.court_name || e.club_acronyms.join(", ") || "—")}
        </td>
      ),
      areas: (
        <td key="areas" className={td}>
          {lines(e.areas, "puzzle")}
        </td>
      ),
      coaches: (
        <td key="coaches" className={td}>
          {lines(e.coaches, "person")}
        </td>
      ),
      students: (
        <td key="students" className={td}>
          {lines(e.student_names, "person")}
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
          tabIndex={0}
          role="link"
          aria-label={clean(e.title)}
          onKeyDown={(ev) => {
            if (ev.key !== "Enter" && ev.key !== " ") return;
            ev.preventDefault();
            if (selecting) toggleSel(e.id);
            else router.push(`/admin-panel/events/${e.id}`);
          }}
          onClick={(ev) => {
            if (selecting) toggleSel(e.id);
            else expandNav(`/admin-panel/events/${e.id}`, ev.currentTarget);
          }}
          onContextMenu={(ev) => {
            ev.preventDefault();
            navigator.vibrate?.(10);
            setSelected((prev) => {
              const n = new Set(prev ?? []);
              n.add(e.id);
              return n;
            });
          }}
          className={`group cursor-pointer transition-colors divide-x divide-brand-grey/10
            ${sel.has(e.id) ? "bg-brand-burgundy/5" : "hover:bg-brand-off-white/60"}`}
        >
          {visibleCols.map((k) => cells[k])}
        </tr>
        {open && kids.map((k) => renderRow(k, depth + 1))}
      </React.Fragment>
    );
  };

  if (layout === "calendar") return <EventsCalendar events={filtered} />;

  return (
    <>
    {liveQ && (
      <p className="px-1 pb-3 font-body text-[13px] text-brand-grey">
        {filtered.length} result{filtered.length === 1 ? "" : "s"} for &ldquo;{liveQ}&rdquo;
      </p>
    )}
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
      {filtered.length === 0 && (
        <p className="px-4 py-10 text-center font-body text-sm text-brand-grey">
          {liveQ
            ? <>No events match &ldquo;{liveQ}&rdquo;. <button onClick={() => mod ? mod.setQ("") : router.push("/admin-panel/events")} className="text-brand-burgundy underline">Clear search</button></>
            : "No events."}
        </p>
      )}
      {hasMore && (
        <button
          ref={addSentinel}
          onClick={loadMore}
          className="w-full py-3 text-center font-body text-xs text-brand-grey
            hover:text-brand-burgundy transition-colors"
        >
          Loading more…
        </button>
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
            {items.map((e) => {
              const inner = (
                <>
                  {selecting && <SelectCheck checked={sel.has(e.id)} />}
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
                      <span className="truncate"><Highlight text={clean(e.title)} query={liveQ} /></span>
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
                </>
              );
              return (
              <motion.div
                key={e.id}
                variants={row}
                layout
              >
              {selecting ? (
                <button
                  onClick={() => toggleSel(e.id)}
                  className={`w-full text-left pl-3 pr-3 py-3 flex items-center gap-3
                    transition-colors cursor-pointer
                    ${sel.has(e.id) ? "bg-brand-burgundy/5" : "active:bg-brand-off-white"}`}
                >
                  {inner}
                </button>
              ) : (
              <RowContextMenu
                title={clean(e.title)}
                actions={[
                  {
                    label: "Open event",
                    onAction: () => router.push(`/admin-panel/events/${e.id}`),
                  },
                  {
                    label: "Copy title",
                    onAction: () => navigator.clipboard.writeText(clean(e.title)),
                  },
                  {
                    label: "Select",
                    onAction: () => setSelected(new Set([e.id])),
                  },
                  {
                    label: "Delete event",
                    destructive: true,
                    onAction: () => doDelete(e),
                  },
                ]}
              >
              <SwipeableRow actions={rowActions(e)}>
              <Link
                href={`/admin-panel/events/${e.id}`}
                onClick={(ev) => {
                  ev.preventDefault();
                  expandNav(`/admin-panel/events/${e.id}`, ev.currentTarget);
                }}
                className="pl-0 pr-3 py-3 flex items-center gap-3
                  active:bg-brand-off-white transition-colors cursor-pointer block"
              >
                {inner}
              </Link>
              </SwipeableRow>
              </RowContextMenu>
              )}
              </motion.div>
              );
            })}
          </div>
        </div>
      ))}
      {hasMore && (
        <button
          ref={addSentinel}
          onClick={loadMore}
          className="w-full py-4 text-center font-body text-xs text-brand-grey
            hover:text-brand-burgundy transition-colors"
        >
          Loading more…
        </button>
      )}
    </motion.div>

    <AnimatePresence>
      {selecting && (
        <SelectionBar
          count={sel.size}
          onSelectAll={() => setSelected(new Set(filtered.slice(0, shown).map((e) => e.id)))}
          onClear={() => setSelected(new Set())}
          onDelete={batchDelete}
          onDone={() => setSelected(null)}
        />
      )}
    </AnimatePresence>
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
                              bg-white shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]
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

/** Notion-style layout switcher — Table / Calendar. */
export function LayoutSwitcher() {
  const { layout, setLayout } = useTablePrefs();
  const opts = [
    ["table", "Table"],
    ["calendar", "Calendar"],
  ] as const;
  return (
    <div className="flex rounded-full bg-brand-navy/5 border border-brand-navy/10 p-0.5">
      {opts.map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => setLayout(k)}
          className={`min-h-[32px] px-3.5 rounded-full font-body text-[12px] font-medium
            transition-all active:scale-95
            ${layout === k
              ? "bg-white text-brand-navy shadow-sm"
              : "text-brand-grey hover:text-brand-navy"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Compact ⋯ menu housing the Table/Calendar layout switch — used on mobile. */
export function LayoutMenu() {
  const { layout, setLayout } = useTablePrefs();
  const [open, setOpen] = useState(false);
  const opts = [
    ["table", "Table"],
    ["calendar", "Calendar"],
  ] as const;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Layout options"
        className="w-9 h-9 rounded-full flex items-center justify-center border
          bg-brand-navy/5 text-brand-navy border-brand-navy/10
          hover:bg-brand-navy/10 transition-all active:scale-95"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" />
        </svg>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[70]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-[80] w-[190px] bg-white rounded-2xl
            border border-brand-grey/15 shadow-2xl p-2">
            <p className="px-3 pt-1.5 pb-1 font-body text-[10px] font-semibold uppercase
              tracking-wider text-brand-grey">
              Layout
            </p>
            <div className="rounded-xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
              {opts.map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => { setLayout(k); setOpen(false); }}
                  className={`w-full flex items-center justify-between px-4 py-2.5
                    font-body text-[13px] text-left transition-colors
                    ${layout === k
                      ? "text-brand-navy font-medium bg-brand-burgundy/5"
                      : "text-brand-navy/70 hover:bg-brand-navy/5"}`}
                >
                  {label}
                  {layout === k && (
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
        </>
      )}
    </div>
  );
}

/** Notion-style calendar — Month grid + Week/Day hour views, events placed by scheduled day (WIB). */
function EventsCalendar({ events }: { events: DirectoryEvent[] }) {
  // Month cursor + selected day as WIB dates (avoids TZ drift — all key math is UTC)
  const todayKey = dayKey.format(new Date());
  const [view, setView] = useState<"month" | "week" | "day">(() =>
    typeof window !== "undefined" && window.innerWidth < 640 ? "day" : "month"
  );
  const [cursor, setCursor] = useState(() => new Date()); // week/day anchor
  const [ym, setYm] = useState(() => ({
    y: parseInt(todayKey.slice(0, 4), 10),
    m: parseInt(todayKey.slice(5, 7), 10) - 1,
  }));
  const [selectedDay, setSelectedDay] = useState<string | null>(todayKey);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  const byDay = useMemo(() => {
    const m = new Map<string, DirectoryEvent[]>();
    for (const e of events) {
      if (!e.scheduled_start) continue;
      const k = dayKeyOf(e.scheduled_start);
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    for (const a of m.values())
      a.sort((x, y) => (x.scheduled_start ?? "").localeCompare(y.scheduled_start ?? ""));
    return m;
  }, [events]);
  const { y, m } = ym;
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" })
    .format(new Date(Date.UTC(y, m, 1)));
  const first = Date.UTC(y, m, 1);
  const startDow = new Date(first).getUTCDay(); // Sunday-first like iOS/Notion
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const weeks = Math.ceil((startDow + daysInMonth) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(first + (i - startDow) * 86400000);
    return {
      key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`,
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() === m,
    };
  });

  const nav = (d: number) =>
    setYm(({ y, m }) => {
      const t = new Date(Date.UTC(y, m + d, 1));
      return { y: t.getUTCFullYear(), m: t.getUTCMonth() };
    });
  const jumpToday = () => {
    setYm({ y: parseInt(todayKey.slice(0, 4), 10), m: parseInt(todayKey.slice(5, 7), 10) - 1 });
    setSelectedDay(todayKey);
  };

  // Week (Mon-start) / Day ranges for the hour-grid views
  const calDays = useMemo(() => {
    if (view === "day") return [cursor];
    const dow = (cursor.getDay() + 6) % 7; // Mon=0
    const mon = new Date(cursor);
    mon.setDate(cursor.getDate() - dow);
    return Array.from({ length: 7 }, (_, i) => {
      const x = new Date(mon);
      x.setDate(mon.getDate() + i);
      return x;
    });
  }, [view, cursor]);
  const calMonthFmt = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
  const periodLabel =
    view === "month"
      ? monthName
      : calMonthFmt.format(calDays[0]) === calMonthFmt.format(calDays[calDays.length - 1])
        ? calMonthFmt.format(calDays[0])
        : `${calMonthFmt.format(calDays[0])} – ${calMonthFmt.format(calDays[calDays.length - 1])}`;
  const shiftPeriod = (d: number) => {
    if (view === "month") return nav(d);
    const c = new Date(cursor);
    c.setDate(c.getDate() + d * (view === "week" ? 7 : 1));
    setCursor(c);
  };
  const goToday = () => (view === "month" ? jumpToday() : setCursor(new Date()));

  // Apple-style event bar: tinted pill, colored dot, time + title
  const tintOf = (c: string | null) => notionColors[c ?? "gray"] ?? notionColors.gray;
  const chip = (e: DirectoryEvent) => {
    const tint = tintOf(e.icon_color);
    return (
      <Link
        key={e.id}
        href={`/admin-panel/events/${e.id}`}
        title={clean(e.title)}
        style={{ backgroundColor: `${tint}14` }}
        className="group/chip flex items-center gap-1.5 rounded-lg px-1.5 py-[5px] min-w-0
          hover:brightness-95 active:brightness-90 transition-all"
      >
        <span
          className="w-[6px] h-[6px] rounded-full shrink-0"
          style={{ backgroundColor: tint }}
        />
        <span className="font-body text-[11px] font-medium leading-4 text-brand-navy
          min-w-0 truncate">
          {e.scheduled_start ? `${timeFmt.format(new Date(e.scheduled_start))} ` : ""}
          {clean(e.title)}
        </span>
      </Link>
    );
  };

  const selectedEvents = selectedDay ? byDay.get(selectedDay) ?? [] : [];
  const agendaLabel = selectedDay
    ? selectedDay === todayKey ? "Today" : dayLabelFmt.format(new Date(`${selectedDay}T00:00:00+07:00`))
    : null;

  return (
    <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
      {/* Header — period nav + Month/Week/Day options */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-brand-grey/10 flex-wrap">
        <p className="font-heading text-brand-navy text-[15px] tracking-wide">{periodLabel}</p>
        <div className="flex items-center gap-1 ml-2">
          <button type="button" onClick={() => shiftPeriod(-1)} aria-label="Previous"
            className="w-7 h-7 rounded-full bg-brand-navy/5 text-brand-navy
              flex items-center justify-center active:scale-95 transition-transform">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button type="button" onClick={() => shiftPeriod(1)} aria-label="Next"
            className="w-7 h-7 rounded-full bg-brand-navy/5 text-brand-navy
              flex items-center justify-center active:scale-95 transition-transform">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
        <div className="flex p-0.5 bg-brand-grey/[0.08] rounded-xl ml-auto">
          {(["month", "week", "day"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-3 py-1 rounded-[10px] font-body text-[12px] capitalize
                transition-all active:scale-[0.98]
                ${view === v
                  ? "bg-white text-brand-navy shadow-sm font-medium"
                  : "text-brand-grey hover:text-brand-navy"
                }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {view !== "month" && <EventsHourGrid events={events} days={calDays} />}

      {view === "month" && (
        <>
      {/* ── Mobile: iOS Calendar — dot grid + day agenda ── */}
      <div className="sm:hidden">
        <div className="grid grid-cols-7 border-b border-brand-grey/10">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <p key={i} className="py-2 text-center font-body text-[11px] font-semibold
              text-brand-grey uppercase">
              {d}
            </p>
          ))}
        </div>
        <div className="grid grid-cols-7 px-1 py-1">
          {cells.map((c) => {
            const dayEvents = byDay.get(c.key) ?? [];
            const isToday = c.key === todayKey;
            const isSel = c.key === selectedDay;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setSelectedDay(c.key)}
                className="flex flex-col items-center py-1.5 rounded-xl transition-colors
                  active:bg-brand-navy/5"
              >
                <span className={`w-8 h-8 flex items-center justify-center rounded-full
                  font-body text-[14px] leading-none
                  ${isToday
                    ? "bg-brand-burgundy text-brand-off-white font-semibold"
                    : isSel
                      ? "bg-brand-navy text-brand-off-white"
                      : c.inMonth ? "text-brand-navy" : "text-brand-grey/40"}`}>
                  {c.day}
                </span>
                <span className="flex gap-[3px] h-[6px] mt-1 items-center">
                  {dayEvents.slice(0, 3).map((e) => (
                    <NotionIcon key={e.id} name={e.icon_name} color={e.icon_color} size={5} />
                  ))}
                  {dayEvents.length > 3 && (
                    <span className="font-body text-[8px] leading-none text-brand-grey">+</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
        {/* Agenda for the selected day */}
        <div className="border-t border-brand-grey/10 px-4 py-3">
          {agendaLabel && (
            <p className="font-body text-[11px] font-semibold text-brand-grey uppercase
              tracking-wider mb-2">
              {agendaLabel}
            </p>
          )}
          {selectedEvents.length === 0 ? (
            <p className="font-body text-[13px] text-brand-grey/60 py-2">No events</p>
          ) : (
            <ul className="space-y-1.5">
              {selectedEvents.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/admin-panel/events/${e.id}`}
                    className="flex items-center gap-2.5 rounded-xl bg-brand-off-white/70
                      px-3 py-2.5 min-h-[44px] border border-brand-grey/10
                      active:bg-brand-navy/5 transition-colors"
                  >
                    <span className="shrink-0">
                      <NotionIcon name={e.icon_name} color={e.icon_color} size={16} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-body text-[13px] font-medium text-brand-navy truncate">
                        {clean(e.title)}
                      </span>
                      <span className="block font-body text-[11px] text-brand-grey/70">
                        {e.scheduled_start ? timeFmt.format(new Date(e.scheduled_start)) : ""}
                        {e.scheduled_end ? ` – ${timeFmt.format(new Date(e.scheduled_end))}` : ""}
                        {e.club_acronyms[0] ? ` · ${e.club_acronyms[0]}` : ""}
                      </span>
                    </span>
                    <svg width="7" height="12" viewBox="0 0 8 14" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                      className="shrink-0 text-brand-grey/40">
                      <path d="M1 1l6 6-6 6" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* ── Desktop: Apple Calendar-style grid ── */}
      <div className="hidden sm:block">
        <div className="grid grid-cols-7 px-2 pt-2 pb-1">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <p key={d} className="text-center font-body text-[11px] font-medium
              text-brand-grey">
              {d}
            </p>
          ))}
        </div>
        <div className="grid grid-cols-7 border-t border-brand-grey/10">
          {cells.map((c) => {
            const dayEvents = byDay.get(c.key) ?? [];
            const isToday = c.key === todayKey;
            const isSel = c.key === selectedDay;
            const open = expandedDay === c.key;
            const visible = open ? dayEvents : dayEvents.slice(0, 4);
            const more = dayEvents.length - visible.length;
            return (
              <div
                key={c.key}
                onClick={() => setSelectedDay(c.key)}
                className={`min-h-[104px] border-b border-r border-brand-grey/[0.07]
                  px-1.5 pt-1.5 pb-1 align-top cursor-pointer transition-colors
                  ${isSel
                    ? "bg-brand-burgundy/[0.04]"
                    : c.inMonth ? "bg-white hover:bg-brand-off-white/60" : "bg-brand-off-white/40"}`}
              >
                <p className={`mb-1 font-body text-[12px] leading-6
                  ${isToday
                    ? "w-6 h-6 rounded-full bg-brand-burgundy text-brand-off-white text-center font-semibold"
                    : c.inMonth ? "text-brand-navy pl-1" : "text-brand-grey/40 pl-1"}`}>
                  {c.day}
                </p>
                <div className="space-y-[3px]">
                  {visible.map(chip)}
                  {more > 0 && (
                    <button
                      type="button"
                      onClick={(ev) => { ev.stopPropagation(); setExpandedDay(open ? null : c.key); }}
                      className="w-full text-left px-1.5 font-body text-[10px] text-brand-grey
                        hover:text-brand-burgundy transition-colors"
                    >
                      {more} more…
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
