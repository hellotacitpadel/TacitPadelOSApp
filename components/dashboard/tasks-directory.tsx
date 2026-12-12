"use client";

import { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import Highlight from "@/components/ui/highlight";
import { useModuleSearch } from "@/components/dashboard/module-search";

export interface DirectoryTask {
  id: string;
  title: string;
  status: string;
  task_type: string | null;
  priority: string | null;
  deadline: string | null;
  assignees: string[];
}

const statusDot: Record<string, string> = {
  inbox: "bg-brand-grey/50",
  not_started: "bg-brand-grey/50",
  parked: "bg-brand-grey/40",
  awaiting: "bg-brand-yellow",
  paused: "bg-brand-yellow",
  in_progress: "bg-brand-navy",
  review: "bg-brand-navy",
  done: "bg-brand-green",
  cancelled: "bg-red-400",
  failed: "bg-red-500",
};

const priorityColor: Record<string, string> = {
  high: "text-red-500",
  medium: "text-brand-yellow",
  low: "text-brand-grey",
};

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short",
});
const dayFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short" });

export function deadlineLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const dd = new Date(d); dd.setHours(0, 0, 0, 0);
  const diff = Math.round((dd.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === -1) return "Yesterday";
  if (diff === 1) return "Tomorrow";
  if (diff < 0) return `${-diff}d ago`;
  if (diff < 7) return dayFmt.format(d);
  return dateFmt.format(d);
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

const list = { hidden: {}, show: { transition: { staggerChildren: 0.008 } } };
const row = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] } },
};

export default function TasksDirectory({
  groups,
  q = "",
}: {
  groups: { label: string; tone: "red" | "navy" | "grey"; tasks: DirectoryTask[] }[];
  q?: string;
}) {
  const mod = useModuleSearch();
  const liveQ = (mod ? mod.q : q).trim().toLowerCase();

  // Client-side search — every word must match somewhere on the task
  const filteredGroups = useMemo(() => {
    if (!liveQ) return groups;
    const words = liveQ.split(/\s+/).filter(Boolean);
    return groups
      .map((g) => ({
        ...g,
        tasks: g.tasks.filter((t) =>
          words.every((w) =>
            [t.title, t.status, t.task_type, t.priority, ...t.assignees]
              .filter(Boolean).join(" ").replace(/_/g, " ").toLowerCase()
              .includes(w)
          )
        ),
      }))
      .filter((g) => g.tasks.length > 0);
  }, [groups, liveQ]);

  return (
    <div className="space-y-5">
      {filteredGroups.map((g) => (
        <div key={g.label}>
          <p
            className={`px-2 py-1.5 font-body text-xs font-semibold uppercase tracking-wide ${
              g.tone === "red" ? "text-red-500" : g.tone === "navy" ? "text-brand-navy" : "text-brand-grey"
            }`}
          >
            {g.label}
            <span className="ml-2 font-normal tabular-nums">{g.tasks.length}</span>
          </p>
          <motion.div
            variants={list}
            initial="hidden"
            animate="show"
            className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden divide-y divide-brand-grey/10"
          >
            {g.tasks.map((t) => {
              const overdue =
                t.deadline &&
                new Date(t.deadline) < new Date() &&
                !["done", "cancelled", "failed"].includes(t.status);
              return (
                <motion.div key={t.id} variants={row}>
                  <Link
                    href={`/admin-panel/tasks/${t.id}`}
                    className="flex items-center gap-3 px-4 sm:px-5 py-3 min-h-[56px]
                      active:bg-brand-off-white hover:bg-brand-off-white/60 transition-colors block"
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDot[t.status] ?? "bg-brand-grey/50"}`}
                      title={t.status.replace(/_/g, " ")}
                    />
                    <div className="flex-1 min-w-0">
                      <p
                        className={`font-body text-sm truncate ${
                          t.status === "done" || t.status === "cancelled"
                            ? "text-brand-grey line-through decoration-brand-grey/40"
                            : "text-brand-navy font-medium"
                        }`}
                      >
                        <Highlight text={t.title} query={liveQ} />
                      </p>
                      <p className="font-body text-[11px] text-brand-grey truncate mt-0.5 capitalize">
                        {[t.status.replace(/_/g, " "), t.task_type?.replace(/_/g, " ")]
                          .filter(Boolean)
                          .join(" · ")}
                        {t.assignees.length > 0 && (
                          <span className="normal-case"> · {t.assignees.join(", ")}</span>
                        )}
                      </p>
                    </div>
                    {t.priority && (
                      <svg
                        width="12" height="12" viewBox="0 0 24 24"
                        fill="currentColor"
                        className={`shrink-0 ${priorityColor[t.priority] ?? "text-brand-grey"}`}
                        aria-label={`${t.priority} priority`}
                      >
                        <path d="M4 2v20M4 3h13l-2.5 4L17 11H4" />
                      </svg>
                    )}
                    {t.deadline && (
                      <span
                        className={`font-body text-[11px] shrink-0 tabular-nums ${
                          overdue ? "text-red-500 font-semibold" : "text-brand-grey"
                        }`}
                      >
                        {deadlineLabel(t.deadline)}
                      </span>
                    )}
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      ))}
    </div>
  );
}
