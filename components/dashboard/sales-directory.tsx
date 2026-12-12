"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import Highlight from "@/components/ui/highlight";
import SwipeableRow, { type SwipeAction } from "@/components/ui/swipeable-row";
import RowContextMenu from "@/components/ui/row-context-menu";
import SelectCheck from "@/components/ui/select-check";
import SelectionBar from "@/components/ui/selection-bar";
import { usePendingSales } from "@/components/ui/pending-sales";
import { useExpandNav } from "@/components/ui/expand-nav";
import { useToast } from "@/components/ui/toast";
import { useModuleSearch } from "@/components/dashboard/module-search";
import { callOrQueue, queuedDeletedIds, QUEUE_CHANGED } from "@/components/ui/offline-queue";
import { deleteSale } from "@/app/admin-panel/(modules)/sales/actions";
import NotionIcon from "./notion-icon";

export interface DirectorySale {
  id: string;
  title: string;
  sale_ref: string | null;
  status: string;
  sale_type: string | null;
  sale_role: string | null;
  revenue_date: string | null;
  payment_channel: string | null;
  paid_to: string | null;
  payment_processing_status: string | null;
  final_charged_price_idr: number | null;
  icon_name: string | null;
  icon_color: string | null;
  created_at: string | null;
  group_sale_id: string | null;
  item_sale_id: string | null;
  tacit_pct: number | null;
  club_pct: number | null;
  coaches_fee_idr: number | null;
  court_rental_idr: number | null;
  created_by: string | null;
  updated_by: string | null;
  updated_at: string | null;
  payment_date: string | null;
  discount_reasons: string[] | null;
  discount_explanation: string | null;
  payment_verified_at: string | null;
  events: { id: string; title: string; icon_name: string | null; icon_color: string | null }[];
  areas: string[];
  /** Optimistic-create row — injected locally, not yet confirmed by the server */
  pending?: boolean;
}

const TZ = "Asia/Jakarta";

const statusColors: Record<string, string> = {
  confirmed: "bg-brand-green/10 text-brand-green",
  cancelled: "bg-red-500/10 text-red-600",
  late_cancellation: "bg-red-500/10 text-red-600",
  no_show: "bg-red-500/10 text-red-600",
};

// Sale types colored by their product family (Tacit brand palette)
const typeBars: Record<string, string> = {
  player_academy: "bg-brand-navy",
  coaches_academy: "bg-brand-green",
  private_lesson: "bg-brand-burgundy",
  hybrid_lesson: "bg-brand-burgundy/70",
  clinic: "bg-brand-burgundy/40",
  match_with_coach: "bg-brand-yellow",
  play_with_coach: "bg-brand-yellow",
  tacit_socials: "bg-brand-yellow",
  mini_tournaments: "bg-brand-yellow",
  beat_the_coach: "bg-brand-yellow",
  padel_foundations: "bg-brand-yellow",
  overseas_club: "bg-brand-grey/60",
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

export const idr = (n: number | null) =>
  n == null ? null : `Rp ${(n * 1000).toLocaleString("id-ID")}`;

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
  { key: "sale", label: "Sale", w: 300, locked: true },
  { key: "events", label: "Events", w: 240 },
  { key: "date", label: "Date", w: 150 },
  { key: "group", label: "Group", w: 240 },
  { key: "items", label: "Items", w: 240 },
  { key: "areas", label: "Areas", w: 140 },
  { key: "type", label: "Type", w: 160, defaultHidden: true },
  { key: "role", label: "Sale Role", w: 100 },
  { key: "tacitpct", label: "Tacit %", w: 80 },
  { key: "clubpct", label: "Club %", w: 80 },
  { key: "channel", label: "Channel", w: 130 },
  { key: "paidto", label: "Paid To", w: 110 },
  { key: "amount", label: "Amount", w: 130 },
  { key: "coachesfee", label: "Coaches Fee", w: 140 },
  { key: "courtrental", label: "Court Rental", w: 140 },
  { key: "status", label: "Status", w: 130 },
  { key: "processing", label: "Processing", w: 140, defaultHidden: true },
  { key: "discount", label: "Discount Reason", w: 200 },
  { key: "paymentdate", label: "Payment Date", w: 140 },
  { key: "verifiedby", label: "Payment Verified By", w: 160 },
  { key: "verifiedat", label: "Payment Verified At", w: 170 },
  { key: "createdby", label: "Created By", w: 140 },
  { key: "created", label: "Created Time", w: 150 },
  { key: "updatedby", label: "Updated By", w: 140 },
  { key: "updated", label: "Updated Time", w: 150 },
] as const;
type ColKey = (typeof TABLE_COLS)[number]["key"];
const COL_BY_KEY = Object.fromEntries(TABLE_COLS.map((c) => [c.key, c])) as Record<
  ColKey,
  (typeof TABLE_COLS)[number]
