"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export default function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <AnimatePresence>
      {offline && (
        <motion.div
          initial={{ y: -48, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -48, opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
          className="fixed top-0 inset-x-0 z-[95] flex justify-center
            pt-[calc(env(safe-area-inset-top)+0.5rem)] px-4 pointer-events-none"
        >
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-full
            bg-brand-navy text-brand-off-white shadow-lg">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M1 1l22 22" />
              <path d="M8.5 16.5a5 5 0 017 0" />
              <path d="M5 12.9a10 10 0 013.4-2.4" />
              <path d="M19 12.9a10 10 0 00-2.2-1.6" />
            </svg>
            <span className="font-body text-xs font-medium">
              You&apos;re offline — changes will sync when reconnected
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
