"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import AiChat, { type AiMode } from "./ai-chat";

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
      title: "Admin",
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
      title: "Admin",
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
  roles: string[];
  children: React.ReactNode;
}

export default function DashboardShell({
  firstName,
  lastName = "",
  roles,
  children,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [closedGroups, setClosedGroups] = useState<Set<string>>(new Set());
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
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

  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const primaryRole = (roles.includes("admin")
    ? "admin"
    : roles.includes("supervisor")
    ? "supervisor"
    : "staff") as Role;

  const groups = navGroups[primaryRole];
  const nav = groups.flatMap((g) => g.items);
  const mobileHrefs = [
    "/admin-panel/dashboard",
    "/admin-panel/events",
    "/admin-panel/people",
    "/admin-panel/sales",
  ];
  const mobileNav = mobileHrefs
    .map((href) => nav.find((item) => item.href === href))
    .filter((item): item is NavItem => !!item);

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

      // Cmd/Ctrl + 1-9 jumps to a nav item
      if (/^[1-9]$/.test(e.key)) {
        const item = nav[Number(e.key) - 1];
        if (item) {
          e.preventDefault();
          router.push(item.href);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, pathname, router]);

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
    <div className="min-h-screen bg-brand-off-white flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 w-72 max-w-[85vw] h-dvh lg:h-screen bg-brand-burgundy flex flex-col shrink-0
          transform transition-all duration-300 lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          ${collapsed ? "lg:w-20" : "lg:w-64"}`}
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
            className="hidden lg:flex items-center justify-center w-8 h-8 rounded-lg
              text-white/50 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar (⌘\\)" : "Collapse sidebar (⌘\\)"}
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
            <div key={group.title ?? "main"} className={gi > 0 ? "mt-4" : ""}>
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
                      // tooltips are desktop-sidebar only — on touch they linger after taps
                      if (!window.matchMedia("(min-width: 1024px)").matches) return;
                      const r = e.currentTarget.getBoundingClientRect();
                      const aside = e.currentTarget.closest("aside");
                      setNavTip({
                        label: item.label,
                        shortcut: shortcutIdx > 0 && shortcutIdx <= 9 ? `⌘${shortcutIdx}` : undefined,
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
              aria-label="Keyboard shortcuts"
              className="group relative shrink-0 w-9 h-9 flex items-center justify-center
                rounded-lg text-white/50 hover:text-white hover:bg-white/10
                transition-colors"
            >
              <Icon name="keyboard" className="w-[18px] h-[18px]" />
              <span
                className="hidden group-hover:flex absolute left-full ml-3 z-50
                  items-center px-3 py-1.5 rounded-lg bg-brand-navy shadow-lg
                  font-body text-xs text-white whitespace-nowrap pointer-events-none"
              >
                Shortcuts (?)
              </span>
            </button>
            {/* Sign out */}
            <button
              onClick={handleSignOut}
              aria-label="Sign Out"
              className="group relative shrink-0 w-9 h-9 flex items-center justify-center
                rounded-lg text-white/50 hover:text-white hover:bg-white/10
                transition-colors"
            >
              <Icon name="logout" className="w-[18px] h-[18px]" />
              <span
                className="hidden group-hover:flex absolute left-full ml-3 z-50
                  items-center px-3 py-1.5 rounded-lg bg-brand-navy shadow-lg
                  font-body text-xs text-white whitespace-nowrap pointer-events-none"
              >
                Sign Out
              </span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        <main
          className="flex-1 p-6 pb-24 lg:p-8 overflow-x-auto transition-[padding] duration-300"
          style={{ paddingRight: aiOpen && isLg && aiMode === "sidebar" ? aiWidth : undefined }}
        >
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar — portal'd so ancestor transforms can't break fixed positioning */}
      {mounted &&
        createPortal(
          <nav
            className={`lg:hidden fixed bottom-0 inset-x-0 z-40 bg-brand-burgundy/95
              backdrop-blur border-t border-white/10
              transform transition-transform duration-300
              ${sidebarOpen ? "translate-y-full" : "translate-y-0"}`}
          >
        <div className="flex items-stretch pb-[env(safe-area-inset-bottom)]">
          {mobileNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center gap-1 py-2.5
                font-body text-[10px] transition-colors
                ${isActive(item.href) ? "text-brand-yellow" : "text-white/60"}`}
            >
              <Icon name={item.icon} className="w-5 h-5" />
              {item.label}
            </Link>
          ))}
          <button
            onClick={() => setSidebarOpen(true)}
            className="flex-1 flex flex-col items-center gap-1 py-2.5
              font-body text-[10px] text-white/60 transition-colors"
          >
            <Icon name="grid" className="w-5 h-5" />
            More
          </button>
        </div>
          </nav>,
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

      {/* Keyboard shortcuts cheat sheet */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm
            flex items-center justify-center p-6"
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                Keyboard Shortcuts
              </h2>
              <button
                onClick={() => setShortcutsOpen(false)}
                aria-label="Close"
                className="w-8 h-8 flex items-center justify-center rounded-lg
                  text-brand-navy/40 hover:text-brand-navy hover:bg-brand-navy/5
                  transition-colors"
              >
                <Icon name="close" className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              {[
                { keys: ["?"], label: "Show shortcuts" },
                { keys: ["⌘", "J"], label: "Toggle AI assistant" },
                { keys: ["⌘", "⇧", ";"], label: "New AI chat" },
                { keys: ["⌘", "\\"], label: "Toggle sidebar" },
                { keys: ["⌘", "→"], label: "Next module" },
                { keys: ["⌘", "←"], label: "Previous module" },
                { keys: ["Esc"], label: "Close menus & dialogs" },
              ].map((s) => (
                <div key={s.label} className="flex items-center justify-between">
                  <span className="font-body text-sm text-brand-navy/80">
                    {s.label}
                  </span>
                  <span className="flex items-center gap-1">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className="min-w-[26px] px-1.5 py-1 rounded-md bg-brand-off-white
                          border border-brand-navy/10 border-b-2 text-center
                          font-body text-xs text-brand-navy"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>

            {/* Per-module jump shortcuts — mirrors the nav tooltips */}
            <p className="px-0 pt-4 pb-1.5 font-body text-xs font-semibold text-brand-grey uppercase tracking-wide">
              Jump to
            </p>
            <div className="space-y-3">
              {nav.slice(0, 9).map((item, i) => (
                <div key={item.href} className="flex items-center justify-between">
                  <span className="font-body text-sm text-brand-navy/80">
                    {item.label}
                  </span>
                  <span className="flex items-center gap-1">
                    {["⌘", String(i + 1)].map((k) => (
                      <kbd
                        key={k}
                        className="min-w-[26px] px-1.5 py-1 rounded-md bg-brand-off-white
                          border border-brand-navy/10 border-b-2 text-center
                          font-body text-xs text-brand-navy"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>

            <p className="font-body text-xs text-brand-navy/40 mt-5 text-center">
              On Windows/Linux use <kbd className="px-1 rounded bg-brand-off-white border border-brand-navy/10 text-[10px]">Ctrl</kbd> instead of <kbd className="px-1 rounded bg-brand-off-white border border-brand-navy/10 text-[10px]">⌘</kbd>
            </p>
          </div>
        </div>
      )}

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
  );
}
