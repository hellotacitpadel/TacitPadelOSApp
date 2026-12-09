"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";

export interface DirectoryOrganisation {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  status: string;
  tacit_club: boolean;
  neighbourhoods: string[] | null;
  parent_organisation_id: string | null;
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

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.015 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function OrganisationDirectory({
  organisations,
  grouped = true,
}: {
  organisations: DirectoryOrganisation[];
  grouped?: boolean;
}) {
  // iOS Contacts-style alphabetical sections (flat when sorting non-alpha)
  const sections = useMemo(() => {
    if (!grouped) return [["", organisations] as [string, DirectoryOrganisation[]]];
    const map = new Map<string, DirectoryOrganisation[]>();
    for (const o of organisations) {
      const letter = (o.name[0] ?? "#").toUpperCase();
      const key = /[A-Z0-9]/.test(letter) ? letter : "#";
      const arr = map.get(key) ?? [];
      arr.push(o);
      map.set(key, arr);
    }
    return [...map.entries()].sort(([a], [b]) =>
      a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)
    );
  }, [organisations, grouped]);

  return (
    <motion.div variants={list} initial="hidden" animate="show">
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
            {members.map((org) => (
              <motion.div
                key={org.id}
                variants={row}
              >
              <Link
                href={`/admin-panel/organisations/${org.id}`}
                className="pl-4 sm:pl-6 pr-3 py-3 flex items-center gap-3
                  active:bg-brand-off-white transition-colors cursor-pointer block"
              >
                <div className="w-10 h-10 rounded-full bg-brand-navy/10 flex items-center justify-center shrink-0">
                  <span className="font-heading text-sm text-brand-navy">
                    {initials(org.name)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-brand-navy font-medium truncate">
                    {org.name}
                    {org.tacit_club && (
                      <span className="ml-2 font-body text-[10px] uppercase tracking-wide
                        px-1.5 py-0.5 rounded bg-brand-yellow/20 text-brand-burgundy">
                        Tacit Club
                      </span>
                    )}
                  </p>
                  <p className="font-body text-brand-grey text-sm truncate">
                    {[
                      org.address,
                      org.email,
                      org.phone,
                      org.website?.replace(/^https?:\/\//, ""),
                    ]
                      .filter(Boolean)
                      .slice(0, 2)
                      .join(" · ") ||
                      (org.neighbourhoods?.length
                        ? org.neighbourhoods.join(", ")
                        : "No contact info")}
                    {org.parent_organisation_id && (
                      <span className="text-brand-grey/60"> · sub-org</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                      statusColors[org.status] ?? statusColors.archived
                    }`}
                  >
                    {org.status}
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
            ))}
          </div>
        </div>
      ))}
    </motion.div>
  );
}
