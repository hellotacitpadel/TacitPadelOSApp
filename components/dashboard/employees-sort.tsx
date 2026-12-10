"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";

const SORTS = [
  { value: "name", label: "Name A–Z" },
  { value: "joined", label: "Recently joined" },
  { value: "newest", label: "Recently added" },
  { value: "payments", label: "Most payments" },
];

export default function EmployeesSort() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"sheet" | "popover" | null>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const current = searchParams.get("sort") ?? "name";

  function open() {
    if (window.innerWidth >= 640 && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const w = 240;
      const estH = 240;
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

  function pick(value: string) {
    const p = new URLSearchParams(searchParams);
    if (value === "name") p.delete("sort");
    else p.set("sort", value);
    p.delete("page");
    router.push(`${pathname}?${p.toString()}`);
    close();
  }

  return (
    <>
      <button
        ref={btnRef}
        onClick={open}
        className="w-10 h-10 rounded-xl bg-white border border-brand-grey/15
          flex items-center justify-center text-brand-navy
          hover:border-brand-burgundy/40 active:scale-95 transition-all"
        aria-label="Sort"
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 5h10M11 9h7M11 13h4M3 17l3 3 3-3M6 5v16" />
        </svg>
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {mode === "popover" && (
              <motion.div
                ref={popRef}
                initial={{ opacity: 0, scale: 0.96, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -4 }}
                transition={{ duration: 0.15 }}
                style={{ top: pos.top, left: pos.left }}
                className="fixed z-50 w-60 bg-white rounded-2xl border border-brand-grey/15
                  shadow-xl shadow-brand-navy/10 p-2"
              >
                {SORTS.map((s) => (
                  <button
                    key={s.value}
                    onClick={() => pick(s.value)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl font-body text-sm
                      transition-colors flex items-center justify-between
                      ${current === s.value
                        ? "bg-brand-burgundy/10 text-brand-burgundy font-medium"
                        : "text-brand-navy hover:bg-brand-grey/[0.06]"
                      }`}
                  >
                    {s.label}
                    {current === s.value && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </button>
                ))}
              </motion.div>
            )}

            {mode === "sheet" && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={close}
                  className="fixed inset-0 z-40 bg-brand-navy/30 backdrop-blur-[2px]"
                />
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", damping: 30, stiffness: 400 }}
                  className="fixed bottom-0 inset-x-0 z-50 bg-white rounded-t-3xl
                    border-t border-brand-grey/15 p-4 pb-8 shadow-2xl"
                >
                  <div className="w-10 h-1 bg-brand-grey/20 rounded-full mx-auto mb-4" />
                  <p className="font-body text-xs font-semibold text-brand-grey uppercase tracking-wide px-2 mb-2">
                    Sort by
                  </p>
                  {SORTS.map((s) => (
                    <button
                      key={s.value}
                      onClick={() => pick(s.value)}
                      className={`w-full text-left px-3.5 py-3.5 rounded-xl font-body text-[15px]
                        transition-colors flex items-center justify-between
                        ${current === s.value
                          ? "bg-brand-burgundy/10 text-brand-burgundy font-medium"
                          : "text-brand-navy active:bg-brand-grey/[0.06]"
                        }`}
                    >
                      {s.label}
                      {current === s.value && (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  ))}
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
