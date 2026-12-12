"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import AiChat, { type AiMode } from "./ai-chat";
import SessionWatermark from "./session-watermark";
import PullToRefresh from "./pull-to-refresh";
import SwipeBack from "./swipe-back";
import SwipeTabs from "./swipe-tabs";
import OfflineBanner from "./offline-banner";
import OfflineQueueDrainer from "@/components/ui/offline-queue-drainer";
import PendingChanges from "@/components/ui/pending-changes";
import { PendingSalesProvider } from "@/components/ui/pending-sales";
import { ExpandNavProvider } from "@/components/ui/expand-nav";

type Role = "staff" | "supervisor" | "admin";

interface NavItem {
  label: string;
  icon: string;
  href: string;
}

interface NavGroup {
  title?: string;
  items: NavItem[];
}

const navGroups: Record<Role, NavGroup[]> = {
  staff: [
    { items: [{ label: "Dashboard", icon: "home", href: "/admin-panel/dashboard" }] },
    {
      title: "Booking",
      items: [
        { label: "Events", icon: "calendar", href: "/admin-panel/events" },
        { label: "People", icon: "people", href: "/admin-panel/people" },
        { label: "Schedule", icon: "clock", href: "/admin-panel/schedule" },
        { label: "CRM", icon: "chat", href: "/admin-panel/crm" },
        { label: "Tasks", icon: "check", href: "/admin-panel/tasks" },
      ],
    },
    {
      title: "Finance",
      items: [{ label: "Sales", icon: "sales", href: "/admin-panel/sales" }],
    },
    {
      items: [{ label: "Settings", icon: "gear", href: "/admin-panel/settings" }],
    },
  ],
  supervisor: [
    { items: [{ label: "Dashboard", icon: "home", href: "/admin-panel/dashboard" }] },
    {
      title: "Booking",
      items: [
        { label: "Events", icon: "calendar", href: "/admin-panel/events" },
        { label: "People", icon: "people", href: "/admin-panel/people" },
        { label: "Schedule", icon: "clock", href: "/admin-panel/schedule" },
        { label: "CRM", icon: "chat", href: "/admin-panel/crm" },
        { label: "Tasks", icon: "check", href: "/admin-panel/tasks" },
      ],
    },
    {
      title: "Finance",
      items: [
        { label: "Sales", icon: "sales", href: "/admin-panel/sales" },
        { label: "Ledger", icon: "chart", href: "/admin-panel/ledger" },
        { label: "Invoices", icon: "receipt", href: "/admin-panel/invoices" },
        { label: "Pricing", icon: "tag", href: "/admin-panel/pricing" },
      ],
    },
    {
      title: "Team",
      items: [{ label: "Employees", icon: "badge", href: "/admin-panel/employees" }],
    },
    {
      items: [{ label: "Settings", icon: "gear", href: "/admin-panel/settings" }],
    },
  ],
  admin: [
    { items: [{ label: "Dashboard", icon: "home", href: "/admin-panel/dashboard" }] },
    {
      title: "Booking",
      items: [
        { label: "Events", icon: "calendar", href: "/admin-panel/events" },
        { label: "People", icon: "people", href: "/admin-panel/people" },
        { label: "CRM", icon: "chat", href: "/admin-panel/crm" },
        { label: "Tasks", icon: "check", href: "/admin-panel/tasks" },
      ],
    },
    {
      title: "Finance",
      items: [
        { label: "Sales", icon: "sales", href: "/admin-panel/sales" },
        { label: "Ledger", icon: "chart", href: "/admin-panel/ledger" },
        { label: "Invoices", icon: "receipt", href: "/admin-panel/invoices" },
        { label: "Pricing", icon: "tag", href: "/admin-panel/pricing" },
      ],
    },
    {
      title: "Team",
      items: [{ label: "Employees", icon: "badge", href: "/admin-panel/employees" }],
    },
    {
      title: "Network",
      items: [
        { label: "Organisations", icon: "building", href: "/admin-panel/organisations" },
        { label: "Areas", icon: "pin", href: "/admin-panel/areas" },
        { label: "Clubs", icon: "grid", href: "/admin-panel/clubs" },
      ],
    },
    {
      title: "Admin",
      items: [
        { label: "Users & Roles", icon: "shield", href: "/admin-panel/users" },
        { label: "Settings", icon: "gear", href: "/admin-panel/settings" },
      ],
    },
  ],
};

