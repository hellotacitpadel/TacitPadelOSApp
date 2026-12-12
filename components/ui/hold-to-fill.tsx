"use client";

import { useRef, useState } from "react";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";

// Hold-to-fill — press and hold; the fill sweeps left→right over 1.1s and
// fires on completion. Releasing early springs the fill back. For
// destructive confirms where a slide doesn't fit.
export default function HoldToFill({
  label,
  onConfirm,
  disabled = false,
  pending = false,
  className = "",
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  pending?: boolean;
  className?: string;
}) {
  const progress = useMotionValue(0);
  const controls = useRef<ReturnType<typeof animate> | null>(null);
  const [holding, setHolding] = useState(false);
  const width = useTransform(progress, (v) => `${v * 100}%`);

  const start = () => {
    setHolding(true);
    controls.current = animate(progress, 1, {
      duration: 1.1,
      ease: "linear",
      onComplete: () => {
        navigator.vibrate?.(10);
        onConfirm();
      },
    });
  };
  const cancel = () => {
    controls.current?.stop();
    setHolding(false);
    animate(progress, 0, { type: "spring", stiffness: 400, damping: 30 });
  };

  return (
    <button
      type="button"
      disabled={disabled || pending}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative w-full py-3.5 rounded-2xl overflow-hidden
        font-body font-semibold text-white select-none touch-none
        bg-red-600/20 disabled:opacity-50 ${className}`}
    >
      <motion.div style={{ width }} className="absolute inset-y-0 left-0 bg-red-600" />
      <span className="relative z-10 text-red-700 mix-blend-difference">
        {pending ? "Working…" : holding ? "Keep holding…" : label}
      </span>
    </button>
  );
}
