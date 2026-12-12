"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";

function rel(ts: number): string {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 30) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

// "Updated Xm ago" + refresh affordance — shows how stale the
// server-rendered data is; refreshes in place via router.refresh().
function StaleStamp() {
  const router = useRouter();
  const [ts, setTs] = useState(() => Date.now());
  const [, force] = useState(0);
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <button
      onClick={() => {
        setSpinning(true);
        router.refresh();
        setTs(Date.now());
        setTimeout(() => setSpinning(false), 600);
      }}
      className="mt-1.5 inline-flex items-center gap-1.5 font-body text-[12px]
        text-brand-grey/70 hover:text-brand-navy transition-colors"
      aria-label="Refresh data"
    >
      <svg
        width="12" height="12" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        strokeLinejoin="round"
        className={spinning ? "animate-spin" : ""}
      >
        <path d="M21 12a9 9 0 11-2.64-6.36M21 3v6h-6" />
      </svg>
      Updated {rel(ts)}
    </button>
  );
}

// iOS collapsing-title — the large title scrolls away naturally; once past
// ~56px a compact centered title fades into a blurred top bar (with the
// page's action, like iOS keeping Edit/+ reachable in the nav bar).
export default function CollapsingHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 56);
    h();
    window.addEventListener("scroll", h, { passive: true });
    return () => window.removeEventListener("scroll", h);
  }, []);

  return (
    <>
      {/* Compact nav bar — crossfades in as the large title scrolls off */}
      <motion.div
        initial={false}
        animate={{ opacity: scrolled ? 1 : 0 }}
        transition={{ duration: 0.2 }}
        className={`fixed top-0 inset-x-0 lg:left-72 z-40
          bg-brand-off-white/85 backdrop-blur-xl
          border-b border-brand-grey/10
          ${scrolled ? "" : "pointer-events-none"}`}
      >
        <div className="px-6 lg:px-8 h-14 flex items-center justify-center relative">
          <span className="font-heading text-[17px] text-brand-navy truncate">
            {title}
          </span>
          {action && <div className="absolute right-4 lg:right-8">{action}</div>}
        </div>
      </motion.div>

      {/* Large title — scrolls away naturally */}
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-heading text-2xl text-brand-navy">{title}</h3>
          <p className="font-body text-brand-grey mt-1">{subtitle}</p>
          <StaleStamp />
        </div>
        {action}
      </div>
    </>
  );
}
