"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  addAllowedEmail,
  removeAllowedEmail,
} from "@/app/admin-panel/(modules)/users/actions";

export interface AllowedEmail {
  email: string;
  role: string;
  note: string | null;
  created_at: string;
}

const ROLES = ["staff", "supervisor", "admin"] as const;

const rolePill: Record<string, string> = {
  admin: "bg-brand-burgundy/10 text-brand-burgundy",
  supervisor: "bg-brand-navy/10 text-brand-navy",
  staff: "bg-brand-green/10 text-brand-green",
};

export default function WhitelistManager({
  entries,
}: {
  entries: AllowedEmail[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("staff");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add() {
    const e = email.trim();
    if (!e || pending) return;
    setError(null);
    start(async () => {
      const res = await addAllowedEmail(e, role);
      if (res?.error) setError(res.error);
      else setEmail("");
      router.refresh();
    });
  }

  function remove(e: string) {
    start(async () => {
      await removeAllowedEmail(e);
      router.refresh();
    });
  }

  return (
    <div>
      <p className="px-2 py-1.5 font-body text-xs font-semibold text-brand-grey uppercase tracking-wide">
        Signup whitelist · {entries.length}
      </p>
      <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
        {/* add row */}
        <div className="px-4 sm:px-5 py-3 border-b border-brand-grey/10
          flex flex-wrap items-center gap-2">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") add(); }}
            placeholder="name@tacitpadel.com"
            autoComplete="off"
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-brand-grey/[0.08] border border-transparent
              font-body text-sm text-brand-navy placeholder:text-brand-grey/50
              focus:outline-none focus:bg-white focus:ring-2 focus:ring-brand-burgundy/30 transition-all"
          />
          <div className="flex items-center gap-2 ml-auto">
            {/* segmented role picker */}
            <div className="flex p-1 bg-brand-grey/[0.08] rounded-xl">
              {ROLES.map((r) => {
                const active = role === r;
                return (
                  <button
                    key={r}
                    onClick={() => setRole(r)}
                    className={`relative px-3 py-1.5 min-h-[32px] rounded-[10px]
                      font-body text-[12px] capitalize transition-colors active:scale-95
                      ${active ? "text-brand-off-white font-medium" : "text-brand-grey hover:text-brand-navy"}`}
                  >
                    {active && (
                      <motion.span
                        layoutId="wl-role-pill"
                        transition={{ type: "spring", damping: 30, stiffness: 400 }}
                        className="absolute inset-0 bg-brand-burgundy rounded-[10px] shadow-sm"
                      />
                    )}
                    <span className="relative z-10">{r}</span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={add}
              disabled={!email.trim() || pending}
              className="px-4 py-2 min-h-[38px] rounded-xl bg-brand-burgundy text-brand-off-white
                font-body text-sm font-medium shrink-0
                hover:bg-brand-burgundy/90 active:scale-95 transition-all
                disabled:opacity-40 disabled:pointer-events-none"
            >
              Allow
            </button>
          </div>
        </div>
        {error && (
          <p className="px-4 sm:px-5 py-2 font-body text-xs text-red-500 border-b border-brand-grey/10">
            {error}
          </p>
        )}

        {/* entries */}
        <div className="divide-y divide-brand-grey/10">
          {entries.length === 0 && (
            <p className="px-4 sm:px-5 py-6 font-body text-sm text-brand-grey text-center">
              No whitelisted emails — everyone who signs up lands on the denied screen.
            </p>
          )}
          {entries.map((e) => (
            <motion.div
              key={e.email}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="px-4 sm:px-5 py-3 flex items-center gap-3"
            >
              <div className="flex-1 min-w-0">
                <p className="font-body text-sm text-brand-navy truncate">{e.email}</p>
                {e.note && (
                  <p className="font-body text-xs text-brand-grey truncate">{e.note}</p>
                )}
              </div>
              <span
                className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                  rolePill[e.role] ?? "bg-brand-grey/10 text-brand-grey"
                }`}
              >
                {e.role}
              </span>
              <button
                onClick={() => remove(e.email)}
                disabled={pending}
                aria-label={`Remove ${e.email}`}
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0
                  text-brand-grey hover:text-red-500 hover:bg-red-50
                  active:scale-95 transition-all disabled:opacity-40"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </motion.div>
          ))}
        </div>
      </div>
      <p className="px-2 pt-1.5 font-body text-[11px] text-brand-grey/70">
        Whitelisted emails get their role automatically on signup — everyone else stays a customer with no access.
      </p>
    </div>
  );
}