const iconPaths: Record<string, string> = {
  home: "M3 12l9-9 9 9M5 10v10h14V10",
  calendar: "M8 2v4M16 2v4M3 10h18M5 6h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z",
  wallet: "M3 7h18a2 2 0 012 2v8a2 2 0 01-2 2H3a2 2 0 01-2-2V9a2 2 0 012-2zM3 7V5a2 2 0 012-2h12M16 13h2",
  academy: "M12 2L2 7l10 5 10-5-10-5zM2 7v10l10 5 10-5V7M6 9.5v4.5l6 3 6-3V9.5",
  person: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c0-4 4-6 8-6s8 2 8 6",
  people: "M17 20c0-3 3-4 3-6a3 3 0 10-6 0c0 2 3 3 3 6M9 20c0-3-3-4-3-6a3 3 0 116 0c0 2-3 3-3 6M12 12a4 4 0 100-8 4 4 0 000 8z",
  sales: "M3 3h18v4H3zM5 7v12a2 2 0 002 2h10a2 2 0 002-2V7M9 11h6M9 15h6",
  clock: "M12 7v5l3 3M12 22a10 10 0 100-20 10 10 0 000 20z",
  chart: "M3 3v18h18M7 16l4-4 3 3 5-6",
  building: "M4 22V4a1 1 0 011-1h8a1 1 0 011 1v18M14 22V8a1 1 0 011-1h4a1 1 0 011 1v14M4 22h18M8 7h2M8 11h2M8 15h2",
  pin: "M12 21s-7-5.5-7-11a7 7 0 1114 0c0 5.5-7 11-7 11zM12 12a2 2 0 100-4 2 2 0 000 4z",
  tag: "M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.83zM7 7h.01",
  receipt: "M4 2h16a1 1 0 011 1v19l-3-2-3 2-3-2-3 2-3-2-3 2V3a1 1 0 011-1zM8 7h8M8 11h8M8 15h5",
  badge: "M7 4h10a2 2 0 012 2v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6a2 2 0 012-2zM12 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8.5 16c.8-1.5 2-2 3.5-2s2.7.5 3.5 2",
  shield: "M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3z",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  bell: "M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  close: "M6 6l12 12M18 6L6 18",
  keyboard: "M2 7a2 2 0 012-2h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V7zM6 9h2M10 9h2M14 9h2M18 9h0M6 12h2M10 12h2M14 12h2M18 12h0M8 15h8",
  gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 13a7.4 7.4 0 000-2l2-1.5-2-3.5-2.4 1a7.4 7.4 0 00-1.7-1l-.3-2.5h-4l-.3 2.5a7.4 7.4 0 00-1.7 1l-2.4-1-2 3.5L4.6 11a7.4 7.4 0 000 2l-2 1.5 2 3.5 2.4-1a7.4 7.4 0 001.7 1l.3 2.5h4l.3-2.5a7.4 7.4 0 001.7-1l2.4 1 2-3.5-2-1.5z",
  chat: "M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z",
  check: "M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11",
};

export function Icon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconPaths[name] || iconPaths.home} />
    </svg>
  );
}

interface DashboardShellProps {
  firstName: string;
  lastName?: string;
  email?: string;
  roles: string[];
  children: React.ReactNode;
}

