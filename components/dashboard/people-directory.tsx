"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import NotionIcon from "./notion-icon";
import Highlight from "@/components/ui/highlight";
import { useModuleSearch } from "@/components/dashboard/module-search";

export interface LinkedItem {
  id: string;
  title: string;
  icon_name: string | null;
  icon_color: string | null;
  href: string;
}

export interface DirectoryPerson {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  coach_level: string | null;
  auth_user_id: string | null;
  person_types: string[] | null;
  dob: string | null;
  interests: string[] | null;
  notion_user_id: string | null;
  aka: string | null;
  title_role: string | null;
  instagram: string | null;
  preferred_communication: string | null;
  gender: string | null;
  languages: string[] | null;
  tribe_number: number | null;
  joined_tacit_tribe: string | null;
  tshirt_size: string | null;
  medical: string | null;
  additional_information: string | null;
  // Linked records — icon + title lines, Notion-style relations
  events?: LinkedItem[];
  sales?: LinkedItem[];
  ledger?: LinkedItem[];
  tasks?: LinkedItem[];
  invoices?: LinkedItem[];
  areas?: LinkedItem[];
  employee?: LinkedItem[];
}

const statusColors: Record<string, string> = {
  active: "bg-brand-green/10 text-brand-green",
  inbox: "bg-brand-yellow/20 text-brand-burgundy",
  prospect: "bg-brand-navy/10 text-brand-navy",
  dormant: "bg-brand-grey/10 text-brand-grey",
  alumni: "bg-brand-navy/10 text-brand-navy",
  revisit: "bg-brand-yellow/20 text-brand-burgundy",
  blocked: "bg-red-500/10 text-red-600",
  archived: "bg-brand-grey/10 text-brand-grey/60",
};

// Strip Notion artifacts: straight+curly quotes, "???" placeholders
const clean = (s: string | null) => {
  const v = s?.replace(/^[“”"']+|[“”"']+$/g, "").trim();
  return !v || v === "???" ? null : v;
};

const displayName = (p: DirectoryPerson) =>
  [clean(p.first_name), clean(p.last_name)].filter(Boolean).join(" ") || "Unknown";

const dobFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta",
});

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
  { key: "person", label: "Person", w: 240, locked: true },
  { key: "email", label: "Email", w: 220 },
  { key: "phone", label: "Phone", w: 140 },
  { key: "status", label: "Status", w: 110 },
  { key: "coach_level", label: "Coach level", w: 130 },
  { key: "eoi", label: "EOI", w: 200 },
  { key: "dob", label: "DOB", w: 110, defaultHidden: true },
  { key: "title_role", label: "Title/Role", w: 160, defaultHidden: true },
  { key: "aka", label: "AKA", w: 120, defaultHidden: true },
  { key: "instagram", label: "Instagram", w: 130, defaultHidden: true },
  { key: "preferred", label: "Preferred comm", w: 140, defaultHidden: true },
  { key: "gender", label: "Gender", w: 90, defaultHidden: true },
  { key: "languages", label: "Languages", w: 180, defaultHidden: true },
  { key: "tribe_number", label: "Tribe #", w: 80, defaultHidden: true },
  { key: "joined", label: "Joined tribe", w: 110, defaultHidden: true },
  { key: "tshirt", label: "T-shirt", w: 80, defaultHidden: true },
  { key: "medical", label: "Medical", w: 160, defaultHidden: true },
  { key: "notes", label: "Notes", w: 200, defaultHidden: true },
  { key: "types", label: "Types", w: 220, defaultHidden: true },
  { key: "events", label: "Events", w: 220, defaultHidden: true },
  { key: "sales", label: "Sales", w: 220, defaultHidden: true },
  { key: "ledger", label: "Ledger", w: 200, defaultHidden: true },
  { key: "tasks", label: "Tasks", w: 200, defaultHidden: true },
  { key: "invoices", label: "Invoices", w: 200, defaultHidden: true },
  { key: "areas", label: "Areas", w: 160, defaultHidden: true },
  { key: "employee", label: "Employee", w: 170, defaultHidden: true },
  { key: "notion_user", label: "Notion", w: 100, defaultHidden: true },
  { key: "account", label: "Account", w: 110, defaultHidden: true },
] as const;
type ColKey = (typeof TABLE_COLS)[number]["key"];
const COL_BY_KEY = Object.fromEntries(TABLE_COLS.map((c) => [c.key, c])) as Record<
  ColKey,
  (typeof TABLE_COLS)[number]