>;
const LS_KEY = "tacit.sales.table.v1";
const GROUP_OPTIONS = [
  { value: "none", label: "None" },
  { value: "date", label: "Revenue date" },
  { value: "status", label: "Status" },
  { value: "areas", label: "Areas" },
  { value: "type", label: "Type" },
  { value: "role", label: "Sale role" },
  { value: "channel", label: "Channel" },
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

export function SalesTablePrefsProvider({ children }: { children: React.ReactNode }) {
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

export default function SalesDirectory({
  sales,
  saleTitles = {},
  verifiedByNames = {},
  q = "",
}: {
  sales: DirectorySale[];
  /** sale id → title, for resolving the Group / Item self-relations */
  saleTitles?: Record<
    string,
    { title: string; icon_name: string | null; icon_color: string | null }
  >;
  /** sale id → person names who verified its payment */
  verifiedByNames?: Record<string, string[]>;
  q?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { info, error: toastError } = useToast();
  const { pending } = usePendingSales();
  const expandNav = useExpandNav();
  const mod = useModuleSearch();
  const liveQ = (mod ? mod.q : q).trim().toLowerCase();
  const allSales = useMemo(() => [...pending, ...sales], [pending, sales]);

  // Client-side search — every word must match somewhere on the row:
  // title, ref, statuses, payment details, linked events/areas, verifier names, amounts
  const filtered = useMemo(() => {
    if (!liveQ) return allSales;
    const words = liveQ.split(/\s+/).filter(Boolean);
    return allSales.filter((s) =>
      words.every((w) =>
        [
          s.title, s.sale_ref, s.status, s.sale_type, s.sale_role,
          s.payment_channel, s.paid_to, s.payment_processing_status,
          s.discount_explanation, s.discount_reasons?.join(" "),
          s.events.map((e) => e.title).join(" "), s.areas.join(" "),
          verifiedByNames[s.id]?.join(" "),
          s.final_charged_price_idr, s.coaches_fee_idr, s.court_rental_idr,
        ]
          .filter((v) => v != null).join(" ").replace(/_/g, " ").toLowerCase()
          .includes(w)
      )
    );
  }, [allSales, liveQ, verifiedByNames]);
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
      const qd = queuedDeletedIds("deleteSale");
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
  const doDelete = (s: DirectorySale) => doDeleteMany([s.id], clean(s.title));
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
        const r = await callOrQueue("deleteSale", id, () => deleteSale(id));
        if (r.queued) {
          info("Offline — delete queued, will sync when reconnected");
        } else if (r.error) {
          toastError(r.error);
          unhide([id]);
        } else router.refresh();
      }, 4800);
    });
  };
  const rowActions = (s: DirectorySale): SwipeAction[] => [{
    label: "Delete",
    color: "bg-red-600",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
      </svg>
    ),
    onAction: () => doDelete(s),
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
    doDeleteMany(ids, `${ids.length} sale${ids.length === 1 ? "" : "s"}`);
  };
  useEffect(() => {
    if (!selecting) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [selecting]);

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
    const map = new Map<string, DirectorySale[]>();
    for (const s of filtered.slice(0, shown + pending.length)) {
      if (hiddenIds.has(s.id)) continue;
      const k = s.revenue_date ? dayKey.format(new Date(s.revenue_date)) : "undated";
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()];
  }, [filtered, shown, hiddenIds, pending.length]);

  const statusPill = (s: string) => (
    <span
      className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize whitespace-nowrap ${
        statusColors[s] ?? "bg-brand-grey/10 text-brand-grey"
      }`}
    >
      {s.replace(/_/g, " ")}
    </span>
  );

  const savingChip = (
    <span
      className="inline-flex items-center gap-1.5 font-body text-[11px] px-2.5 py-1
        rounded-full bg-brand-navy/10 text-brand-navy whitespace-nowrap"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-brand-navy animate-pulse" />
      Saving…
    </span>
  );

  // Group-by: partition rows into labeled sections (order preserved)
  const groups = useMemo(() => {
    const paged = filtered
      .slice(0, shown + pending.length)
      .filter((s) => !hiddenIds.has(s.id));
    if (groupBy === "none") return [{ key: "all", label: null as string | null, items: paged }];
    const m = new Map<string, DirectorySale[]>();
    for (const s of paged) {
      const keys =
        groupBy === "areas"
          ? s.areas.length ? s.areas : ["No area"]
          : [
              groupBy === "date"
                ? s.revenue_date ? dayKey.format(new Date(s.revenue_date)) : "undated"
                : groupBy === "status"
                  ? s.status || "none"
                  : groupBy === "type"
                    ? s.sale_type || "none"
                    : groupBy === "role"
                      ? s.sale_role || "none"
                      : s.payment_channel || "none",
            ];
      for (const k of keys) m.set(k, [...(m.get(k) ?? []), s]);
    }
    return [...m.entries()].map(([key, items]) => ({
      key,
      label:
        groupBy === "date"
          ? key === "undated" ? "Undated" : sectionLabel(key)
          : groupBy === "type"
            ? TYPE_LABELS[key] ?? key.replace(/_/g, " ")
            : key.replace(/_/g, " "),
      items,
    }));
  }, [filtered, groupBy, shown, hiddenIds, pending.length]);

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

  const linkedSale = (id: string | null) =>
    id && saleTitles[id] ? (
      <Link
        href={`/admin-panel/sales/${id}`}
        onClick={(e) => e.stopPropagation()}
        className="font-body text-[13px] text-brand-navy hover:text-brand-burgundy
          hover:underline underline-offset-2 flex items-start gap-1.5 line-clamp-2 leading-5 min-w-0"
      >
        <NotionIcon
          name={saleTitles[id].icon_name}
          color={saleTitles[id].icon_color}
          size={14}
          className="shrink-0 mt-0.5"
        />
        <span className="min-w-0">{clean(saleTitles[id].title)}</span>
      </Link>
    ) : id ? (
      wrap(id.slice(0, 8))
    ) : (
      "—"
    );

  const renderRow = (s: DirectorySale): React.ReactNode => {
    const cells: Record<ColKey, React.ReactNode> = {
      sale: (
        <td
          key="sale"
          className={`sticky left-0 z-10 px-4 py-2.5 overflow-hidden transition-colors
            shadow-[inset_-1px_0_0_0_rgba(120,119,116,0.25)]
            ${sel.has(s.id) ? "bg-brand-burgundy/5" : "bg-white group-hover:bg-brand-off-white"}`}
        >
          <span className="flex items-center gap-1.5">
            {selecting && <SelectCheck checked={sel.has(s.id)} />}
            <NotionIcon name={s.icon_name} color={s.icon_color} fallback="barcode" size={16} />
            <span className="min-w-0">
              <span className="block font-body text-[13px] font-medium text-brand-navy
                leading-5 truncate">
                <Highlight text={clean(s.title)} query={liveQ} />
              </span>
              <span className="block font-body text-[11px] text-brand-grey/60 leading-4 truncate">
                {s.sale_role !== "revenue" ? s.sale_role : ""}
              </span>
            </span>
          </span>
        </td>
      ),
      events: (
        <td key="events" className={td}>
          {s.events.length === 0
            ? "—"
            : s.events.map((ev) => (
                <Link
                  key={ev.id}
                  href={`/admin-panel/events/${ev.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5 leading-5 font-medium text-brand-navy
                    hover:text-brand-burgundy hover:underline"
                >
                  <NotionIcon name={ev.icon_name} color={ev.icon_color} size={16} />
                  <span className="truncate min-w-0">{clean(ev.title)}</span>
                </Link>
              ))}
        </td>
      ),
      date: (
        <td key="date" className={td}>
          {wrap(dateTimeCell(s.revenue_date))}
        </td>
      ),
      group: <td key="group" className={td}>{linkedSale(s.group_sale_id)}</td>,
      items: <td key="items" className={td}>{linkedSale(s.item_sale_id)}</td>,
      areas: (
        <td key="areas" className={td}>
          {s.areas.length === 0
            ? "—"
            : s.areas.map((n, i) => (
                <span key={i} className="flex items-start gap-1.5 leading-5 min-w-0">
                  <NotionIcon name="puzzle" color="orange" size={13} className="mt-0.5" />
                  <span className="line-clamp-2 min-w-0">{n}</span>
                </span>
              ))}
        </td>
      ),
      type: (
        <td key="type" className={td}>
          {wrap(s.sale_type ? TYPE_LABELS[s.sale_type] ?? s.sale_type.replace(/_/g, " ") : "—")}
        </td>
      ),
      role: <td key="role" className={`${td} capitalize`}>{wrap(s.sale_role ?? "—")}</td>,
      tacitpct: (
        <td key="tacitpct" className={`${td} tabular-nums`}>
          {s.tacit_pct != null ? `${Math.round(s.tacit_pct * 100)}%` : "—"}
        </td>
      ),
      clubpct: (
        <td key="clubpct" className={`${td} tabular-nums`}>
          {s.club_pct != null ? `${Math.round(s.club_pct * 100)}%` : "—"}
        </td>
      ),
      channel: (
        <td key="channel" className={`${td} capitalize`}>
          {wrap(s.payment_channel?.replace(/_/g, " ") ?? "—")}
        </td>
      ),
      amount: (
        <td key="amount" className={`${td} text-right`}>
          <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums whitespace-nowrap">
            {idr(s.final_charged_price_idr) ?? "—"}
          </span>
        </td>
      ),
      coachesfee: (
        <td key="coachesfee" className={`${td} text-right tabular-nums whitespace-nowrap`}>
          {idr(s.coaches_fee_idr) ?? "—"}
        </td>
      ),
      courtrental: (
        <td key="courtrental" className={`${td} text-right tabular-nums whitespace-nowrap`}>
          {idr(s.court_rental_idr) ?? "—"}
        </td>
      ),
      status: <td key="status" className={td}>{s.pending ? savingChip : statusPill(s.status)}</td>,
      discount: (
        <td key="discount" className={td}>
          {wrap(
            s.discount_reasons?.length
              ? s.discount_reasons.join(", ")
              : s.discount_explanation ?? "—"
          )}
        </td>
      ),
      paymentdate: (
        <td key="paymentdate" className={td}>
          {wrap(s.payment_date ? dateFmt.format(new Date(s.payment_date)) : "—")}
        </td>
      ),
      verifiedby: (
        <td key="verifiedby" className={td}>
          {verifiedByNames[s.id]?.length
            ? verifiedByNames[s.id].map((n) => (
                <span key={n} className="flex items-start gap-1.5 leading-5 min-w-0">
                  <NotionIcon name="person" color="orange" size={13} className="mt-0.5" />
                  <span className="line-clamp-2 min-w-0">{n}</span>
                </span>
              ))
            : "—"}
        </td>
      ),
      verifiedat: (
        <td key="verifiedat" className={td}>
          {wrap(dateTimeCell(s.payment_verified_at))}
        </td>
      ),
      createdby: (
        <td key="createdby" className={td}>{wrap(s.created_by ?? "—")}</td>
      ),
      updatedby: (
        <td key="updatedby" className={td}>{wrap(s.updated_by ?? "—")}</td>
      ),
      updated: (
        <td key="updated" className={td}>{wrap(dateTimeCell(s.updated_at))}</td>
      ),
      paidto: (
        <td key="paidto" className={`${td} capitalize`}>
          {wrap(s.paid_to?.replace(/_/g, " ") ?? "—")}
        </td>
      ),
      processing: (
        <td key="processing" className={`${td} capitalize`}>
          {wrap(s.payment_processing_status?.replace(/_/g, " ") ?? "—")}
        </td>
      ),
      created: (
        <td key="created" className={td}>
          {wrap(dateTimeCell(s.created_at))}
        </td>
      ),
    };
    return (
      <tr
        key={s.id}
        tabIndex={s.pending ? undefined : 0}
        role="link"
        aria-label={clean(s.title)}
        onKeyDown={(ev) => {
          if (ev.key !== "Enter" && ev.key !== " ") return;
          ev.preventDefault();
          if (s.pending) return;
          if (selecting) toggleSel(s.id);
          else router.push(`/admin-panel/sales/${s.id}`);
        }}
        onClick={(ev) => {
          if (s.pending) return;
          if (selecting) toggleSel(s.id);
          else expandNav(`/admin-panel/sales/${s.id}`, ev.currentTarget);
        }}
        onContextMenu={(e) => {
          if (s.pending) return;
          e.preventDefault();
          navigator.vibrate?.(10);
          setSelected((prev) => {
            const n = new Set(prev ?? []);
            n.add(s.id);
            return n;
          });
        }}
        className={`group transition-colors divide-x divide-brand-grey/10
          ${s.pending
            ? "cursor-default opacity-60"
            : `cursor-pointer ${sel.has(s.id) ? "bg-brand-burgundy/5" : "hover:bg-brand-off-white/60"}`}`}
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
                  ${k === "sale"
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
            {liveQ ? <>No sales match &ldquo;{liveQ}&rdquo;.</> : "No sales."}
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
            {items.map((s) => {
              const inner = (
                <>
                  {selecting && !s.pending && <SelectCheck checked={sel.has(s.id)} />}
                  <span
                    className={`w-1 self-stretch rounded-r-full shrink-0 ${
                      s.sale_type ? typeBars[s.sale_type] ?? "bg-brand-grey/20" : "bg-brand-grey/15"
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-brand-navy font-medium truncate flex items-center gap-1.5">
                      <NotionIcon name={s.icon_name} color={s.icon_color} className="shrink-0 -mt-px" />
                      <span className="truncate"><Highlight text={clean(s.title)} query={liveQ} /></span>
                    </p>
                    <p className="font-body text-brand-grey text-[13px] truncate">
                      {[
                        s.sale_ref,
                        s.sale_role && s.sale_role !== "revenue" && s.sale_role,
                        s.payment_channel?.replace(/_/g, " "),
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-body text-[13px] font-semibold text-brand-navy tabular-nums">
                      {idr(s.final_charged_price_idr) ?? "—"}
                    </span>
                    {s.pending ? savingChip : statusPill(s.status)}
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
              <motion.div key={s.id} variants={row} layout>
                {s.pending ? (
                  <div className="pl-0 pr-3 py-3 flex items-center gap-3 opacity-60">
                    {inner}
                  </div>
                ) : selecting ? (
                  <button
                    onClick={() => toggleSel(s.id)}
                    className={`w-full text-left pl-3 pr-3 py-3 flex items-center gap-3
                      transition-colors cursor-pointer
                      ${sel.has(s.id) ? "bg-brand-burgundy/5" : "active:bg-brand-off-white"}`}
                  >
                    {inner}
                  </button>
                ) : (
                <RowContextMenu
                  title={clean(s.title)}
                  actions={[
                    {
                      label: "Open sale",
                      onAction: () => router.push(`/admin-panel/sales/${s.id}`),
                    },
                    {
                      label: "Copy title",
                      onAction: () => navigator.clipboard.writeText(clean(s.title)),
                    },
                    {
                      label: "Select",
                      onAction: () => setSelected(new Set([s.id])),
                    },
                    {
                      label: "Delete sale",
                      destructive: true,
                      onAction: () => doDelete(s),
                    },
                  ]}
                >
                <SwipeableRow actions={rowActions(s)}>
                <Link
                  href={`/admin-panel/sales/${s.id}`}
                  onClick={(ev) => {
                    ev.preventDefault();
                    expandNav(`/admin-panel/sales/${s.id}`, ev.currentTarget);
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
          className="w-full py-3 text-center font-body text-xs text-brand-grey
            hover:text-brand-burgundy transition-colors"
        >
          Loading more… ({filtered.length - shown} remaining)
        </button>
      )}
    </motion.div>

    <AnimatePresence>
      {selecting && (
        <SelectionBar
          count={sel.size}
          onSelectAll={() => setSelected(new Set(filtered.slice(0, shown).map((s) => s.id)))}
          onClear={() => setSelected(new Set())}
          onDelete={batchDelete}
          onDone={() => setSelected(null)}
        />
      )}
    </AnimatePresence>
    </>
  );
}

export function SalesViewMenu() {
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
