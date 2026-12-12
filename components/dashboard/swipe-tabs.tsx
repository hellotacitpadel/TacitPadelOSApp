"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

const DIST = 90;  // px horizontal travel to switch tab
const SLOP = 50;  // max vertical drift
const EDGE = 24;  // left-edge zone reserved for swipe-back

// Sideways swipe between the mobile tab destinations (left = next, right = prev)
export default function SwipeTabs({ hrefs }: { hrefs: string[] }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const idx = hrefs.indexOf(pathname);
    if (idx < 0) return;

    let x0 = -1;
    let y0 = 0;

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const el = e.target as Element | null;
      // Skip edge zone (swipe-back) and horizontally scrollable areas
      if (
        t.clientX <= EDGE ||
        el?.closest?.(".overflow-x-auto, .overflow-x-scroll, [data-hscroll], input, textarea, select")
      ) {
        x0 = -1;
        return;
      }
      x0 = t.clientX;
      y0 = t.clientY;
    };
    const onMove = (e: TouchEvent) => {
      if (x0 < 0) return;
      if (Math.abs(e.touches[0].clientY - y0) > SLOP) x0 = -1;
    };
    const onEnd = (e: TouchEvent) => {
      if (x0 < 0) return;
      const dx = e.changedTouches[0].clientX - x0;
      x0 = -1;
      if (Math.abs(dx) < DIST) return;
      const next = dx < 0 ? idx + 1 : idx - 1;
      if (next >= 0 && next < hrefs.length) router.push(hrefs[next]);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, [pathname, hrefs, router]);

  return null;
}
