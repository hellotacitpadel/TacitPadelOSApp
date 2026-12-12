"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import Highlight from "@/components/ui/highlight";
import { useExpandNav } from "@/components/ui/expand-nav";
import { useModuleSearch } from "@/components/dashboard/module-search";
import NotionIcon from "./notion-icon";

export interface DirectoryEntry {
  id: string;
  item: string;
  sale_ref: string | null;
  record_type: string | null;
  direction: string | null;
  payment_status: string | null;
  audit_status: string | null;
  audit_batch: string | null;
  budget_categories: string[] | null;
  transaction_date: string | null;
  signed_amount_idr: number | null;
  icon_name: string | null;
  icon_color: string | null;
  created_at: string | null;
  updated_at: string | null;
  created_by_name: string | null;
  updated_by_name: string | null;
  person_name: string | null;
  parent_id: string | null;
  parent_item: string | null;
  sales: { id: string; title: string; icon_name: string | null; icon_color: string | null }[];
  areas: string[];
}

const TZ = "Asia/Jakarta";

const statusColors: Record<string, string> = {
  paid: "bg-brand-green/10 text-brand-green",
  reconciled: "bg-brand-navy/10 text-brand-navy",
  unpaid: "bg-red-500/10 text-red-600",
  deferred: "bg-brand-yellow/20 text-brand-burgundy",
};

const auditColors: Record<string, string> = {
  checked: "bg-brand-green/10 text-brand-green",
  in_progress: "bg-brand-yellow/20 text-brand-burgundy",
  blocked: "bg-red-500/10 text-red-600",
  not_started: "bg-brand-grey/10 text-brand-grey",
};

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
});
const dayLabelFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, weekday: "short", day: "numeric", month: "short",
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "2-digit", month: "short", year: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});

const idr = (n: number | null) =>
  n == null ? null : `Rp ${Math.abs(n * 1000).toLocaleString("id-ID")}`;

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

// Table columns — Notion-style: resizable, reorderable, hideable
const TABLE_COLS = [
  { key: "entry", label: "Entry", w: 300, locked: true },
  { key: "date", label: "Date", w: 150 },
  { key: "direction", label: "Direction", w: 110 },
  { key: "amount", label: "Amount", w: 140 },
  { key: "status", label: "Status", w: 120 },
  { key: "sales", label: "Sales", w: 240 },
  { key: "areas", label: "Areas", w: 140 },
  { key: "rectype", label: "Record Type", w: 130 },
  { key: "audit", label: "Audit", w: 120 },
  { key: "batch", label: "Batch", w: 120, defaultHidden: true },
  { key: "categories", label: "Categories", w: 190 },
  { key: "person", label: "Person", w: 160 },
  { key: "parent", label: "Parent", w: 240, defaultHidden: true },
  { key: "createdby", label: "Created By", w: 140, defaultHidden: true },
  { key: "created", label: "Created Time", w: 150 },
  { key: "updatedby", label: "Updated By", w: 140, defaultHidden: true },
  { key: "updated", label: "Updated Time", w: 150 },
] as const;
type ColKey = (typeof TABLE_COLS)[number]["key"];
const COL_BY_KEY = Object.fromEntries(TABLE_COLS.map((c) => [c.key, c])) as Record<
  ColKey,
  (typeof TABLE_COLS)[number]
