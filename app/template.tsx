"use client";

import { motion } from "framer-motion";

// Smooth page transition: subtle blur + slide + fade.
// Opacity starts high (0.85) to avoid exposing the body background
// on dark pages (burgundy/navy). Blur softens the swap moment.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0.85, y: 8, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{
        duration: 0.4,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}
