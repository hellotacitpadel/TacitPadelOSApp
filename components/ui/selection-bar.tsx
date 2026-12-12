"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";

// Floating batch-action pill — slides up while a selection is active.
export default function SelectionBar({
  count,
  onSelectAll,
  onClear,
  onDelete,
  onDone,
}: {
  count: number;
  onSelectAll: () => void;
  onClear: () => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <motion.div
      initial={{ y: 72, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 72, opacity: 0 }}
      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 28 }}
      className="fixed z-[85] bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2
        flex items-center gap-0.5 bg-brand-navy rounded-full
        pl-5 pr-2 py-2 shadow-2xl whitespace-nowrap"
    >
      <span className="font-body text-[13px] font-medium text-white/90 mr-2.5 tabular-nums">
        {count} selected
      </span>
      <button
        onClick={onSelectAll}
        className="px-3 py-2 rounded-full font-body text-[13px] text-white/80
          hover:text-white hover:bg-white/10 transition-colors"
      >
        All
      </button>
      <button
        onClick={onClear}
        className="px-3 py-2 rounded-full font-body text-[13px] text-white/80
          hover:text-white hover:bg-white/10 transition-colors"
      >
        None
      </button>
      <button
        onClick={onDelete}
        disabled={count === 0}
        title={count === 0 ? "Select rows first" : undefined}
        className="px-4 py-2 rounded-full font-body text-[13px] font-semibold
          bg-red-600 text-white hover:bg-red-500 transition-colors
          disabled:opacity-40 disabled:pointer-events-none"
      >
        Delete
      </button>
      <button
        onClick={onDone}
        className="px-3 py-2 rounded-full font-body text-[13px] font-semibold
          text-brand-yellow hover:bg-white/10 transition-colors"
      >
        Done
      </button>
    </motion.div>,
    document.body
  );
}