>;
const LS_KEY = "tacit.ledger.table.v1";
const GROUP_OPTIONS = [
  { value: "none", label: "None" },
  { value: "date", label: "Transaction date" },
  { value: "status", label: "Status" },
  { value: "direction", label: "Direction" },
  { value: "rectype", label: "Record type" },
  { value: "categories", label: "Categories" },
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

export function LedgerTablePrefsProvider({ children }: { children: React.ReactNode }) {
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

export default function LedgerDirectory({
  entries,
  q = "",
}: {
  entries: DirectoryEntry[];
  q?: string;
}) {
  const router = useRouter();
  const expandNav = useExpandNav();
  const mod = useModuleSearch();
  const liveQ = (mod ? mod.q : q).trim().toLowerCase();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clearHref = useMemo(() => {
    const prm = new URLSearchParams(searchParams.toString());
    prm.delete("q");
    return `${pathname}?${prm.toString()}`;
  }, [pathname, searchParams]);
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

  // Client-side search — every word must match somewhere on the row:
  // item, refs, statuses, categories, person, linked sales/areas, amounts
  const filtered = useMemo(() => {
    if (!liveQ) return entries;
    const words = liveQ.split(/\s+/).filter(Boolean);
    return entries.filter((e) =>
      words.every((w) =>
        [
          e.item, e.sale_ref, e.audit_batch, e.record_type, e.direction,
          e.payment_status, e.audit_status, e.budget_categories?.join(" "),
          e.person_name, e.parent_item,
          e.sales.map((s) => s.title).join(" "), e.areas.join(" "),
          e.signed_amount_idr, e.created_by_name, e.updated_by_name,
        ]
          .filter((v) => v != null).join(" ").replace(/_/g, " ").toLowerCase()
          .includes(w)
      )
    );
  }, [entries, liveQ]);

  // Client-side pagination — reveal 50 at a time via a scroll sentinel.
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

  // iOS-style date sections for the mobile list
  const sections = useMemo(() => {
    const map = new Map<string, DirectoryEntry[]>();
    for (const e of filtered.slice(0, shown)) {
      const k = e.transaction_date ? dayKey.format(new Date(e.transaction_date)) : "undated";
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()];
  }, [filtered, shown]);

  const statusPill = (s: string) => (
    <span
      className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize whitespace-nowrap ${
        statusColors[s] ?? "bg-brand-grey/10 text-brand-grey"
      }`}
    >
      {s.replace(/_/g, " ")}
    </span>
  );

  // Group-by: partition rows into labeled sections (order preserved)
  const groups = useMemo(() => {
    const paged = filtered.slice(0, shown);
    if (groupBy === "none") return [{ key: "all", label: null as string | null, items: paged }];
    const m = new Map<string, DirectoryEntry[]>();
    for (const e of paged) {
      const keys =
        groupBy === "categories"
          ? e.budget_categories?.length ? e.budget_categories : ["No category"]
          : groupBy === "areas"
            ? e.areas.length ? e.areas : ["No area"]
            : [
                groupBy === "date"
                  ? e.transaction_date ? dayKey.format(new Date(e.transaction_date)) : "undated"
                  : groupBy === "status"
                    ? e.payment_status || "none"
                    : groupBy === "direction"
                      ? e.direction || "none"
                      : e.record_type || "none",
              ];
      for (const k of keys) m.set(k, [...(m.get(k) ?? []), e]);
    }
    return [...m.entries()].map(([key, items]) => ({
      key,
      label:
        groupBy === "date"
          ? key === "undated" ? "Undated" : sectionLabel(key)
          : key.replace(/_/g, " "),
      items,
    }));
  }, [filtered, groupBy, shown]);

  const onHeaderDown = (key: ColKey, ev: React.PointerEvent) => {
    if ("locked" in COL_BY_KEY[key] && COL_BY_KEY[key].locked) return;
    startColDrag(key, ev, "data-colhead", "x");
  };

  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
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

  const dateTimeCell = (iso: string | null) =>
    iso ? `${dateFmt.format(new Date(iso))} · ${timeFmt.format(new Date(iso))}` : "—";

  const renderRow = (e: DirectoryEntry): React.ReactNode => {
    const incoming = e.direction === "incoming";
    const cells: Record<ColKey, React.ReactNode> = {
      entry: (
        <td
          key="entry"
          className="sticky left-0 z-10 px-4 py-2.5 overflow-hidden bg-white
            group-hover:bg-brand-off-white transition-colors
            shadow-[inset_-1px_0_0_0_rgba(120,119,116,0.25)]"
        >
          <span className="flex items-center gap-1.5">
            <NotionIcon name={e.icon_name} color={e.icon_color} size={16} />
            <span className="min-w-0">
              <span className="block font-body text-[13px] font-medium text-brand-navy
                leading-5 truncate">
                <Highlight text={clean(e.item)} query={liveQ} />
              </span>
              <span className="block font-body text-[11px] text-brand-grey/60 leading-4 truncate">
                {e.sale_ref ?? ""}
              </span>
            </span>
          </span>
        </td>
      ),
      date: (
        <td key="date" className={td}>
          {wrap(dateTimeCell(e.transaction_date))}
        </td>
      ),
      direction: (
        <td key="direction" className={td}>
          {e.direction ? (
            <span
              className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize whitespace-nowrap ${
                incoming ? "bg-brand-green/10 text-brand-green" : "bg-red-500/10 text-red-600"
              }`}
            >
              {e.direction}
            </span>
          ) : "—"}
        </td>
      ),
      amount: (
        <td key="amount" className={`${td} text-right`}>
          <span
            className={`font-body text-[13px] font-semibold tabular-nums whitespace-nowrap ${
              e.direction ? (incoming ? "text-brand-green" : "text-red-600") : "text-brand-navy"
            }`}
          >
            {e.signed_amount_idr != null
              ? `${incoming ? "+" : e.direction ? "−" : ""}${idr(e.signed_amount_idr)}`
              : "—"}
          </span>
        </td>
      ),
      status: <td key="status" className={td}>{e.payment_status ? statusPill(e.payment_status) : "—"}</td>,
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
                  <NotionIcon name={s.icon_name} color={s.icon_color} size={16} />
                  <span className="truncate min-w-0">{clean(s.title)}</span>
                </Link>
              ))}
        </td>
      ),
      areas: (
        <td key="areas" className={td}>
          {e.areas.length === 0
            ? "—"
            : e.areas.map((n, i) => (
                <span key={i} className="flex items-start gap-1.5 leading-5 min-w-0">
                  <NotionIcon name="puzzle" color="orange" size={13} className="mt-0.5" />
                  <span className="line-clamp-2 min-w-0">{n}</span>
                </span>
              ))}
        </td>
      ),
      rectype: (
        <td key="rectype" className={`${td} capitalize`}>
          {wrap(e.record_type?.replace(/_/g, " ") ?? "—")}
        </td>
      ),
      audit: (
        <td key="audit" className={td}>
          {e.audit_status ? (
            <span
              className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize whitespace-nowrap ${
                auditColors[e.audit_status] ?? "bg-brand-grey/10 text-brand-grey"
              }`}
            >
              {e.audit_status.replace(/_/g, " ")}
            </span>
          ) : "—"}
        </td>
      ),
      batch: (
        <td key="batch" className={td}>{wrap(e.audit_batch ?? "—")}</td>
      ),
      categories: (
        <td key="categories" className={td}>
          {e.budget_categories?.length
            ? e.budget_categories.map((c) => (
                <span
                  key={c}
                  className="inline-block font-body text-[11px] px-2 py-0.5 rounded-md
                    bg-brand-burgundy/10 text-brand-burgundy mr-1 mb-0.5"
                >
                  {c}
                </span>
              ))
            : "—"}
        </td>
      ),
      person: (
        <td key="person" className={td}>
          {e.person_name ? (
            <span className="flex items-start gap-1.5 leading-5 min-w-0">
              <NotionIcon name="person" color="orange" size={13} className="mt-0.5" />
              <span className="line-clamp-2 min-w-0">{e.person_name}</span>
            </span>
          ) : "—"}
        </td>
      ),
      parent: (
        <td key="parent" className={td}>
          {e.parent_id && e.parent_item ? (
            <Link
              href={`/admin-panel/ledger/${e.parent_id}`}
              onClick={(ev) => ev.stopPropagation()}
              className="font-body text-[13px] text-brand-navy hover:text-brand-burgundy
                hover:underline underline-offset-2 block line-clamp-2 leading-5 min-w-0"
            >
              {clean(e.parent_item)}
            </Link>
          ) : "—"}
        </td>
      ),
      createdby: (
        <td key="createdby" className={td}>{wrap(e.created_by_name ?? "—")}</td>
      ),
      created: (
        <td key="created" className={td}>{wrap(dateTimeCell(e.created_at))}</td>
      ),
      updatedby: (
        <td key="updatedby" className={td}>{wrap(e.updated_by_name ?? "—")}</td>
      ),
      updated: (
        <td key="updated" className={td}>{wrap(dateTimeCell(e.updated_at))}</td>
      ),
    };
    return (
      <tr
        key={e.id}
        tabIndex={0}
        role="link"
        aria-label={clean(e.item)}
        onKeyDown={(ev) => {
          if (ev.key !== "Enter" && ev.key !== " ") return;
          ev.preventDefault();
          router.push(`/admin-panel/ledger/${e.id}`);
        }}
        onClick={(ev) => expandNav(`/admin-panel/ledger/${e.id}`, ev.currentTarget)}
        className="group cursor-pointer hover:bg-brand-off-white/60 transition-colors
          divide-x divide-brand-grey/10"
      >
        {visibleCols.map((k) => cells[k])}
      </tr>
    );
  };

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
                  active:cursor-grabbing transition-colors relative
                  border-b border-brand-grey/15
                  ${k === "entry"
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
                        text-brand-navy capitalize transition-colors"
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
              {!collapsedGroups.has(g.key) && g.items.map(renderRow)}
            </React.Fragment>
          ))}
        </tbody>
      </table>
      {filtered.length === 0 && (
        <div className="px-4 py-10 text-center">
          <p className="font-body text-sm text-brand-grey">
            {liveQ ? <>No entries match &ldquo;{liveQ}&rdquo;.</> : "No entries."}
          </p>
          {liveQ && (
            <button
              onClick={() => mod ? mod.setQ("") : router.push(clearHref)}
              className="inline-block mt-2 font-body text-[13px] font-semibold
                text-brand-burgundy px-3 py-1.5 rounded-lg active:bg-brand-burgundy/[0.06]"
            >
              Clear search
            </button>
          )}
        </div>
      )}
      {hasMore && (
        <button
          ref={addSentinel}
          onClick={loadMore}
          className="w-full py-3 text-center font-body text-xs text-brand-grey
            hover:text-brand-burgundy transition-colors"
        >
          Loading more… ({filtered.length - shown} remaining)
        </button>
      )}
      </div>
    </div>

    {/* iOS-style grouped cards — mobile */}
    <motion.div variants={list} initial="hidden" animate="show" className="sm:hidden">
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
                    onClick={(ev) => expandNav(`/admin-panel/ledger/${e.id}`, ev.currentTarget)}
                    className="pl-0 pr-3 py-3 flex items-center gap-3
                      active:bg-brand-off-white transition-colors cursor-pointer block"
                  >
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
                        <span className="truncate"><Highlight text={clean(e.item)} query={liveQ} /></span>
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
                          : "—"}
                      </span>
                      {e.payment_status && statusPill(e.payment_status)}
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
      {hasMore && (
        <button
          ref={addSentinel}
          onClick={loadMore}
          className="w-full py-3 text-center font-body text-xs text-brand-grey
            hover:text-brand-burgundy transition-colors"
        >
          Loading more… ({filtered.length - shown} remaining)
        </button>
      )}
    </motion.div>
    </>
  );
}

export function LedgerViewMenu() {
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
                        <path d="M20 6L9 17l-5-5" />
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
                overflow-hidden max-h-[300px] overflow-y-auto">
                {colOrder.map((k) => {
                  const col = COL_BY_KEY[k];
                  const locked = "locked" in col && col.locked;
                  const hidden = hiddenCols.includes(k);
                  return (
                    <motion.div
                      key={k}
                      data-colrow={k}
                      layout
                      transition={{ type: "spring", damping: 30, stiffness: 400 }}
                      className={`flex items-center gap-2 px-4 py-2.5
                        ${dragging === k ? "bg-brand-burgundy/5" : ""}`}
                    >
                      {locked ? (
                        <span className="w-4 shrink-0" />
                      ) : (
                        <span
                          onPointerDown={(e) => onGripDown(k, e)}
                          className="cursor-grab active:cursor-grabbing text-brand-grey/40
                            hover:text-brand-grey shrink-0 touch-none select-none"
                          aria-label={`Reorder ${col.label}`}
                        >
                          <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor">
                            <circle cx="2.5" cy="2" r="1.2" /><circle cx="7.5" cy="2" r="1.2" />
                            <circle cx="2.5" cy="7" r="1.2" /><circle cx="7.5" cy="7" r="1.2" />
                            <circle cx="2.5" cy="12" r="1.2" /><circle cx="7.5" cy="12" r="1.2" />
                          </svg>
                        </span>
                      )}
                      <span
                        className={`flex-1 font-body text-[13px]
                          ${hidden ? "text-brand-grey/50" : "text-brand-navy"}`}
                      >
                        {col.label}
                      </span>
                      {locked ? (
                        <span className="font-body text-[11px] text-brand-grey/50">
                          Always shown
                        </span>
                      ) : (
                        <button
                          onClick={() =>
                            setHiddenCols((h) =>
                              hidden ? h.filter((c) => c !== k) : [...h, k]
                            )
                          }
                          aria-label={`${hidden ? "Show" : "Hide"} ${col.label}`}
                          className={`relative w-8 h-[19px] rounded-full transition-colors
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
