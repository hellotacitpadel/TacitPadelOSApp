"use client";

import Link from "next/link";
import { motion } from "framer-motion";

export interface DirectoryConversation {
  id: string;
  person_name: string;
  person_phone: string | null;
  subject: string | null;
  status: string;
  assignee_name: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  unread_count: number;
}

const statusDot: Record<string, string> = {
  open: "bg-brand-green",
  pending: "bg-brand-yellow",
  resolved: "bg-brand-grey/50",
};

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", minute: "2-digit",
});
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short",
});

function when(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? timeFmt.format(d) : dateFmt.format(d);
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.015 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function CrmDirectory({
  conversations,
  activeId,
  hrefFor,
  bare,
}: {
  conversations: DirectoryConversation[];
  activeId?: string;
  hrefFor?: (id: string) => string;
  bare?: boolean;
}) {
  return (
    <motion.div variants={list} initial="hidden" animate="show"
      className={bare
        ? ""
        : "bg-white rounded-2xl border border-brand-grey/10 overflow-hidden"}>
      {conversations.map((c, i) => {
        const unread = c.unread_count > 0;
        return (
          <motion.div key={c.id} variants={row}>
            <Link
              href={hrefFor ? hrefFor(c.id) : `/admin-panel/crm/${c.id}`}
              className={`flex items-stretch gap-3 pl-4 pr-2.5
                transition-colors cursor-pointer block
                ${c.id === activeId
                  ? "bg-brand-burgundy/[0.06]"
                  : "active:bg-brand-grey/[0.08] hover:bg-brand-off-white/60"
                }`}
            >
              {/* avatar */}
              <span className="relative w-11 h-11 my-3 rounded-full shrink-0
                flex items-center justify-center
                bg-brand-green/10 text-brand-green font-body text-[13px] font-semibold">
                {initials(c.person_name)}
                {unread && (
                  <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full
                    bg-brand-burgundy border-2 border-white lg:hidden" />
                )}
              </span>

              {/* text column — the inset separator lives here (iOS-style) */}
              <div
                className={`flex-1 min-w-0 flex items-center gap-1.5 py-3 ${
                  i < conversations.length - 1 ? "border-b border-brand-grey/10" : ""
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-body text-[16px] text-brand-navy truncate">
                      {c.person_name}
                    </p>
                    <span
                      className={`font-body text-[12px] shrink-0 tabular-nums ${
                        unread ? "text-brand-green font-semibold" : "text-brand-grey/70"
                      }`}
                    >
                      {when(c.last_message_at)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p
                      className={`font-body text-[14px] truncate flex items-center gap-1.5 min-w-0 ${
                        unread ? "text-brand-navy font-medium" : "text-brand-grey"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusDot[c.status] ?? "bg-brand-grey/50"}`}
                      />
                      <span className="truncate">
                        {c.last_message_preview ?? c.subject ?? c.person_phone ?? "No messages yet"}
                      </span>
                    </p>
                    {unread ? (
                      <span className="shrink-0 min-w-[20px] h-5 px-1.5 rounded-full
                        bg-brand-burgundy text-brand-off-white
                        font-body text-[11px] font-semibold flex items-center justify-center tabular-nums">
                        {c.unread_count}
                      </span>
                    ) : c.assignee_name ? (
                      <span className="shrink-0 font-body text-[10px] text-brand-grey/70 truncate max-w-[80px]">
                        → {c.assignee_name.split(" ")[0]}
                      </span>
                    ) : null}
                  </div>
                </div>
                {/* disclosure chevron */}
                <svg width="7" height="12" viewBox="0 0 7 12" fill="none"
                  stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
                  className="shrink-0 text-brand-grey/30">
                  <path d="M1 1l5 5-5 5" />
                </svg>
              </div>
            </Link>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