>;
const LS_KEY = "tacit.people.table.v1";
const GROUP_OPTIONS = [
  { value: "none", label: "None" },
  { value: "status", label: "Status" },
  { value: "coach_level", label: "Coach level" },
  { value: "account", label: "Account" },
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

export default function PeopleDirectory({
  people,
  grouped = true,
  q = "",
}: {
  people: DirectoryPerson[];
  grouped?: boolean;
  q?: string;
}) {
  const router = useRouter();
  const mod = useModuleSearch();
  const liveQ = (mod ? mod.q : q).trim().toLowerCase();

  // Client-side search — every word must match somewhere on the row:
  // all profile fields + linked record titles; digit runs match inside
  // formatted phone numbers (mirrors the old server-side ilike).
  const filtered = useMemo(() => {
    if (!liveQ) return people;
    const words = liveQ.split(/\s+/).filter(Boolean);
    return people.filter((p) =>
      words.every((w) => {
        const hay = [
          p.first_name, p.last_name, p.aka, p.email, p.phone,
          p.title_role, p.instagram, p.preferred_communication, p.gender,
          p.status, p.coach_level, p.tshirt_size, p.medical,
          p.additional_information, p.tribe_number,
          p.languages?.join(" "), p.interests?.join(" "), p.person_types?.join(" "),
          p.events?.map((e) => e.title).join(" "),
          p.sales?.map((e) => e.title).join(" "),
          p.ledger?.map((e) => e.title).join(" "),
          p.tasks?.map((e) => e.title).join(" "),
          p.invoices?.map((e) => e.title).join(" "),
          p.areas?.map((e) => e.title).join(" "),
          p.employee?.map((e) => e.title).join(" "),
        ]
          .filter((v) => v != null).join(" ").replace(/_/g, " ").toLowerCase();
        if (hay.includes(w)) return true;
        const digits = w.replace(/\D/g, "");
        return digits.length >= 3 && digits.length === w.replace(/[\s+()-]/g, "").length
          && (p.phone ?? "").replace(/\D/g, "").includes(digits);
      })
    );
  }, [people, liveQ]);

  const {
    hiddenCols, colWidths, setColWidths, groupBy, dragging, startColDrag, colOrder,
  } = useTablePrefs();

  const visibleCols = colOrder.filter((k) => !hiddenCols.includes(k));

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

  // Group-by: partition rows into labeled sections (order preserved)
  const groups = useMemo(() => {
    const paged = filtered.slice(0, shown);
    if (groupBy === "none") return [{ key: "all", label: null as string | null, items: paged }];
    const m = new Map<string, DirectoryPerson[]>();
    for (const p of paged) {
      const key =
        groupBy === "status"
          ? p.status || "—"
          : groupBy === "coach_level"
            ? p.coach_level ? p.coach_level.replace(/_/g, " ") : "Not a coach"
            : groupBy === "account"
              ? p.auth_user_id ? "Signed up" : "No account"
              : "none";
      m.set(key, [...(m.get(key) ?? []), p]);
    }
    return [...m.entries()].map(([key, items]) => ({ key, label: key, items }));
  }, [filtered, groupBy, shown]);

  // iOS Contacts-style alphabetical sections — mobile card list
  const alphaSections = useMemo(() => {
    const paged = filtered.slice(0, shown);
    if (!grouped) return [["", paged] as [string, DirectoryPerson[]]];
    const map = new Map<string, DirectoryPerson[]>();
    for (const p of paged) {
      const letter = (
        clean(p.first_name)?.[0] ??
        clean(p.last_name)?.[0] ??
        "#"
      ).toUpperCase();
      const key = /[A-Z]/.test(letter) ? letter : "#";
      const arr = map.get(key) ?? [];
      arr.push(p);
      map.set(key, arr);
    }
    return [...map.entries()].sort(([a], [b]) =>
      a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)
    );
  }, [filtered, grouped, shown]);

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

  // Relation cell — linked records as icon + title lines, capped with "+N more"
  const linkCell = (p: DirectoryPerson, key: string, items: LinkedItem[] | undefined, fallback: string) => {
    const all = items ?? [];
    return (
      <td key={key} className={td}>
        {all.length === 0 ? (
          "—"
        ) : (
          <>
            {(expandedCells.has(`${p.id}:${key}`) ? all : all.slice(0, MAX_LINES)).map((e) => (
              <Link
                key={e.id}
                href={e.href}
                onClick={(ev) => ev.stopPropagation()}
                className="flex items-center gap-1.5 leading-5 font-medium text-brand-navy
                  hover:text-brand-burgundy hover:underline min-w-0"
              >
                <NotionIcon name={e.icon_name} color={e.icon_color} fallback={fallback} size={13} />
                <span className="truncate min-w-0">{e.title}</span>
              </Link>
            ))}
            {all.length > MAX_LINES && (
              <button
                onClick={(ev) => toggleCell(`${p.id}:${key}`, ev)}
                className="block font-body text-[11px] text-brand-grey/60 leading-5
                  hover:text-brand-burgundy transition-colors"
              >
                {expandedCells.has(`${p.id}:${key}`)
                  ? "Show less"
                  : `+${all.length - MAX_LINES} more`}
              </button>
            )}
          </>
        )}
      </td>
    );
  };

  const renderRow = (p: DirectoryPerson): React.ReactNode => {
    const name = displayName(p);
    const types = p.person_types ?? [];
    const cells: Record<ColKey, React.ReactNode> = {
      person: (
        <td
          key="person"
          className="sticky left-0 z-10 px-4 py-2.5 align-top overflow-hidden transition-colors
            bg-white group-hover:bg-brand-off-white
            shadow-[inset_-1px_0_0_0_rgba(120,119,116,0.25)]"
        >
          <span className="flex items-center gap-1.5">
            <NotionIcon name="person" color="orange" size={14} />
            <span className="block font-body text-[13px] font-medium text-brand-navy
              leading-5 line-clamp-2 min-w-0">
              <Highlight text={name} query={liveQ} />
            </span>
          </span>
        </td>
      ),
      email: <td key="email" className={td}>{p.email ? wrap(p.email) : "—"}</td>,
      phone: <td key="phone" className={td}>{p.phone ? wrap(p.phone) : "—"}</td>,
      status: (
        <td key="status" className={td}>
          <span
            className={`inline-block font-body text-[11px] px-2.5 py-1 rounded-full capitalize whitespace-nowrap ${
              statusColors[p.status] ?? statusColors.archived
            }`}
          >
            {p.status}
          </span>
        </td>
      ),
      coach_level: (
        <td key="coach_level" className={td}>
          {p.coach_level ? (
            <span className="inline-block font-body text-[11px] px-2.5 py-1 rounded-full capitalize whitespace-nowrap
              bg-brand-green/10 text-brand-green">
              {p.coach_level.replace(/_/g, " ")}
            </span>
          ) : "—"}
        </td>
      ),
      eoi: (
        <td key="eoi" className={td}>
          {(p.interests ?? []).length === 0 ? (
            "—"
          ) : (
            <>
              {(expandedCells.has(`${p.id}:eoi`) ? p.interests! : p.interests!.slice(0, MAX_LINES)).map((t, i) => (
                <span key={i} className="block leading-5 min-w-0 truncate">{t}</span>
              ))}
              {p.interests!.length > MAX_LINES && (
                <button
                  onClick={(ev) => toggleCell(`${p.id}:eoi`, ev)}
                  className="block font-body text-[11px] text-brand-grey/60 leading-5
                    hover:text-brand-burgundy transition-colors"
                >
                  {expandedCells.has(`${p.id}:eoi`)
                    ? "Show less"
                    : `+${p.interests!.length - MAX_LINES} more`}
                </button>
              )}
            </>
          )}
        </td>
      ),
      dob: (
        <td key="dob" className={td}>
          {p.dob ? wrap(dobFmt.format(new Date(p.dob))) : "—"}
        </td>
      ),
      title_role: <td key="title_role" className={td}>{p.title_role ? wrap(p.title_role) : "—"}</td>,
      aka: <td key="aka" className={td}>{p.aka ? wrap(clean(p.aka) ?? "—") : "—"}</td>,
      instagram: <td key="instagram" className={td}>{p.instagram ? wrap(`@${p.instagram.replace(/^@/, "")}`) : "—"}</td>,
      preferred: <td key="preferred" className={td}>{p.preferred_communication ? wrap(p.preferred_communication) : "—"}</td>,
      gender: <td key="gender" className={td}>{p.gender ? <span className="capitalize">{wrap(p.gender)}</span> : "—"}</td>,
      languages: (
        <td key="languages" className={td}>
          {(p.languages ?? []).length === 0 ? (
            "—"
          ) : (
            <>
              {(expandedCells.has(`${p.id}:langs`) ? p.languages! : p.languages!.slice(0, MAX_LINES)).map((t, i) => (
                <span key={i} className="block leading-5 min-w-0 truncate">{t}</span>
              ))}
              {p.languages!.length > MAX_LINES && (
                <button
                  onClick={(ev) => toggleCell(`${p.id}:langs`, ev)}
                  className="block font-body text-[11px] text-brand-grey/60 leading-5
                    hover:text-brand-burgundy transition-colors"
                >
                  {expandedCells.has(`${p.id}:langs`)
                    ? "Show less"
                    : `+${p.languages!.length - MAX_LINES} more`}
                </button>
              )}
            </>
          )}
        </td>
      ),
      tribe_number: <td key="tribe_number" className={td}>{p.tribe_number != null ? wrap(p.tribe_number) : "—"}</td>,
      joined: (
        <td key="joined" className={td}>
          {p.joined_tacit_tribe ? wrap(dobFmt.format(new Date(p.joined_tacit_tribe))) : "—"}
        </td>
      ),
      tshirt: <td key="tshirt" className={td}>{p.tshirt_size ? wrap(p.tshirt_size) : "—"}</td>,
      medical: <td key="medical" className={td}>{p.medical ? wrap(p.medical) : "—"}</td>,
      notes: <td key="notes" className={td}>{p.additional_information ? wrap(p.additional_information) : "—"}</td>,
      types: (
        <td key="types" className={td}>
          {types.length === 0 ? (
            "—"
          ) : (
            <>
              {(expandedCells.has(`${p.id}:types`) ? types : types.slice(0, MAX_LINES)).map((t, i) => (
                <span key={i} className="block leading-5 min-w-0 truncate">{t}</span>
              ))}
              {types.length > MAX_LINES && (
                <button
                  onClick={(ev) => toggleCell(`${p.id}:types`, ev)}
                  className="block font-body text-[11px] text-brand-grey/60 leading-5
                    hover:text-brand-burgundy transition-colors"
                >
                  {expandedCells.has(`${p.id}:types`)
                    ? "Show less"
                    : `+${types.length - MAX_LINES} more`}
                </button>
              )}
            </>
          )}
        </td>
      ),
      events: linkCell(p, "events", p.events, "calendar"),
      sales: linkCell(p, "sales", p.sales, "barcode"),
      ledger: linkCell(p, "ledger", p.ledger, "cash-register"),
      tasks: linkCell(p, "tasks", p.tasks, "new-document"),
      invoices: linkCell(p, "invoices", p.invoices, "new-document"),
      areas: linkCell(p, "areas", p.areas, "puzzle"),
      employee: linkCell(p, "employee", p.employee, "person"),
      notion_user: (
        <td key="notion_user" className={td}>
          {p.notion_user_id ? (
            <span className="inline-block font-body text-[11px] px-2.5 py-1 rounded-full
              bg-brand-grey/10 text-brand-grey whitespace-nowrap">
              Linked
            </span>
          ) : "—"}
        </td>
      ),
      account: (
        <td key="account" className={td}>
          {p.auth_user_id ? (
            <span className="inline-block font-body text-[11px] px-2.5 py-1 rounded-full
              bg-brand-navy/10 text-brand-navy whitespace-nowrap">
              Signed up
            </span>
          ) : "—"}
        </td>
      ),
    };
    return (
      <tr
        key={p.id}
        tabIndex={0}
        role="link"
        aria-label={name}
        onKeyDown={(ev) => {
          if (ev.key !== "Enter" && ev.key !== " ") return;
          ev.preventDefault();
          router.push(`/admin-panel/people/${p.id}`);
        }}
        onClick={() => router.push(`/admin-panel/people/${p.id}`)}
        className="group cursor-pointer transition-colors divide-x divide-brand-grey/10
          hover:bg-brand-off-white/60"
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
                      ${k === "person"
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
                          <span className="capitalize">{g.label}</span>
                          <span className="font-normal text-brand-grey"> · {g.items.length}</span>
                        </button>
                      </td>
                    </tr>
                  )}
                  {!collapsedGroups.has(g.key) && g.items.map((p) => renderRow(p))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="px-4 py-10 text-center font-body text-sm text-brand-grey">
              {liveQ
                ? <>No people match &ldquo;{liveQ}&rdquo;. <button onClick={() => mod ? mod.setQ("") : router.push("/admin-panel/people")} className="text-brand-burgundy underline">Clear search</button></>
                : "No people."}
            </p>
          )}
        </div>
        {/* Sentinel lives outside the x-scroll container so it stays
            visible and fires regardless of horizontal scroll position */}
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

      {/* Grouped card list — iOS Contacts style, mobile */}
      <motion.div
        variants={list}
        initial="hidden"
        animate="show"
        className="sm:hidden"
      >
        {alphaSections.map(([letter, members]) => (
          <div key={letter || "flat"}>
            {/* Sticky section header — iOS table view style */}
            {letter && (
              <div
                className="sticky top-0 z-10 px-2 py-1.5
                  bg-brand-off-white/90 backdrop-blur
                  font-body text-xs font-semibold text-brand-grey uppercase tracking-wide"
              >
                {letter}
              </div>
            )}
            <div className="bg-white rounded-2xl border border-brand-grey/10
              overflow-hidden divide-y divide-brand-grey/10 mb-2">
              {members.map((person) => {
                return (
                  <motion.div
                    key={person.id}
                    variants={row}
                  >
                  <Link
                    href={`/admin-panel/people/${person.id}`}
                    className="pl-4 pr-3 py-3 flex items-center gap-3
                      active:bg-brand-off-white transition-colors cursor-pointer block"
                  >
                    <NotionIcon name="person" color="orange" size={16} className="shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-body text-brand-navy font-medium truncate">
                        <Highlight text={displayName(person)} query={liveQ} />
                        {person.coach_level && (
                          <span className="ml-2 font-body text-[10px] uppercase tracking-wide text-brand-green">
                            {person.coach_level.replace(/_/g, " ")}
                          </span>
                        )}
                      </p>
                      <p className="font-body text-brand-grey text-sm truncate">
                        {[person.email, person.phone].filter(Boolean).join(" · ") ||
                          "No contact info"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                          statusColors[person.status] ?? statusColors.archived
                        }`}
                      >
                        {person.status}
                      </span>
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
export function PeopleViewMenu() {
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
