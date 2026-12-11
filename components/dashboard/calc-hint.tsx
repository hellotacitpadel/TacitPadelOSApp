"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// Tappable ⓘ bubble showing how a P&L figure was calculated.
// Opens on tap/click, dismisses on outside tap — works on touch + desktop.
export default function CalcHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <span
      ref={ref}
      className="relative inline-flex items-center shrink-0"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label="How this is calculated"
        onClick={() => setOpen((o) => !o)}
        className={`p-1 -m-1 transition-colors active:scale-90 ${
          open ? "text-brand-burgundy" : "text-brand-grey/50"
        }`}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 4.5a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM11 10h2v8h-2v-8z" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute bottom-full left-0 mb-1.5 z-30 whitespace-nowrap rounded-lg
              bg-brand-navy px-2.5 py-1.5 font-body text-[11px] font-medium text-white
              shadow-lg shadow-brand-navy/20 pointer-events-none"
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
