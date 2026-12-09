"use client";

import { useEffect, useRef, useState } from "react";
import { animate, motion } from "framer-motion";

function CountUp({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  const prev = useRef(0);

  useEffect(() => {
    const controls = animate(prev.current, value, {
      duration: 0.7,
      ease: [0.32, 0.72, 0, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    prev.current = value;
    return () => controls.stop();
  }, [value]);

  return <>{display.toLocaleString()}</>;
}

export interface Stat {
  key: string;
  label: string;
  value: number;
  sub?: string;
}

export default function AnimatedStats({
  stats,
  onStatClick,
}: {
  stats: Stat[];
  onStatClick?: (key: string) => void;
}) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 lg:grid-cols-6 snap-x">
      {stats.map((s, i) => (
        <motion.button
          key={s.label}
          type="button"
          onClick={onStatClick ? () => onStatClick(s.key) : undefined}
          disabled={!onStatClick}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: i * 0.05, ease: [0.32, 0.72, 0, 1] }}
          className={`snap-start shrink-0 w-24 sm:w-auto sm:shrink bg-white rounded-xl
            border border-brand-grey/10 p-3 sm:p-4 text-left transition-colors
            ${onStatClick ? "cursor-pointer hover:border-brand-burgundy/40 active:scale-95 disabled:opacity-100" : "cursor-default"}`}
        >
          <p className="font-body text-[10px] sm:text-[11px] uppercase tracking-wide text-brand-grey">
            {s.label}
          </p>
          <p className="font-heading text-lg sm:text-2xl text-brand-navy mt-0.5 sm:mt-1 tabular-nums">
            <CountUp value={s.value} />
          </p>
          {s.sub && (
            <p className="font-body text-[10px] sm:text-xs text-brand-grey/70 mt-0.5">{s.sub}</p>
          )}
        </motion.button>
      ))}
    </div>
  );
}
