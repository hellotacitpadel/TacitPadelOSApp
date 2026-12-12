"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export interface SwipeAction {
  label: string;
  color: string; // tailwind bg class, e.g. "bg-red-600"
  icon: React.ReactNode;
  onAction: () => void;
}

const REVEAL = 84; // px of action area to reveal
const SLOP = 12;   // px before a gesture is classified

// iOS-style swipeable row — drag left to reveal actions underneath.
// Tap still works as normal; the drag suppresses the click.
export default function SwipeableRow({
  actions,
  children,
  className = "",
}: {
  actions: SwipeAction[];
  children: React.ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [x, setX] = useState(0);
  const [open, setOpen] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const swiping = useRef<null | boolean>(null);
  const suppressed = useRef(false);
  const width = actions.length * REVEAL;

  const onStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    startX.current = t.clientX;
    startY.current = t.clientY;
    swiping.current = null;
    suppressed.current = false;
  };

  const onMove = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const dx = t.clientX - startX.current;
    const dy = t.clientY - startY.current;

    if (swiping.current === null) {
      if (Math.abs(dx) > SLOP || Math.abs(dy) > SLOP)
        swiping.current = Math.abs(dx) > Math.abs(dy);
    }
    if (!swiping.current) return;

    // Rubber-band past the edges
    const base = open ? -width : 0;
    const target = base + dx;
    const clamped = target > 0 ? target * 0.2 : target < -width ? -width + (target + width) * 0.2 : target;
    setX(clamped);
    suppressed.current = true;
  };

  const onEnd = () => {
    if (swiping.current) {
      const shouldOpen = x < -width / 2;
      setOpen(shouldOpen);
      setX(shouldOpen ? -width : 0);
      navigator.vibrate?.(8);
    }
    swiping.current = null;
  };

  const close = () => {
    setOpen(false);
    setX(0);
  };

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      onTouchStart={onStart}
      onTouchMove={onMove}
      onTouchEnd={onEnd}
      onClickCapture={(e) => {
        if (suppressed.current) {
          e.preventDefault();
          e.stopPropagation();
          suppressed.current = false;
        } else if (open) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
    >
      {/* Action buttons underneath */}
      <div className="absolute inset-y-0 right-0 flex" style={{ width }}>
        {actions.map((a) => (
          <button
            key={a.label}
            onClick={() => {
              close();
              a.onAction();
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5
              ${a.color} text-white font-body text-[11px] font-medium`}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </div>

      {/* Sliding content */}
      <motion.div
        animate={{ x }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 32 }}
        className="relative bg-white"
      >
        {children}
      </motion.div>
    </div>
  );
}
