"use client";

import { AnimatePresence, motion } from "framer-motion";

// Rolling digits — each character springs to its new value instead of swapping
export default function RollingNumber({
  value,
  className = "",
}: {
  value: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex overflow-hidden ${className}`}>
      {value.split("").map((ch, i) => (
        <span key={i} className="relative inline-block overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={ch}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "-100%" }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
              className="inline-block"
            >
              {ch === " " ? " " : ch}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}
