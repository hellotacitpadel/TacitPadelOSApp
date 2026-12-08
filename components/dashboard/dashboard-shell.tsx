"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Role = "staff" | "supervisor" | "admin";

interface NavItem {
  label: string;
  icon: string;
  href: string;
}

const navItems: Record<Role, NavItem[]> = {
  staff: [
    { label: "Dashboard", icon: "home", href: "/admin-panel/dashboard" },
    { label: "Events", icon: "calendar", href: "/admin-panel/events" },
    { label: "People", icon: "people", href: "/admin-panel/people" },
    { label: "Sales", icon: "sales", href: "/admin-panel/sales" },
    { label: "Schedule", icon: "clock", href: "/admin-panel/schedule" },
    { label: "Settings", icon: "gear", href: "/admin-panel/settings" },
  ],
  supervisor: [
    { label: "Dashboard", icon: "home", href: "/admin-panel/dashboard" },
    { label: "Events", icon: "calendar", href: "/admin-panel/events" },
    { label: "People", icon: "people", href: "/admin-panel/people" },
    { label: "Sales", icon: "sales", href: "/admin-panel/sales" },
    { label: "Financials", icon: "chart", href: "/admin-panel/financials" },
    { label: "Schedule", icon: "clock", href: "/admin-panel/schedule" },
    { label: "Settings", icon: "gear", href: "/admin-panel/settings" },
  ],
  admin: [
    { label: "Dashboard", icon: "home", href: "/admin-panel/dashboard" },
    { label: "Events", icon: "calendar", href: "/admin-panel/events" },
    { label: "People", icon: "people", href: "/admin-panel/people" },
    { label: "Sales", icon: "sales", href: "/admin-panel/sales" },
    { label: "Financials", icon: "chart", href: "/admin-panel/financials" },
    { label: "Organisations", icon: "building", href: "/admin-panel/organisations" },
    { label: "Users & Roles", icon: "shield", href: "/admin-panel/users" },
    { label: "Settings", icon: "gear", href: "/admin-panel/settings" },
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
  shield: "M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3z",
  logout: "M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9",
  bell: "M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  close: "M6 6l12 12M18 6L6 18",
  gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 13a7.4 7.4 0 000-2l2-1.5-2-3.5-2.4 1a7.4 7.4 0 00-1.7-1l-.3-2.5h-4l-.3 2.5a7.4 7.4 0 00-1.7 1l-2.4-1-2 3.5L4.6 11a7.4 7.4 0 000 2l-2 1.5 2 3.5 2.4-1a7.4 7.4 0 001.7 1l.3 2.5h4l.3-2.5a7.4 7.4 0 001.7-1l2.4 1 2-3.5-2-1.5z",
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

  // Cmd/Ctrl + \ toggles the sidebar (like Notion)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        setCollapsed((c) => !c);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const primaryRole = (roles.includes("admin")
    ? "admin"
    : roles.includes("supervisor")
    ? "supervisor"
    : "staff") as Role;

  const nav = navItems[primaryRole];

  const fullName = [firstName, lastName].filter(Boolean).join(" ");
  const initials = [firstName[0], lastName[0]]
    .filter(Boolean)
    .join("")
    .toUpperCase();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-brand-off-white flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-brand-burgundy flex flex-col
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
        <nav className="flex-1 px-3 py-4 space-y-1">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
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
              {collapsed && (
                <span
                  className="hidden lg:group-hover:flex absolute left-full ml-3 z-50
                    items-center px-3 py-1.5 rounded-lg bg-brand-navy shadow-lg
                    font-body text-xs text-white whitespace-nowrap pointer-events-none"
                >
                  {item.label}
                </span>
              )}
            </Link>
          ))}
        </nav>

        {/* User card + sign out */}
        <div className="px-3 py-4 border-t border-white/10">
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
        <main className="flex-1 p-6 pb-24 lg:p-8 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 bg-brand-burgundy/95
          backdrop-blur border-t border-white/10
          transform transition-transform duration-300
          ${sidebarOpen ? "translate-y-full" : "translate-y-0"}`}
      >
        <div className="flex items-stretch pb-[env(safe-area-inset-bottom)]">
          {nav.slice(0, 4).map((item) => (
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
      </nav>
    </div>
  );
}
