"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

// Session watermark — operator email tiled diagonally across every page.
// Portal'd + high z so it sits over all content, not just the gaps.
export default function SessionWatermark({ email }: { email: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted || !email) return null;

  return createPortal(
    <div
      aria-hidden
      className="pointer-events-none select-none fixed inset-0 z-[90] opacity-[0.055] text-brand-navy"
    >
      <svg className="h-full w-full">
        <defs>
          <pattern
            id="session-watermark"
            width="240"
            height="110"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-28)"
          >
            <text x="0" y="55" fontSize="11" fill="currentColor" className="font-body">
              {email}
            </text>
            <text x="120" y="110" fontSize="11" fill="currentColor" className="font-body">
              {email}
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#session-watermark)" />
      </svg>
    </div>,
    document.body
  );
}
