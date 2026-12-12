"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import Highlight from "@/components/ui/highlight";

export interface DirectoryPerson {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  coach_level: string | null;
  auth_user_id: string | null;
}

const statusColors: Record<string, string> = {
  active: "bg-brand-green/10 text-brand-green",
  inbox: "bg-brand-yellow/20 text-brand-burgundy",
  prospect: "bg-brand-navy/10 text-brand-navy",
  dormant: "bg-brand-grey/10 text-brand-grey",
  alumni: "bg-brand-navy/10 text-brand-navy",
  revisit: "bg-brand-yellow/20 text-brand-burgundy",
  blocked: "bg-red-500/10 text-red-600",
  archived: "bg-brand-grey/10 text-brand-grey/60",
};

// Strip Notion artifacts: straight+curly quotes, "???" placeholders
const clean = (s: string | null) => {
  const v = s?.replace(/^[“”"']+|[“”"']+$/g, "").trim();
  return !v || v === "???" ? null : v;
};

const displayName = (p: DirectoryPerson) =>
  [clean(p.first_name), clean(p.last_name)].filter(Boolean).join(" ") || "Unknown";

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function PeopleDirectory({
  people,
  grouped = true,
  q = "",
}: {
  people: DirectoryPerson[];
  grouped?: boolean;
  q?: string;
}) {
  // iOS Contacts-style alphabetical sections (flat when sorting non-alpha)
  const sections = useMemo(() => {
    if (!grouped) return [["", people] as [string, DirectoryPerson[]]];
    const map = new Map<string, DirectoryPerson[]>();
    for (const p of people) {
      const letter = (
        clean(p.first_name)?.[0] ??
        clean(p.last_name)?.[0] ??
        "#"
      ).toUpperCase();
      const key = /[A-Z]/.test(letter) ? letter : "#";
      const arr = map.get(key) ?? [];
      arr.push(p);
      map.set(key, arr);
    }
    return [...map.entries()].sort(([a], [b]) =>
      a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)
    );
  }, [people, grouped]);

  return (
    <>
    {q && (
      <p className="px-1 pb-3 font-body text-[13px] text-brand-grey">
        {people.length} result{people.length === 1 ? "" : "s"} for &ldquo;{q}&rdquo;
      </p>
    )}
    <motion.div
      variants={list}
      initial="hidden"
      animate="show"
    >
      {sections.map(([letter, members]) => (
        <div key={letter || "flat"}>
          {/* Sticky section header — iOS table view style */}
          {letter && (
            <div
              className="sticky top-0 z-10 px-2 py-1.5
                bg-brand-off-white/90 backdrop-blur
                font-body text-xs font-semibold text-brand-grey uppercase tracking-wide"
            >
              {letter}
            </div>
          )}
          <div className="bg-white rounded-2xl border border-brand-grey/10
            overflow-hidden divide-y divide-brand-grey/10">
            {members.map((person) => {
              const first = clean(person.first_name);
              const last = clean(person.last_name);
              return (
                <motion.div
                  key={person.id}
                  variants={row}
                >
                <Link
                  href={`/admin-panel/people/${person.id}`}
                  className="pl-4 sm:pl-6 pr-3 py-3 flex items-center gap-3
                    active:bg-brand-off-white transition-colors cursor-pointer block"
                >
                  <div className="w-10 h-10 rounded-full bg-brand-burgundy/10 flex items-center justify-center shrink-0">
                    <span className="font-heading text-sm text-brand-burgundy">
                      {(first?.[0] ?? "?").toUpperCase()}
                      {(last?.[0] ?? "").toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-brand-navy font-medium truncate">
                      <Highlight text={displayName(person)} query={q} />
                      {person.coach_level && (
                        <span className="ml-2 font-body text-[10px] uppercase tracking-wide text-brand-green">
                          {person.coach_level.replace(/_/g, " ")}
                        </span>
                      )}
                    </p>
                    <p className="font-body text-brand-grey text-sm truncate">
                      {[person.email, person.phone].filter(Boolean).join(" · ") ||
                        "No contact info"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                        statusColors[person.status] ?? statusColors.archived
                      }`}
                    >
                      {person.status}
                    </span>
                    <svg
                      className="text-brand-grey/40"
                      width="16" height="16" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </div>
                </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      ))}
    </motion.div>
    </>
  );
}
