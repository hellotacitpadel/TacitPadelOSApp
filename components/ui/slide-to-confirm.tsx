"use client";

import { useRef, useState } from "react";
import { motion, useMotionValue, useTransform } from "framer-motion";

// iOS-style "slide to confirm" — drag the knob to the right edge to fire.
// Used for irreversible actions (permanent deletes). The track fills as
// the knob travels; releasing short of the end springs back.
export default function SlideToConfirm({
  label,
  onConfirm,
  disabled = false,
  pending = false,
}: {
  label: string;
  onConfirm: () => void;
  disabled?: boolean;
  pending?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const x = useMotionValue(0);
  const fill = useTransform(x, (v) => {
    const w = trackRef.current?.offsetWidth ?? 1;
    return `${Math.min(100, (v / (w - 56)) * 100)}%`;
  });

  const endDrag = () => {
    const w = trackRef.current?.offsetWidth ?? 0;
    if (!done && x.get() > w - 72) {
      setDone(true);
      navigator.vibrate?.(10);
      onConfirm();
    }
  };

  return (
    <div
      ref={trackRef}
      className={`relative h-[52px] rounded-full overflow-hidden select-none
        bg-red-600/10 ${disabled ? "opacity-50 pointer-events-none" : ""}`}
    >
      {/* Fill — grows with drag */}
      <motion.div
        style={{ width: fill }}
        className="absolute inset-y-0 left-0 bg-red-600"
      />
      <span
        className="absolute inset-0 flex items-center justify-center
          font-body font-semibold text-[15px] text-red-600 pointer-events-none
          mix-blend-difference"
      >
        {pending ? "Deleting…" : done ? "Deleting…" : label}
      </span>
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: (trackRef.current?.offsetWidth ?? 0) - 56 }}
        dragElastic={0.05}
        style={{ x }}
        onDragEnd={endDrag}
        className="absolute left-1 top-1 bottom-1 w-12 rounded-full bg-red-600
          flex items-center justify-center cursor-grab active:cursor-grabbing
          touch-none shadow-md"
        whileTap={{ scale: 0.95 }}
      >
        <svg
          width="16" height="16" viewBox="0 0 24 24" fill="none"
          stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </motion.div>
    </div>
  );
}
