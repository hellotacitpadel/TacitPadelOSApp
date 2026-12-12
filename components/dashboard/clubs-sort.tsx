"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useMenuKeyboard } from "@/components/ui/use-menu-keyboard";

const SORTS = [
  { value: "acronym_asc", label: "Acronym (A–Z)" },
  { value: "acronym_desc", label: "Acronym (Z–A)" },
  { value: "name_asc", label: "Name (A–Z)" },
  { value: "name_desc", label: "Name (Z–A)" },
  { value: "events_desc", label: "Most events" },
  { value: "courts_desc", label: "Most courts" },
  { value: "paid_desc", label: "Most paid to clubs" },
  { value: "share_desc", label: "Highest club share" },
  { value: "rent_desc", label: "Highest court rent" },
];

export default function ClubsSort() {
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

  const current = searchParams.get("sort") ?? "acronym_asc";

  function open() {
    if (window.innerWidth >= 640 && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const w = 240;
      const estH = 300;
      const vh = window.innerHeight;
      const below = r.bottom + 8;
      const top =
        below + estH > vh - 16 ? Math.max(16, r.top - estH - 8) : below;
      setPos({ top, left: Math.min(r.left, window.innerWidth - w - 16) });
      setMode("popover");
    } else {
      setMode("sheet");
    }
  }

  function close() {
    setMode(null);
  }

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

  function apply(value: string) {
    const p = new URLSearchParams(searchParams);
    if (value === "acronym_asc") p.delete("sort");
    else p.set("sort", value);
    p.delete("page");
    router.push(`${pathname}?${p.toString()}`);
    close();
  }

  const rows = (
    <div ref={menuRef} role="menu" className="rounded-2xl bg-brand-off-white/70 divide-y divide-brand-grey/10 overflow-hidden">
      {SORTS.map((s) => {
        const active = current === s.value;
        return (
          <button role="menuitem"
            key={s.value}
            onClick={() => apply(s.value)}
            className={`w-full flex items-center justify-between px-4 py-2.5
              font-body text-[13px] text-left transition-colors
              ${active
                ? "text-brand-navy font-medium bg-brand-burgundy/5"
                : "text-brand-navy/70 hover:bg-brand-navy/5"
              }`}
          >
            {s.label}
            {active && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                strokeLinejoin="round" className="text-brand-burgundy shrink-0">
                <path d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {/* Circular sort button */}
      <button role="menuitem"
        ref={btnRef}
        onClick={() => (mode ? close() : open())}
        aria-label="Sort"
        className={`relative shrink-0 snap-start w-9 h-9 rounded-full
          flex items-center justify-center border transition-all active:scale-95
          ${mode || current !== "acronym_asc"
            ? "bg-brand-navy text-brand-yellow border-brand-navy shadow-sm"
            : "bg-brand-navy/5 text-brand-navy border-brand-navy/10 hover:bg-brand-navy/10"
          }`}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          strokeLinejoin="round">
          <path d="M8 5v14m0 0l-3-3m3 3l3-3" />
          <path d="M16 19V5m0 0l-3 3m3-3l3 3" />
        </svg>
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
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
                    pb-[calc(env(safe-area-inset-bottom)+1rem)]"
                >
                  <div className="flex justify-center pt-3 pb-1">
                    <div className="w-10 h-1 rounded-full bg-brand-grey/20" />
                  </div>
                  <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase px-6 py-3">
                    Sort By
                  </h3>
                  <div className="px-6">{rows}</div>
                </motion.div>
              </>
            )}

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
                  className="fixed z-[90] w-[240px] bg-white rounded-2xl
                    border border-brand-grey/15 shadow-2xl overflow-hidden p-2"
                >
                  {rows}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
