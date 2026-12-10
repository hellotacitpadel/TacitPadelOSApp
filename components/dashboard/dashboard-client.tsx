"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Icon } from "./dashboard-shell";

interface EventItem {
  id: string;
  title: string;
  scheduled_start: string;
  status: string;
  event_type?: string;
  facility?: string;
}

interface DashboardOverviewProps {
  firstName: string;
  upcomingEvents: EventItem[];
}

function statusColor(status: string) {
  switch (status) {
    case "scheduled":
      return "bg-brand-navy/10 text-brand-navy";
    case "in_progress":
      return "bg-brand-green/10 text-brand-green";
    case "completed":
      return "bg-brand-grey/20 text-brand-grey";
    case "cancelled":
      return "bg-red-500/10 text-red-500";
    default:
      return "bg-brand-grey/20 text-brand-grey";
  }
}

const statCards = [
  { label: "Today's Revenue", value: "Rp 2.4M", change: "+12%" },
  { label: "Active Players", value: "156", change: "+8%" },
  { label: "Events Today", value: "4", change: "" },
  { label: "Occupancy Rate", value: "78%", change: "+5%" },
];

const quickActions = [
  { label: "New Event", href: "/admin-panel/events", color: "bg-brand-burgundy" },
  { label: "Add Person", href: "/admin-panel/people", color: "bg-brand-navy" },
  { label: "Record Sale", href: "/admin-panel/sales", color: "bg-brand-green" },
  { label: "View Schedule", href: "/admin-panel/schedule", color: "bg-brand-grey" },
];

export default function DashboardClient({
  firstName,
  upcomingEvents,
}: DashboardOverviewProps) {
  return (
    <>
      {/* Greeting */}
      <div className="mb-8">
        <h3 className="font-heading text-2xl text-brand-navy">
          Welcome back, {firstName}
        </h3>
        <p className="font-body text-brand-grey mt-1">
          Here&apos;s an overview of operations today.
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="bg-white rounded-2xl p-5 border border-brand-grey/10"
          >
            <p className="font-body text-brand-grey text-xs mb-1">{stat.label}</p>
            <p className="font-heading text-2xl text-brand-navy">{stat.value}</p>
            {stat.change && (
              <p className="font-body text-brand-green text-xs mt-1">
                {stat.change} vs last week
              </p>
            )}
          </motion.div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="mb-8">
        <h4 className="font-heading text-lg text-brand-navy mb-4">
          Quick Actions
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {quickActions.map((action) => (
            <Link
              key={action.label}
              href={action.href}
              className={`${action.color} text-white rounded-xl px-4 py-3
                font-body text-sm text-center hover:opacity-90 transition-opacity
                flex items-center justify-center gap-2`}
            >
              {action.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Upcoming events */}
      <div>
        <h4 className="font-heading text-lg text-brand-navy mb-4">
          Recent Events
        </h4>
        <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
          {upcomingEvents.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-brand-off-white flex items-center justify-center mx-auto mb-4">
                <Icon name="calendar" className="w-8 h-8 text-brand-grey/40" />
              </div>
              <p className="font-body text-brand-grey">
                No events scheduled yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-brand-grey/10">
              {upcomingEvents.map((event) => (
                <div key={event.id} className="px-6 py-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-brand-burgundy/10 flex items-center justify-center shrink-0">
                    <Icon name="calendar" className="w-5 h-5 text-brand-burgundy" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-brand-navy font-medium truncate">
                      {event.title}
                    </p>
                    <p className="font-body text-brand-grey text-sm">
                      {event.facility && `${event.facility} · `}
                      {new Date(event.scheduled_start).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <span
                    className={`font-body text-xs px-2.5 py-1 rounded-full ${statusColor(
                      event.status
                    )}`}
                  >
                    {event.status.replace("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
