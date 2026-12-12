"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";
import Highlight from "@/components/ui/highlight";
import { useModuleSearch } from "@/components/dashboard/module-search";

export interface ClubRow {
  id: string;
  acronym: string;
  name: string;
  organisation: string;
  organisation_id: string | null;
  ca_split: boolean;
  courts: string[];
  events: { id: string; title: string; icon_name: string | null; icon_color: string | null }[];
}

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

// Table columns — Notion-style: resizable, reorderable, hideable
const TABLE_COLS = [
  { key: "club", label: "Club", w: 260, locked: true },
  { key: "organisation", label: "Organisation", w: 180 },
  { key: "courts", label: "Courts", w: 200 },
  { key: "events", label: "Events", w: 240 },
  { key: "ca_split", label: "CA Split", w: 100, defaultHidden: true },
] as const;
type ColKey = (typeof TABLE_COLS)[number]["key"];
const COL_BY_KEY = Object.fromEntries(TABLE_COLS.map((c) => [c.key, c])) as Record<
  ColKey,
  (typeof TABLE_COLS)[number]
>;
const LS_KEY = "tacit.clubs.table.v1";
const GROUP_OPTIONS = [
  { value: "none", label: "None" },
  { value: "organisation", label: "Organisation" },
  { value: "courts", label: "Courts" },
  { value: "ca_split", label: "CA split" },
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

const MAX_LINES = 5;

export default function ClubsDirectory({
  clubs,
  q = "",
}: {
  clubs: ClubRow[];
  q?: string;
}) {
  const router = useRouter();
  const mod = useModuleSearch();
  const liveQ = (mod ? mod.q : q).trim().toLowerCase();

  // Client-side search — every word must match somewhere on the row:
  // acronym, name, organisation, courts, linked events
  const filtered = useMemo(() => {
    if (!liveQ) return clubs;
    const words = liveQ.split(/\s+/).filter(Boolean);
    return clubs.filter((c) =>
      words.every((w) =>
        [
          c.acronym, c.name, c.organisation, c.courts.join(" "),
          c.events.map((e) => e.title).join(" "),
        ]
          .filter(Boolean).join(" ").toLowerCase().includes(w)
      )
    );
  }, [clubs, liveQ]);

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

  // Client-side pagination — the server sends every row; we reveal 50 at a
  // time via a scroll sentinel so the URL never needs ?page=.
  const PAGE = 50;
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [filtered]);
  const hasMore = shown < filtered.length;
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

  // Group-by: partition rows into labeled sections (order preserved)
  const groups = useMemo(() => {
    const paged = filtered.slice(0, shown);
    if (groupBy === "none") return [{ key: "all", label: null as string | null, items: paged }];
    const m = new Map<string, ClubRow[]>();
    for (const c of paged) {
      const key =
        groupBy === "organisation"
          ? c.organisation_id ? c.organisation : "No organisation"
          : groupBy === "courts"
            ? c.courts.length > 0 ? "Has courts" : "No courts"
            : groupBy === "ca_split"
              ? c.ca_split ? "CA split" : "Standard"
              : "none";
      m.set(key, [...(m.get(key) ?? []), c]);
    }
    return [...m.entries()].map(([key, items]) => ({ key, label: key, items }));
  }, [filtered, groupBy, shown]);

  const onHeaderDown = (key: ColKey, ev: React.PointerEvent) => {
    if ("locked" in COL_BY_KEY[key] && COL_BY_KEY[key].locked) return;
    startColDrag(key, ev, "data-colhead", "x");
  };

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  // Expanded relation cells — "+N more" reveals every line, Notion-style
  const [expandedCells, setExpandedCells] = useState<Set<string>>(new Set());
  const toggleCell = (key: string, ev: React.MouseEvent) => {
    ev.stopPropagation();
    setExpandedCells((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };
  const toggleGroup = (key: string) =>
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  const td =
    "px-4 py-2.5 font-body text-[13px] text-brand-grey align-top overflow-hidden";
  const wrap = (c: React.ReactNode) => (
    <span className="block line-clamp-2 leading-5 min-w-0">{c}</span>
  );

  const renderRow = (c: ClubRow): React.ReactNode => {
    const cells: Record<ColKey, React.ReactNode> = {
      club: (
        <td
          key="club"
          className="sticky left-0 z-10 px-4 py-2.5 align-top overflow-hidden transition-colors
            bg-white group-hover:bg-brand-off-white
            shadow-[inset_-1px_0_0_0_rgba(120,119,116,0.25)]"
        >
          <span className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-full bg-brand-burgundy/[0.08]
              flex items-center justify-center font-heading font-bold
              text-brand-burgundy shrink-0 px-1">
              <span className={`leading-none truncate ${c.acronym.length <= 3 ? "text-[10px]" : c.acronym.length <= 6 ? "text-[8px]" : "text-[7px]"}`}>
                {c.acronym || "—"}
              </span>
            </span>
            <span className="min-w-0">
              <span className="block font-body text-[13px] font-medium text-brand-navy
                leading-5 line-clamp-2 min-w-0">
                <Highlight text={c.name || c.acronym} query={liveQ} />
              </span>
            </span>
          </span>
        </td>
      ),
      organisation: (
        <td key="organisation" className={td}>
          {c.organisation_id ? (
            <Link
              href={`/admin-panel/organisations/${c.organisation_id}`}
              onClick={(ev) => ev.stopPropagation()}
              className="flex items-center gap-1.5 leading-5 font-medium text-brand-navy
                hover:text-brand-burgundy hover:underline min-w-0"
            >
              <NotionIcon name="building" color="orange" size={13} />
              <span className="truncate min-w-0">{c.organisation}</span>
            </Link>
          ) : "—"}
        </td>
      ),
      courts: (
        <td key="courts" className={td}>
          {c.courts.length === 0 ? (
            "—"
          ) : (
            <>
              {(expandedCells.has(`${c.id}:courts`) ? c.courts : c.courts.slice(0, MAX_LINES)).map((n, i) => (
                <span key={i} className="block leading-5 min-w-0 truncate">{n}</span>
              ))}
              {c.courts.length > MAX_LINES && (
                <button
                  onClick={(ev) => toggleCell(`${c.id}:courts`, ev)}
                  className="block font-body text-[11px] text-brand-grey/60 leading-5
                    hover:text-brand-burgundy transition-colors"
                >
                  {expandedCells.has(`${c.id}:courts`)
                    ? "Show less"
                    : `+${c.courts.length - MAX_LINES} more`}
                </button>
              )}
            </>
          )}
        </td>
      ),
      events: (
        <td key="events" className={td}>
          {c.events.length === 0 ? (
            "—"
          ) : (
            <>
              {(expandedCells.has(`${c.id}:events`) ? c.events : c.events.slice(0, MAX_LINES)).map((e) => (
                <Link
                  key={e.id}
                  href={`/admin-panel/events/${e.id}`}
                  onClick={(ev) => ev.stopPropagation()}
                  className="flex items-center gap-1.5 leading-5 font-medium text-brand-navy
                    hover:text-brand-burgundy hover:underline min-w-0"
                >
                  <NotionIcon name={e.icon_name} color={e.icon_color} fallback="calendar" size={13} />
                  <span className="truncate min-w-0">{e.title}</span>
                </Link>
              ))}
              {c.events.length > MAX_LINES && (
                <button
                  onClick={(ev) => toggleCell(`${c.id}:events`, ev)}
                  className="block font-body text-[11px] text-brand-grey/60 leading-5
                    hover:text-brand-burgundy transition-colors"
                >
                  {expandedCells.has(`${c.id}:events`)
                    ? "Show less"
                    : `+${c.events.length - MAX_LINES} more`}
                </button>
              )}
            </>
          )}
        </td>
      ),
      ca_split: (
        <td key="ca_split" className={td}>
          {c.ca_split ? (
            <span className="inline-block font-body text-[11px] px-2.5 py-1 rounded-full
              bg-brand-navy/10 text-brand-navy whitespace-nowrap">
              Yes
            </span>
          ) : "—"}
        </td>
      ),
    };
    return (
      <tr
        key={c.id}
        tabIndex={0}
        role="link"
        aria-label={c.name || c.acronym}
        onKeyDown={(ev) => {
          if (ev.key !== "Enter" && ev.key !== " ") return;
          ev.preventDefault();
          router.push(`/admin-panel/clubs/${c.id}`);
        }}
        onClick={() => router.push(`/admin-panel/clubs/${c.id}`)}
        className="group cursor-pointer transition-colors divide-x divide-brand-grey/10
          hover:bg-brand-off-white/60"
      >
        {visibleCols.map((k) => cells[k])}
      </tr>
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
            style={{
              width: `max(100%, ${visibleCols.reduce((a, k) => a + (colWidths[k] ?? COL_BY_KEY[k].w), 0)}px)`,
            }}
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
                      ${k === "club"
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
                            text-brand-navy transition-colors"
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
                  {!collapsedGroups.has(g.key) && g.items.map((c) => renderRow(c))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="px-4 py-10 text-center font-body text-sm text-brand-grey">
              {liveQ
                ? <>No clubs match &ldquo;{liveQ}&rdquo;. <button onClick={() => mod ? mod.setQ("") : router.push("/admin-panel/clubs")} className="text-brand-burgundy underline">Clear search</button></>
                : "No clubs."}
            </p>
          )}
        </div>
        {/* Sentinel outside the x-scroll container — fires at any
            horizontal scroll position */}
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

      {/* Grouped card list — mobile */}
      <motion.div variants={list} initial="hidden" animate="show" className="sm:hidden space-y-2">
        {filtered.slice(0, shown).map((c) => (
          <motion.div key={c.id} variants={row}>
            <Link
              href={`/admin-panel/clubs/${c.id}`}
              className="block bg-white rounded-2xl border border-brand-grey/10 p-4
                active:bg-brand-off-white transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-brand-burgundy/[0.08]
                  flex items-center justify-center font-heading font-bold
                  text-brand-burgundy shrink-0 px-1">
                  <span className={`leading-none truncate ${c.acronym.length <= 3 ? "text-xs" : c.acronym.length <= 6 ? "text-[9px]" : "text-[8px]"}`}>
                    {c.acronym || "—"}
                  </span>
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-[15px] font-medium text-brand-navy truncate">
                    <Highlight text={c.name || c.acronym || "Unnamed club"} query={liveQ} />
                  </p>
                  <p className="font-body text-[12px] text-brand-grey truncate">
                    {c.organisation}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-body text-[11px] text-brand-grey">
                    {c.courts.length} courts · {c.events.length} events
                  </p>
                </div>
              </div>
            </Link>
          </motion.div>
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
    </>
  );
}

// View settings — lives in the tabs row (with search/sort/filter), controls the table
export function ClubsViewMenu() {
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