export default function DashboardShell({
  firstName,
  lastName = "",
  email = "",
  roles,
  children,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);
  const [collapsed, setCollapsed] = useState(false);
  const [sbWidth, setSbWidth] = useState(256);
  const [sbResizing, setSbResizing] = useState(false);
  const sbDrag = useRef({ x: 0, w: 0 });
  const [closedGroups, setClosedGroups] = useState<Set<string>>(new Set());
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [coachStep, setCoachStep] = useState(-1);
  useEffect(() => {
    try {
      if (!localStorage.getItem("coach-seen-v1")) setCoachStep(0);
    } catch (e) {}
  }, []);
  const coachDone = () => {
    try { localStorage.setItem("coach-seen-v1", "1"); } catch (e) {}
    setCoachStep(-1);
  };
  const [navTip, setNavTip] = useState<{ label: string; shortcut?: string; x: number; y: number } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiWidth, setAiWidth] = useState(400);
  const [aiMode, setAiMode] = useState<AiMode>("sidebar");
  const [isLg, setIsLg] = useState(false);
  useEffect(() => {
    setMounted(true);
    try {
      const saved = Number(localStorage.getItem("ai-chat-width"));
      if (saved >= 320 && saved <= 760) setAiWidth(saved);
      const m = localStorage.getItem("ai-chat-mode");
      if (m === "sidebar" || m === "floating" || m === "full") setAiMode(m);
    } catch { /* ignore */ }
    const mq = window.matchMedia("(min-width: 1024px)");
    setIsLg(mq.matches);
    const fn = (e: MediaQueryListEvent) => setIsLg(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);

  // Lock body scroll while the mobile sidebar is open
  useEffect(() => {
    if (!sidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sidebarOpen]);

  // Hide the mobile tab bar when scrolling down, reveal on scroll up
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y > 64 && y - lastY > 6) setTabHidden(true);
      else if (lastY - y > 6 || y <= 64) setTabHidden(false);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const primaryRole = (roles.includes("admin")
    ? "admin"
    : roles.includes("supervisor")
    ? "supervisor"
    : "staff") as Role;

  const groups = navGroups[primaryRole];
  const nav = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const mobileHrefs = [
    "/admin-panel/dashboard",
    "/admin-panel/events",
    "/admin-panel/people",
    "/admin-panel/sales",
  ];
  const mobileNav = mobileHrefs
    .map((href) => nav.find((item) => item.href === href))
    .filter((item): item is NavItem => !!item);

  // Warm sibling module routes so switching feels instant — dev compiles the
  // route + runs its queries ahead of the click; prod no-ops on cached links.
  useEffect(() => {
    const hrefs = nav.map((i) => i.href);
    let cancelled = false;
    const warm = (i: number) => {
      if (cancelled || i >= hrefs.length) return;
      router.prefetch(hrefs[i]);
      window.requestIdleCallback?.(() => warm(i + 1)) ?? setTimeout(() => warm(i + 1), 250);
    };
    const start = setTimeout(() => warm(0), 1200);
    return () => { cancelled = true; clearTimeout(start); };
  }, [nav, router]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const mod = e.metaKey || e.ctrlKey;

      // Esc closes overlays
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setShortcutsOpen(false);
        return;
      }
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return;
      }

      // ? opens the shortcut cheat sheet
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
        return;
      }

      if (!mod) return;

      // Cmd/Ctrl + \ toggles the sidebar (like Notion)
      if (e.key === "\\") {
        e.preventDefault();
        setCollapsed((c) => !c);
        return;
      }

      // Cmd/Ctrl + Arrow moves between modules
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const idx = nav.findIndex(
          (item) => pathname === item.href || pathname.startsWith(item.href + "/")
        );
        const next =
          idx === -1
            ? e.key === "ArrowRight" ? 0 : nav.length - 1
            : (idx + (e.key === "ArrowRight" ? 1 : -1) + nav.length) % nav.length;
        router.push(nav[next].href);
        return;
      }

      // Cmd/Ctrl + digit jumps to a nav item:
      // ⌘1-9 → items 1-9 · ⌘0 → 10th · ⌘⇧1-9 → items 11-19
      // (e.code not e.key — Shift turns digits into symbols on most layouts)
      const dm = e.code.match(/^Digit([0-9])$/);
      if (dm) {
        const n = Number(dm[1]);
        const idx = n === 0 ? 9 : e.shiftKey ? 9 + n : n - 1;
        const item = nav[idx];
        if (item) {
          e.preventDefault();
          router.push(item.href);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, pathname, router]);

  // Restore persisted sidebar width (desktop)
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("sidebar-width"));
      if (saved >= 180 && saved <= 360) setSbWidth(saved);
    } catch { /* ignore */ }
  }, []);

  // Sidebar edge-drag resize — same pattern as the AI drawer
  function startSbResize(e: React.PointerEvent) {
    e.preventDefault();
    sbDrag.current = { x: e.clientX, w: collapsed ? 80 : sbWidth };
    setSbResizing(true);
    let latest = sbDrag.current.w;
    const onMove = (ev: PointerEvent) => {
      latest = sbDrag.current.w + (ev.clientX - sbDrag.current.x);
      if (latest < 120) {
        setCollapsed(true);
      } else {
        setCollapsed(false);
        setSbWidth(Math.min(360, Math.max(180, latest)));
      }
    };
    const onUp = () => {
      setSbResizing(false);
      if (latest >= 120) {
        try {
          localStorage.setItem("sidebar-width", String(Math.min(360, Math.max(180, latest))));
        } catch { /* ignore */ }
      }
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // Sheet entrance style: bottom-sheet on mobile, centered popover on sm+
  // (evaluated lazily — overlays only mount on interaction, post-hydration)
  const smUp = typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches;

  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const initials = [firstName[0], lastName[0]]
    .filter(Boolean)
    .join("")
    .toUpperCase();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  function toggleGroup(title: string) {
    setClosedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/admin-panel/login");
    router.refresh();
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-brand-off-white flex">
      <SessionWatermark email={email} />
      <PullToRefresh />
      <SwipeBack />
      <SwipeTabs hrefs={mobileHrefs} />
      <OfflineBanner />
      <OfflineQueueDrainer />
      <PendingChanges />
      {/* Sidebar */}
      <aside
        style={{ ["--sbw" as string]: `${collapsed ? 80 : sbWidth}px` } as React.CSSProperties}
        className={`fixed lg:sticky top-0 left-0 z-50 w-72 max-w-[85vw] h-dvh lg:h-screen bg-brand-burgundy flex flex-col shrink-0
          transform transition-all duration-300 lg:translate-x-0 lg:w-[var(--sbw)]
          ${sbResizing && !collapsed ? "lg:transition-none" : ""}
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Logo + collapse toggle */}
        <div
          className={`px-6 py-6 border-b border-white/10 flex items-center
            ${collapsed ? "lg:justify-center lg:px-2" : "justify-between"}`}
        >
          <Link href="/admin-panel" className={collapsed ? "lg:hidden" : ""}>
            <Image
              src="/images/tacit-padel-logo.png"
              alt="Tacit Padel"
              width={256}
              height={144}
              className="h-16 w-auto object-contain"
              priority
            />
          </Link>
          <button
            onClick={() => setCollapsed((c) => !c)}
            onMouseEnter={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const aside = e.currentTarget.closest("aside");
              setNavTip({
                label: collapsed ? "Expand sidebar" : "Collapse sidebar",
                shortcut: "⌘\\",
                x: (aside?.getBoundingClientRect().right ?? r.right) + 6,
                y: r.top + r.height / 2,
              });
            }}
            onMouseLeave={() => setNavTip(null)}
            className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg
              text-white/50 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={collapsed ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} />
            </svg>
          </button>
          {/* Mobile close */}
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden flex items-center justify-center w-8 h-8 rounded-lg
              text-white/50 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close menu"
          >
            <Icon name="close" className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto overscroll-contain">
          {groups.map((group, gi) => {
            const closed = !!group.title && closedGroups.has(group.title);
            return (
            <div key={group.title ?? `untitled-${gi}`} className={gi > 0 ? "mt-4" : ""}>
              {group.title && (
                <>
                  <button
                    onClick={() => toggleGroup(group.title!)}
                    className={`w-full flex items-center justify-between px-4 pb-1.5
                      font-body text-[11px] font-semibold uppercase tracking-[0.14em]
                      text-white/45 hover:text-white/70 transition-colors
                      ${collapsed ? "lg:hidden" : ""}`}
                  >
                    {group.title}
                    <svg
                      width="10"
                      height="10"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`transition-transform duration-200 ${closed ? "-rotate-90" : ""}`}
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                  {collapsed && (
                    <div className="hidden lg:block mx-3 mb-3 border-t border-white/10" />
                  )}
                </>
              )}
              <div className={`space-y-1 ${closed ? (collapsed ? "hidden lg:block" : "hidden") : ""}`}>
                {group.items.map((item) => {
                  const shortcutIdx = nav.findIndex((i) => i.href === item.href) + 1;
                  return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => { setSidebarOpen(false); setNavTip(null); }}
                    onMouseEnter={(e) => {
                      router.prefetch(item.href);
                      // tooltips are desktop-sidebar only — on touch they linger after taps
                      if (!window.matchMedia("(min-width: 1024px)").matches) return;
                      const r = e.currentTarget.getBoundingClientRect();
                      const aside = e.currentTarget.closest("aside");
                      setNavTip({
                        label: item.label,
                        shortcut:
                          shortcutIdx > 0 && shortcutIdx <= 9
                            ? `⌘${shortcutIdx}`
                            : shortcutIdx === 10
                              ? "⌘0"
                              : shortcutIdx > 10 && shortcutIdx <= 19
                                ? `⌘⇧${shortcutIdx - 9}`
                                : undefined,
                        x: (aside?.getBoundingClientRect().right ?? r.right) + 6,
                        y: r.top + r.height / 2,
                      });
                    }}
                    onMouseLeave={() => setNavTip(null)}
                    className={`group relative w-full flex items-center gap-3 px-4 py-2.5 rounded-lg
                      font-body text-sm transition-all
                      ${isActive(item.href)
                        ? "bg-white/10 text-brand-yellow"
                        : "text-white/60 hover:text-white hover:bg-white/5"
                      }
                      ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
                  >
                    <Icon name={item.icon} className="w-5 h-5 shrink-0" />
                    <span className={collapsed ? "lg:hidden" : ""}>{item.label}</span>
                  </Link>
                  );
                })}
              </div>
            </div>
            );
          })}
        </nav>

        {/* User card + sign out */}
        <div className="px-3 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-white/10">
          <div
            className={`flex items-center gap-1
              ${collapsed ? "lg:flex-col lg:gap-2" : ""}`}
          >
            {/* User card → Profile */}
            <Link
              href="/admin-panel/profile"
              className={`group relative flex items-center gap-3 min-w-0 flex-1
                px-2 py-2 rounded-lg hover:bg-white/5 transition-colors
                ${collapsed ? "lg:flex-none lg:justify-center lg:px-0" : ""}`}
            >
              <div
                className="w-9 h-9 rounded-full bg-brand-yellow/15 border border-brand-yellow/30
                  flex items-center justify-center shrink-0"
              >
                <span className="font-heading text-sm text-brand-yellow">
                  {initials}
                </span>
              </div>
              <div className={`min-w-0 ${collapsed ? "lg:hidden" : ""}`}>
                <p className="font-body text-white/90 text-sm font-medium truncate">
                  {fullName}
                </p>
                <span
                  className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-white/10
                    font-body text-[10px] text-white/60 uppercase tracking-wide"
                >
                  {primaryRole}
                </span>
              </div>
              {collapsed && (
                <span
                  className="hidden lg:group-hover:flex absolute left-full ml-3 z-50
                    items-center px-3 py-1.5 rounded-lg bg-brand-navy shadow-lg
                    font-body text-xs text-white whitespace-nowrap pointer-events-none"
                >
                  {fullName} · <span className="capitalize ml-1">{primaryRole}</span>
                </span>
              )}
            </Link>
            {/* Shortcuts */}
            <button
              onClick={() => setShortcutsOpen(true)}
              onMouseEnter={(e) => {
                if (!window.matchMedia("(min-width: 1024px)").matches) return;
                const r = e.currentTarget.getBoundingClientRect();
                const aside = e.currentTarget.closest("aside");
                setNavTip({
                  label: "Shortcuts",
                  shortcut: "?",
                  x: (aside?.getBoundingClientRect().right ?? r.right) + 6,
                  y: r.top + r.height / 2,
                });
              }}
              onMouseLeave={() => setNavTip(null)}
              aria-label="Keyboard shortcuts"
              className="shrink-0 w-9 h-9 flex items-center justify-center
                rounded-lg text-white/50 hover:text-white hover:bg-white/10
                transition-colors"
            >
              <Icon name="keyboard" className="w-[18px] h-[18px]" />
            </button>
            {/* Sign out */}
            <button
              onClick={handleSignOut}
              onMouseEnter={(e) => {
                if (!window.matchMedia("(min-width: 1024px)").matches) return;
                const r = e.currentTarget.getBoundingClientRect();
                const aside = e.currentTarget.closest("aside");
                setNavTip({
                  label: "Sign out",
                  x: (aside?.getBoundingClientRect().right ?? r.right) + 6,
                  y: r.top + r.height / 2,
                });
              }}
              onMouseLeave={() => setNavTip(null)}
              aria-label="Sign Out"
              className="shrink-0 w-9 h-9 flex items-center justify-center
                rounded-lg text-white/50 hover:text-white hover:bg-white/10
                transition-colors"
            >
              <Icon name="logout" className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
        {/* Desktop resize handle — drag the right edge (AI drawer pattern) */}
        <div
          onPointerDown={startSbResize}
          className="hidden lg:block group/sbdrag absolute top-0 -right-1.5 w-3 h-full
            cursor-ew-resize z-10"
        >
          <div className="w-px h-full mx-auto bg-white/0 group-hover/sbdrag:bg-white/25 transition-colors" />
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content — pushed aside when the drawer opens (mobile) */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-transform duration-300
          ${sidebarOpen ? "translate-x-72 lg:translate-x-0" : "translate-x-0"}`}
      >
        <main
          className="flex-1 p-6 pb-24 lg:p-8 overflow-x-auto transition-[padding] duration-300"
          style={{ paddingRight: aiOpen && isLg && aiMode === "sidebar" ? aiWidth + 24 : undefined }}
        >
          <PendingSalesProvider>
            <ExpandNavProvider>{children}</ExpandNavProvider>
          </PendingSalesProvider>
        </main>
      </div>

      {/* Mobile bottom tab bar — portal'd so ancestor transforms can't break fixed positioning.
           Springs out when the drawer opens, springs back when it closes. */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {!sidebarOpen && (
          <motion.nav
            initial={false}
            animate={{ y: tabHidden ? "120%" : "0%" }}
            exit={{ y: "120%" }}
            transition={{ type: "spring", stiffness: 400, damping: 32 }}
            className="lg:hidden fixed bottom-0 inset-x-0 z-40"
          >
        <div className="mx-3 mb-[calc(env(safe-area-inset-bottom)+0.75rem)]
          flex items-stretch rounded-full bg-brand-burgundy/95 backdrop-blur-xl
          border border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.25)] px-1">
          {mobileNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onMouseEnter={() => router.prefetch(item.href)}
              onTouchStart={() => router.prefetch(item.href)}
                className={`flex-1 flex flex-col items-center gap-0.5 py-2.5
                  font-body text-[10px] transition-colors
                  ${isActive(item.href) ? "text-brand-yellow" : "text-white/60"}`}
              >
                <motion.span
                  key={String(isActive(item.href))}
                  initial={isActive(item.href) ? { scale: 0.5, y: 3 } : false}
                  animate={{ scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 400, damping: 20 }}
                  className="flex"
                >
                  <Icon name={item.icon} className="w-5 h-5" />
                </motion.span>
                {item.label}
              </Link>
          ))}
          <button
            onClick={() => {
              if (longPressFiredRef.current) { longPressFiredRef.current = false; return; }
              setSidebarOpen(true);
            }}
            onTouchStart={() => {
              longPressFiredRef.current = false;
              longPressRef.current = setTimeout(() => {
                longPressFiredRef.current = true;
                navigator.vibrate?.(10);
                setShortcutsOpen(true);
              }, 500);
            }}
            onTouchEnd={() => {
              if (longPressRef.current) clearTimeout(longPressRef.current);
            }}
            onTouchMove={() => {
              if (longPressRef.current) clearTimeout(longPressRef.current);
            }}
            className="flex-1 flex flex-col items-center gap-0.5 py-2.5
              font-body text-[10px] text-white/60 transition-colors"
          >
            <Icon name="grid" className="w-5 h-5" />
            More
          </button>
        </div>
          </motion.nav>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Nav hover tooltip — portalled so it escapes the nav's overflow clipping */}
      {mounted && navTip &&
        createPortal(
          <span
            className="fixed z-[100] -translate-y-1/2 flex items-center gap-1.5
              px-3 py-1.5 rounded-lg bg-brand-navy shadow-lg
              font-body text-xs text-white whitespace-nowrap pointer-events-none"
            style={{ left: navTip.x, top: navTip.y }}
          >
            {navTip.label}
            {navTip.shortcut && (
              <kbd className="px-1 py-0.5 rounded bg-white/10 font-body text-[10px] text-white/70">
                {navTip.shortcut}
              </kbd>
            )}
          </span>,
          document.body
        )}

      {/* Keyboard shortcuts cheat sheet — iOS grouped-list sheet */}
      <AnimatePresence>
      {shortcutsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm
            flex items-end sm:items-center justify-center sm:p-6"
          onClick={() => setShortcutsOpen(false)}
        >
          <motion.div
            initial={smUp ? { opacity: 0, scale: 0.96, y: 8 } : { y: "100%" }}
            animate={smUp ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
            exit={smUp ? { opacity: 0, scale: 0.96, y: 8 } : { y: "100%" }}
            transition={smUp
              ? { duration: 0.15, ease: [0.32, 0.72, 0, 1] }
              : { type: "spring", damping: 30, stiffness: 300 }}
            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-sm
              max-h-[85dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* iOS grab handle — mobile only */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1 rounded-full bg-brand-navy/15" />
            </div>
            <div className="flex items-center justify-between px-5 pt-2 sm:pt-5 pb-4 shrink-0">
              <h2 className="font-body font-semibold text-brand-navy text-[15px]">
                Keyboard Shortcuts
              </h2>
              <button
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close"
                className="w-7 h-7 flex items-center justify-center rounded-full
                  bg-brand-navy/[0.06] text-brand-navy/50 hover:text-brand-navy
                  transition-colors"
              >
                <Icon name="close" className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-y-auto overscroll-contain px-5 space-y-5
              pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {[
                {
                  title: "General",
                  rows: [
                    { keys: ["?"], label: "Show shortcuts" },
                    { keys: ["⌘", "J"], label: "Toggle AI assistant" },
                    { keys: ["⌘", "⇧", ";"], label: "New AI chat" },
                    { keys: ["⌘", "\\"], label: "Toggle sidebar" },
                    { keys: ["⌘", "→"], label: "Next module" },
                    { keys: ["⌘", "←"], label: "Previous module" },
                    { keys: ["Esc"], label: "Close menus & dialogs" },
                  ],
                },
                {
                  title: "Jump to",
                  rows: nav.slice(0, 19).map((item, i) => ({
                    label: item.label,
                    keys: i < 9 ? ["⌘", String(i + 1)]
                      : i === 9 ? ["⌘", "0"]
                      : ["⌘", "⇧", String(i - 9)],
                  })),
                },
              ].map((section) => (
                <section key={section.title}>
                  <p className="px-1 pb-1.5 font-body text-[11px] font-semibold
                    uppercase tracking-[0.12em] text-brand-grey">
                    {section.title}
                  </p>
                  <div className="rounded-2xl bg-brand-navy/[0.035] px-4
                    divide-y divide-brand-navy/[0.06]">
                    {section.rows.map((s) => (
                      <div key={s.label} className="flex items-center justify-between py-2.5">
                        <span className="font-body text-sm text-brand-navy/80">
                          {s.label}
                        </span>
                        <span className="flex items-center gap-1">
                          {s.keys.map((k) => (
                            <kbd
                              key={k}
                              className="min-w-[24px] px-1.5 py-1 rounded-md bg-white
                                border border-black/[0.07] shadow-[0_1px_1.5px_rgba(0,0,0,0.10)]
                                text-center font-body text-[11px] font-medium text-brand-navy/80"
                            >
                              {k}
                            </kbd>
                          ))}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
              <p className="font-body text-xs text-brand-navy/40 text-center">
                On Windows/Linux use Ctrl instead of ⌘
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* First-run coach marks — max 3, dismissable, one-time */}
      <AnimatePresence>
      {coachStep >= 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-[2px]
            flex items-end justify-center pb-32 px-6"
          onClick={coachDone}
        >
          <motion.div
            key={coachStep}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {[
              {
                t: "Swipe rows",
                b: "Swipe left on a row to reveal quick actions like Delete.",
              },
              {
                t: "Long-press for more",
                b: "Long-press (or right-click) a row for its full action menu — Open, Copy, Select, Delete.",
              },
              {
                t: "Gestures",
                b: "Pull down to refresh, swipe from the left edge to go back, and swipe sideways to switch tabs.",
              },
            ][coachStep] && (
              <>
                <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                  {[
                    "Swipe rows",
                    "Long-press for more",
                    "Gestures",
                  ][coachStep]}
                </h3>
                <p className="font-body text-sm text-brand-navy/80 mt-2 leading-relaxed">
                  {[
                    "Swipe left on a row to reveal quick actions like Delete.",
                    "Long-press (or right-click) a row for its full action menu — Open, Copy, Select, Delete.",
                    "Pull down to refresh, swipe from the left edge to go back, and swipe sideways to switch tabs.",
                  ][coachStep]}
                </p>
                <div className="flex items-center justify-between mt-5">
                  <span className="font-body text-xs text-brand-grey">
                    {coachStep + 1} of 3
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={coachDone}
                      className="px-4 py-2 rounded-full font-body text-sm text-brand-grey"
                    >
                      Skip
                    </button>
                    <button
                      onClick={() => coachStep < 2 ? setCoachStep(coachStep + 1) : coachDone()}
                      className="px-5 py-2 rounded-full bg-brand-burgundy text-brand-off-white
                        font-body font-semibold text-sm active:scale-[0.97] transition-transform"
                    >
                      {coachStep < 2 ? "Next" : "Got it"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* AI assistant — FAB + resizable drawer/sheet, portalled inside the component */}
      <AiChat
        open={aiOpen}
        onOpenChange={setAiOpen}
        width={aiWidth}
        onWidthChange={setAiWidth}
        mode={aiMode}
        onModeChange={(m) => {
          setAiMode(m);
          try {
            localStorage.setItem("ai-chat-mode", m);
          } catch { /* ignore */ }
        }}
      />
    </div>
    </MotionConfig>
  );
}
