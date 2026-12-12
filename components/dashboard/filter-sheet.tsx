"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useMenuKeyboard } from "@/components/ui/use-menu-keyboard";

export interface FilterGroup {
  key: string;
  label: string;
  options: { value: string; label: string }[];
  multi?: boolean;
}

function Check() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-brand-burgundy shrink-0"
    >
      <path d="M5 13l4 4L19 7" />
    </svg>
  );
}

export default function FilterSheet({ groups }: { groups: FilterGroup[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"sheet" | "popover" | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const menuRef = useMenuKeyboard(!!mode, close);

  const current: Record<string, string> = Object.fromEntries(
    groups.map((g) => [g.key, searchParams.get(g.key) ?? ""])
  );
  const selected = (key: string) =>
    new Set((current[key] ?? "").split(",").filter(Boolean));
  const activeCount = groups.reduce(
    (n, g) => n + (g.multi ? selected(g.key).size : current[g.key] ? 1 : 0),
    0
  );
  const empty = Object.fromEntries(groups.map((g) => [g.key, ""]));

  function open() {
    if (window.innerWidth >= 640 && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const w = 300;
      const estH = 560;
      const vh = window.innerHeight;
      const below = r.bottom + 8;
      const top =
        below + Math.min(estH, vh * 0.7) > vh - 16
          ? Math.max(16, r.top - Math.min(estH, vh * 0.7) - 8)
          : below;
      setPos({ top, left: Math.min(r.left, window.innerWidth - w - 16) });
      setMode("popover");
    } else {
      setMode("sheet");
    }
  }

  function close() {
    setMode(null);
  }

  // Dismiss on scroll/resize/Escape
  useEffect(() => {
    if (!mode) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    function onScroll(e: Event) {
      if (mode !== "popover") return;
      if (popRef.current?.contains(e.target as Node)) return;
      close();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [mode]);

  function apply(next: Record<string, string>) {
    const p = new URLSearchParams(searchParams);
    for (const g of groups) {
      if (next[g.key]) p.set(g.key, next[g.key]);
      else p.delete(g.key);
    }
    p.delete("page");
    router.push(`${pathname}?${p.toString()}`);
  }

  const [filterText, setFilterText] = useState<Record<string, string>>({});

  // iOS Settings-style grouped list
  const groupList = (
    <div ref={menuRef} role="menu" className="space-y-4">
      {groups.map((g) => {
        const ft = (filterText[g.key] ?? "").toLowerCase();
        const opts = g.options.length > 10 && ft
          ? g.options.filter((o) => o.label.toLowerCase().includes(ft))
          : g.options;
        return (
        <div key={g.key}>
          <p className="font-body text-[11px] font-semibold text-brand-grey uppercase tracking-wider px-1 mb-1.5">
            {g.label}
          </p>
          {g.options.length > 10 && (
            <input
              type="text"
              value={filterText[g.key] ?? ""}
              onChange={(e) => setFilterText((p) => ({ ...p, [g.key]: e.target.value }))}
              placeholder={`Search ${g.label.toLowerCase()}…`}
              className="w-full mb-1.5 px-3 py-2 rounded-xl bg-white border border-brand-grey/15
                font-body text-[13px] text-brand-navy placeholder:text-brand-grey/40
                focus:outline-none focus:border-brand-burgundy/40"
            />
          )}
          <div className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
            {opts.map((o) => {
              const sel = selected(g.key);
              const active = g.multi ? sel.has(o.value) : current[g.key] === o.value;
              return (
                <button
                  key={o.value}
                  role="menuitem"
                  onClick={() => {
                    if (!g.multi) {
                      apply({ ...current, [g.key]: active ? "" : o.value });
                      return;
                    }
                    if (active) sel.delete(o.value); else sel.add(o.value);
                    apply({ ...current, [g.key]: [...sel].join(",") });
                  }}
                  className={`w-full flex items-center justify-between px-4 py-2.5
                    font-body text-[13px] text-left transition-colors
                    ${active
                      ? "text-brand-navy font-medium bg-brand-burgundy/5"
                      : "text-brand-navy/70 hover:bg-brand-navy/5"
                    }`}
                >
                  {o.label}
                  {active && <Check />}
                  {!active && g.multi && (
                    <span className="w-4 h-4 rounded border border-brand-grey/25 shrink-0" />
                  )}
                </button>
              );
            })}
            {g.options.length > 10 && ft && opts.length === 0 && (
              <p className="px-4 py-3 font-body text-[13px] text-brand-grey/50">No matches.</p>
            )}
          </div>
        </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Distinct circular funnel button */}
      <button
        ref={btnRef}
        onClick={() => (mode ? close() : open())}
        aria-label="Filters"
        className={`relative shrink-0 snap-start w-9 h-9 rounded-full
          flex items-center justify-center border transition-all active:scale-95
          ${mode || activeCount > 0
            ? "bg-brand-navy text-brand-yellow border-brand-navy shadow-sm"
            : "bg-brand-navy/5 text-brand-navy border-brand-navy/10 hover:bg-brand-navy/10"
          }`}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 5h16l-6 7v6l-4-2v-4L4 5z" />
        </svg>
        {activeCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-brand-burgundy
            font-body text-[9px] font-semibold text-brand-off-white
            flex items-center justify-center">
            {activeCount}
          </span>
        )}
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {/* Mobile: bottom sheet */}
            {mode === "sheet" && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
                  onClick={close}
                />
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", damping: 30, stiffness: 300 }}
                  className="fixed inset-x-0 bottom-0 z-[90] bg-white rounded-t-3xl
                    max-h-[85dvh] overflow-y-auto
                    pb-[calc(env(safe-area-inset-bottom)+1rem)]"
                >
                  <div className="flex justify-center pt-3 pb-1">
                    <div className="w-10 h-1 rounded-full bg-brand-grey/20" />
                  </div>
                  <div className="flex items-center justify-between px-6 py-3">
                    <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                      Filters
                    </h3>
                    {activeCount > 0 && (
                      <button
                        onClick={() => apply({ ...empty })}
                        className="font-body text-sm text-brand-burgundy"
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                  <div className="px-6">{groupList}</div>
                  <div className="px-6 pt-5">
                    <button
                      onClick={close}
                      className="w-full py-3.5 rounded-full bg-brand-burgundy
                        font-heading text-sm tracking-wide uppercase text-brand-off-white
                        active:scale-[0.98] transition-transform"
                    >
                      Done
                    </button>
                  </div>
                </motion.div>
              </>
            )}

            {/* Desktop: anchored popover menu */}
            {mode === "popover" && (
              <>
                <div className="fixed inset-0 z-[80]" onClick={close} />
                <motion.div
                  ref={popRef}
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
                  style={{ top: pos.top, left: pos.left }}
                  className="fixed z-[90] w-[300px] bg-white rounded-2xl
                    border border-brand-grey/15 shadow-2xl
                    max-h-[70vh] overflow-y-auto p-4"
                >
                  <div className="flex items-center justify-between px-1 mb-3">
                    <h3 className="font-heading text-brand-navy text-xs tracking-wide uppercase">
                      Filters
                    </h3>
                    {activeCount > 0 && (
                      <button
                        onClick={() => apply({ ...empty })}
                        className="font-body text-xs text-brand-burgundy hover:underline"
                      >
                        Clear all ({activeCount})
                      </button>
                    )}
                  </div>
                  {groupList}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
