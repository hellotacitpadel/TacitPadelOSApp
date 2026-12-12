"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

const TRIGGER = 72;

// Pull-to-refresh — mobile only: pull down from scroll-top to revalidate the page
export default function PullToRefresh() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [done, setDone] = useState(false);
  const pullRef = useRef(0);

  useEffect(() => {
    let startY = -1;

    const onStart = (e: TouchEvent) => {
      startY = window.scrollY <= 0 ? e.touches[0].clientY : -1;
    };
    const onMove = (e: TouchEvent) => {
      if (startY < 0) return;
      const d = e.touches[0].clientY - startY;
      pullRef.current = d > 0 && window.scrollY <= 0 ? Math.min(d * 0.5, 110) : 0;
      setPull(pullRef.current);
    };
    const onEnd = () => {
      if (pullRef.current > TRIGGER) {
        navigator.vibrate?.(10);
        setRefreshing(true);
        router.refresh();
        setTimeout(() => {
          setRefreshing(false);
          setDone(true);
          setPull(0);
          pullRef.current = 0;
          setTimeout(() => setDone(false), 600);
        }, 900);
      } else {
        setPull(0);
        pullRef.current = 0;
      }
      startY = -1;
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, [router]);

  const visible = pull > 6 || refreshing || done;
  const progress = Math.min(pull / TRIGGER, 1);

  return (
    <motion.div
      aria-hidden
      initial={false}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: reduce ? 0 : 0.15 }}
      className="lg:hidden fixed top-3 inset-x-0 z-30 flex justify-center pointer-events-none"
    >
      <motion.div
        animate={
          reduce
            ? { y: 0, rotate: 0 }
            : { y: refreshing ? 0 : Math.min(pull - 36, 8), rotate: refreshing ? 0 : progress * 180 }
        }
        className="w-9 h-9 rounded-full bg-white shadow-md border border-brand-grey/10
          flex items-center justify-center text-brand-burgundy"
      >
        {refreshing ? (
          <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M21 12a9 9 0 11-6.2-8.56" />
          </svg>
        ) : done ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12l5 5L20 7" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        )}
      </motion.div>
    </motion.div>
  );
}
