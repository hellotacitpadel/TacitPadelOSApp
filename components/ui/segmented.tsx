"use client";

import { useId } from "react";
import { motion } from "framer-motion";

/** iOS segmented control — the active pill springs between options
 *  (stiffness 400 / damping 28 per DESIGN_PRINCIPLES). */
export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  equal = true,
  compact = false,
  round = false,
  className = "",
}: {
  options: readonly { v: T; l: string }[];
  value: T;
  onChange: (v: T) => void;
  /** flex-1 equal widths (tab strips) vs hug-content (scopers) */
  equal?: boolean;
  /** smaller text/padding */
  compact?: boolean;
  /** pill-shaped variant (layout switcher) */
  round?: boolean;
  /** extra container classes (width/margin) */
  className?: string;
}) {
  const uid = useId();
  return (
    <div
      className={`flex overflow-x-auto
        ${round
          ? "rounded-full border border-brand-navy/10 bg-brand-navy/5 p-0.5"
          : "rounded-xl bg-brand-grey/[0.08] p-1"}
        ${className}`}
    >
      {options.map((o) => {
        const active = value === o.v;
        return (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v)}
            className={`relative whitespace-nowrap font-body transition-colors
              active:scale-[0.98]
              ${equal ? "flex-1" : ""}
              ${round ? "min-h-[32px] px-3.5 rounded-full" : "rounded-[10px]"}
              ${compact ? "px-3 py-1.5 text-[12px]" : "py-1.5 text-[13px]"}
              ${active
                ? "text-brand-navy font-medium"
                : "text-brand-grey hover:text-brand-navy"}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${uid}`}
                transition={{ type: "spring", stiffness: 400, damping: 28 }}
                className={`absolute inset-0 bg-white shadow-sm
                  ${round ? "rounded-full" : "rounded-[10px]"}`}
              />
            )}
            <span className="relative z-10">{o.l}</span>
          </button>
        );
      })}
    </div>
  );
}
