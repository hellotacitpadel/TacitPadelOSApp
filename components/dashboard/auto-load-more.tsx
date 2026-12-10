"use client";

import Link from "next/link";
import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

// Sentinel at the bottom of a list: proactively navigates to the next page
// (rows accumulate server-side) before the user reaches the end.
export default function AutoLoadMore({
  href,
  shown,
  total,
}: {
  href: string;
  shown: number;
  total: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const intersecting = useRef(false);
  const scrolled = useRef(false);

  const load = () => startTransition(() => router.push(href, { scroll: false }));

  useEffect(() => {
    const el = ref.current;
    if (!el || pending) return;

    // Fetch when the sentinel approaches the viewport — but only after a real
    // scroll, so it never fires on mount for short lists. The scroll listener
    // covers the case where the sentinel was already in view before scrolling.
    const obs = new IntersectionObserver(
      ([entry]) => {
        intersecting.current = entry.isIntersecting;
        if (entry.isIntersecting && scrolled.current) load();
      },
      { rootMargin: "800px" }
    );
    obs.observe(el);

    // capture phase: also catches scrolls inside nested containers (the table
    // has its own scroll area, its scroll events don't bubble to window)
    const onScroll = () => {
      scrolled.current = true;
      if (intersecting.current) load();
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });

    return () => {
      obs.disconnect();
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href, pending, router]);

  return (
    <div ref={ref} className="flex items-center justify-center gap-3 py-2">
      <span className="font-body text-xs text-brand-grey tabular-nums">
        {shown} of {total}
      </span>
      {pending ? (
        <span className="flex items-center gap-2 font-body text-sm text-brand-grey">
          <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M12 3a9 9 0 019 9" />
          </svg>
          Loading
        </span>
      ) : (
        <Link
          href={href}
          scroll={false}
          className="min-h-[44px] px-5 rounded-full bg-brand-burgundy
            font-body text-sm text-brand-off-white flex items-center gap-1.5
            hover:bg-brand-burgundy/90 active:scale-95 transition-all shadow-sm"
        >
          Load more · {total - shown} left
        </Link>
      )}
    </div>
  );
}
