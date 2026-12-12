"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const EDGE = 24;   // px from left edge where the gesture starts
const DIST = 72;   // px rightward travel to trigger
const SLOP = 40;   // max vertical drift

// Edge-swipe right → navigate back (mobile)
export default function SwipeBack() {
  const router = useRouter();

  useEffect(() => {
    let x0 = -1;
    let y0 = 0;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      x0 = t.clientX <= EDGE ? t.clientX : -1;
      y0 = t.clientY;
    };
    const onEnd = (e: TouchEvent) => {
      if (x0 < 0) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - x0;
      const dy = Math.abs(t.clientY - y0);
      if (dx > DIST && dy < SLOP) router.back();
      x0 = -1;
    };
    const onMove = (e: TouchEvent) => {
      if (x0 < 0) return;
      // Cancel if the gesture goes mostly vertical (scrolling)
      if (Math.abs(e.touches[0].clientY - y0) > SLOP) x0 = -1;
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

  return null;
}
