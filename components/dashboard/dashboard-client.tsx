"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type Role = "customer" | "staff" | "supervisor" | "admin";

interface EventItem {
  id: string;
  title: string;
  scheduled_start: string | null;
  status: string | null;
  event_type: string | null;
  facility: string | null;
}

interface DashboardClientProps {
  firstName: string;
  roles: string[];
  hasStaffAccess: boolean;
  upcomingEvents: EventItem[];
}

const navItems = {
  customer: [
    { label: "Dashboard", icon: "home", active: true },
    { label: "My Bookings", icon: "calendar" },
    { label: "Wallet", icon: "wallet" },
    { label: "Academy", icon: "academy" },
    { label: "Profile", icon: "person" },
  ],
  staff: [
    { label: "Dashboard", icon: "home", active: true },
    { label: "Events", icon: "calendar" },
    { label: "People", icon: "people" },
    { label: "Sales", icon: "sales" },
    { label: "Schedule", icon: "clock" },
  ],
  supervisor: [
    { label: "Dashboard", icon: "home", active: true },
    { label: "Events", icon: "calendar" },
    { label: "People", icon: "people" },
    { label: "Sales", icon: "sales" },
    { label: "Financials", icon: "chart" },
    { label: "Schedule", icon: "clock" },
  ],
  admin: [
    { label: "Dashboard", icon: "home", active: true },
    { label: "Events", icon: "calendar" },
    { label: "People", icon: "people" },
    { label: "Sales", icon: "sales" },
    { label: "Financials", icon: "chart" },
    { label: "Organisations", icon: "building" },
    { label: "Users & Roles", icon: "shield" },
    { label: "Settings", icon: "gear" },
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
  gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 13a7.4 7.4 0 000-2l2-1.5-2-3.5-2.4 1a7.4 7.4 0 00-1.7-1l-.3-2.5h-4l-.3 2.5a7.4 7.4 0 00-1.7 1l-2.4-1-2 3.5L4.6 11a7.4 7.4 0 000 2l-2 1.5 2 3.5 2.4-1a7.4 7.4 0 001.7 1l.3 2.5h4l.3-2.5a7.4 7.4 0 001.7-1l2.4 1 2-3.5-2-1.5z",
};

function Icon({ name, className = "" }: { name: string; className?: string }) {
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

const statusColors: Record<string, string> = {
  confirmed: "bg-green-100 text-green-700",
  pending: "bg-yellow-100 text-yellow-700",
  cancelled: "bg-red-100 text-red-700",
  payment_processing: "bg-blue-100 text-blue-700",
  inbox: "bg-gray-100 text-gray-600",
  rearrange: "bg-orange-100 text-orange-700",
};

export default function DashboardClient({
  firstName,
  roles,
  hasStaffAccess,
  upcomingEvents,
}: DashboardClientProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const primaryRole = (roles.includes("admin")
    ? "admin"
    : roles.includes("supervisor")
    ? "supervisor"
    : roles.includes("staff")
    ? "staff"
    : "customer") as Role;

  const nav = navItems[primaryRole];

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const stats = hasStaffAccess
    ? [
        { label: "Events Today", value: "—", accent: "burgundy" },
        { label: "Active Players", value: "—", accent: "navy" },
        { label: "Revenue (Month)", value: "IDR —", accent: "green" },
        { label: "Pending Payments", value: "—", accent: "yellow" },
      ]
    : [
        { label: "Upcoming Sessions", value: String(upcomingEvents.length), accent: "burgundy" },
        { label: "Wallet Balance", value: "IDR —", accent: "navy" },
        { label: "Academy Tier", value: "—", accent: "green" },
        { label: "Sessions This Month", value: "—", accent: "yellow" },
      ];

  const accentMap: Record<string, string> = {
    burgundy: "text-brand-burgundy",
    navy: "text-brand-navy",
    green: "text-brand-green",
    yellow: "text-brand-yellow",
  };

  return (
    <div className="min-h-screen bg-brand-off-white flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-brand-navy flex flex-col
          transform transition-transform duration-300 lg:translate-x-0
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Logo */}
        <div className="px-6 py-6 border-b border-white/10">
          <Link href="/">
            <Image
              src="/images/tacit-padel-logo.png"
              alt="Tacit Padel"
              width={256}
              height={64}
              className="h-16 w-auto object-contain"
              priority
            />
          </Link>
          <p className="font-body text-white/40 text-xs mt-2">Operating System</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {nav.map((item) => (
            <button
              key={item.label}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg
                font-body text-sm transition-all
                ${item.active
                  ? "bg-white/10 text-brand-yellow"
                  : "text-white/60 hover:text-white hover:bg-white/5"
                }`}
            >
              <Icon name={item.icon} className="w-5 h-5 shrink-0" />
              {item.label}
            </button>
          ))}
        </nav>

        {/* User + Sign out */}
        <div className="px-3 py-4 border-t border-white/10">
          <div className="px-4 py-2">
            <p className="font-body text-white/80 text-sm truncate">{firstName}</p>
            <p className="font-body text-white/40 text-xs capitalize">{primaryRole}</p>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg
              font-body text-sm text-white/60 hover:text-white hover:bg-white/5
              transition-all"
          >
            <Icon name="person" className="w-5 h-5 shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="flex items-center gap-4 px-6 py-4 bg-white border-b border-brand-grey/10">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-brand-navy"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M3 12h18M3 18h18" />
            </svg>
          </button>
          <h2 className="font-heading text-xl text-brand-navy">Dashboard</h2>
          <div className="ml-auto flex items-center gap-3">
            <span className="px-3 py-1 rounded-full bg-brand-burgundy/10 text-brand-burgundy font-body text-xs capitalize">
              {primaryRole}
            </span>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto">
          {/* Greeting */}
          <div className="mb-8">
            <h3 className="font-heading text-2xl text-brand-navy">
              Welcome back, {firstName}
            </h3>
            <p className="font-body text-brand-grey mt-1">
              {hasStaffAccess
                ? "Here's what's happening across Tacit Padel today."
                : "Manage your bookings, wallet, and academy progress."}
            </p>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 + i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                className="bg-white rounded-2xl p-5 border border-brand-grey/10
                  hover:shadow-md transition-shadow"
              >
                <p className="font-body text-brand-grey text-sm">{stat.label}</p>
                <p className={`font-heading text-2xl mt-2 ${accentMap[stat.accent]}`}>
                  {stat.value}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Quick actions */}
          <div className="mb-8">
            <h4 className="font-heading text-lg text-brand-navy mb-4">Quick Actions</h4>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {hasStaffAccess
                ? [
                    { label: "New Event", color: "bg-brand-burgundy" },
                    { label: "Add Person", color: "bg-brand-navy" },
                    { label: "Record Sale", color: "bg-brand-green" },
                    { label: "View Schedule", color: "bg-brand-grey" },
                  ].map((action) => (
                    <button
                      key={action.label}
                      className={`${action.color} text-brand-off-white rounded-xl py-4
                        font-heading text-sm tracking-wide uppercase
                        hover:opacity-90 active:scale-[0.98] transition-all`}
                    >
                      {action.label}
                    </button>
                  ))
                : [
                    { label: "Book a Session", color: "bg-brand-burgundy" },
                    { label: "Top Up Wallet", color: "bg-brand-navy" },
                    { label: "View Academy", color: "bg-brand-green" },
                    { label: "My Profile", color: "bg-brand-grey" },
                  ].map((action) => (
                    <button
                      key={action.label}
                      className={`${action.color} text-brand-off-white rounded-xl py-4
                        font-heading text-sm tracking-wide uppercase
                        hover:opacity-90 active:scale-[0.98] transition-all`}
                    >
                      {action.label}
                    </button>
                  ))}
            </div>
          </div>

          {/* Upcoming events */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-heading text-lg text-brand-navy">
                {hasStaffAccess ? "Recent Events" : "Your Upcoming Sessions"}
              </h4>
              <button className="font-body text-sm text-brand-burgundy hover:underline">
                View all
              </button>
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
                {upcomingEvents.map((event, idx) => (
                  <div
                    key={event.id}
                    className={`flex items-center gap-4 px-5 py-4 ${
                      idx !== upcomingEvents.length - 1 ? "border-b border-brand-grey/5" : ""
                    }`}
                  >
                    <div className="w-12 h-12 rounded-xl bg-brand-burgundy/10 flex items-center justify-center shrink-0">
                      <Icon name="calendar" className="w-5 h-5 text-brand-burgundy" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-body text-brand-navy text-sm truncate">
                        {event.title}
                      </p>
                      <p className="font-body text-brand-grey text-xs mt-0.5">
                        {event.scheduled_start
                          ? new Date(event.scheduled_start).toLocaleDateString("en-US", {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })
                          : "Date TBC"}
                        {event.facility ? ` · ${event.facility}` : ""}
                      </p>
                    </div>
                    {event.status && (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-body capitalize ${
                          statusColors[event.status] || statusColors.inbox
                        }`}
                      >
                        {event.status.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-brand-grey/10 p-12 text-center">
                <div className="w-16 h-16 rounded-full bg-brand-off-white flex items-center justify-center mx-auto mb-4">
                  <Icon name="calendar" className="w-8 h-8 text-brand-grey/40" />
                </div>
                <p className="font-body text-brand-grey">
                  {hasStaffAccess
                    ? "No recent events. Create one to get started."
                    : "No upcoming sessions. Book a session to get started."}
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
