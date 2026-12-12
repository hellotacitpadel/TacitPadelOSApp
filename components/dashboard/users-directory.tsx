"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { setUserRoles, resetUserMfa } from "@/app/admin-panel/(modules)/users/actions";

export interface AccountUser {
  id: string;
  email: string;
  last_sign_in_at: string | null;
  created_at: string;
  roles: string[];
  mfa_enabled?: boolean;
  person_id: string | null;
  person_name: string | null;
}

const ROLES: { value: string; desc: string }[] = [
  { value: "admin", desc: "Full access — users, organisations, areas, settings" },
  { value: "supervisor", desc: "Finance + team — ledger, invoices, employees, pricing" },
  { value: "staff", desc: "Operations — events, people, sales" },
  { value: "customer", desc: "App user — no admin panel access" },
];

const rolePills: Record<string, string> = {
  admin: "bg-brand-burgundy text-brand-off-white",
  supervisor: "bg-brand-navy text-brand-off-white",
  staff: "bg-brand-green/15 text-brand-green border border-brand-green/30",
  customer: "bg-brand-grey/10 text-brand-grey border border-brand-grey/20",
};

const ROLE_ORDER: Record<string, number> = { admin: 3, supervisor: 2, staff: 1, customer: 0 };
const primaryRole = (roles: string[]) =>
  [...roles].sort((a, b) => (ROLE_ORDER[b] ?? 0) - (ROLE_ORDER[a] ?? 0))[0] ?? "customer";

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric",
});
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric",
  hour: "numeric", minute: "2-digit",
});

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.02 } },
};
const row = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } },
};

export default function UsersDirectory({ users, selfId }: { users: AccountUser[]; selfId: string }) {
  const [open, setOpen] = useState<AccountUser | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <>
      <motion.div
        variants={list}
        initial="hidden"
        animate="show"
        className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden divide-y divide-brand-grey/10"
      >
        {users.map((u) => {
          const name = u.person_name ?? u.email.split("@")[0];
          const primary = primaryRole(u.roles);
          return (
            <motion.div key={u.id} variants={row}>
              <button
                onClick={() => setOpen(u)}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center gap-3 text-left
                  active:bg-brand-off-white transition-colors"
              >
                <span className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center
                  font-body text-[13px] font-semibold bg-brand-burgundy/10 text-brand-burgundy">
                  {initials(name)}
                </span>

                <div className="flex-1 min-w-0">
                  <p className="font-body text-brand-navy font-medium truncate flex items-center gap-1.5">
                    {name}
                    {u.id === selfId && (
                      <span className="font-body text-[10px] px-1.5 py-0.5 rounded bg-brand-yellow/30 text-brand-navy font-semibold">
                        YOU
                      </span>
                    )}
                  </p>
                  <p className="font-body text-brand-grey text-[13px] truncate">
                    {u.email}
                    {u.last_sign_in_at && ` · active ${dateFmt.format(new Date(u.last_sign_in_at))}`}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {u.mfa_enabled && (
                    <span
                      title="Two-factor authentication enabled"
                      className="font-body text-[10px] px-2 py-1 rounded-full
                        bg-brand-green/10 text-brand-green font-semibold tracking-wide"
                    >
                      2FA
                    </span>
                  )}
                  <span className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${rolePills[primary] ?? rolePills.customer}`}>
                    {primary}
                  </span>
                  <svg className="text-brand-grey/40" width="16" height="16" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </div>
              </button>
            </motion.div>
          );
        })}
      </motion.div>

      {mounted && createPortal(
        <AnimatePresence>
          {open && (
            <UserSheet key={open.id} user={open} self={open.id === selfId} onClose={() => setOpen(null)} />
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

function UserSheet({ user, self, onClose }: { user: AccountUser; self: boolean; onClose: () => void }) {
  const [selected, setSelected] = useState<string[]>(user.roles);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [mfaCleared, setMfaCleared] = useState(false);
  const [pending, startTransition] = useTransition();
  const [isDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches
  );

  const dirty = JSON.stringify([...selected].sort()) !== JSON.stringify([...user.roles].sort());
  const name = user.person_name ?? user.email.split("@")[0];

  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function toggle(role: string) {
    setSelected((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await setUserRoles(user.id, selected);
      if (res?.error) setError(res.error);
      else onClose();
    });
  }

  function resetMfa() {
    if (!confirmReset) { setConfirmReset(true); return; }
    setError(null);
    startTransition(async () => {
      const res = await resetUserMfa(user.id);
      if (res?.error) setError(res.error);
      else setMfaCleared(true);
    });
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-40 bg-brand-navy/30 backdrop-blur-[2px]"
      />
      {/* Mobile: bottom sheet. Desktop (sm+): centered modal via grid wrapper */}
      <div className="fixed inset-0 z-50 pointer-events-none sm:grid sm:place-items-center sm:p-6">
        <motion.div
          initial={isDesktop ? { opacity: 0, scale: 0.92, y: 10 } : { y: "100%" }}
          animate={isDesktop ? { opacity: 1, scale: 1, y: 0 } : { y: 0 }}
          exit={isDesktop ? { opacity: 0, scale: 0.95, y: 10 } : { y: "100%" }}
          transition={isDesktop
            ? { duration: 0.18, ease: [0.32, 0.72, 0, 1] }
            : { type: "spring", damping: 30, stiffness: 400 }}
          className="pointer-events-auto fixed sm:static bottom-0 inset-x-0
            sm:w-[420px] sm:max-w-full bg-white rounded-t-3xl sm:rounded-3xl
            border-t sm:border border-brand-grey/15 p-4 pb-8 shadow-2xl max-h-[85vh] overflow-y-auto"
        >
        <div className="w-10 h-1 bg-brand-grey/20 rounded-full mx-auto mb-4 sm:hidden" />

        {/* Header */}
        <div className="flex items-center gap-3 px-2 pb-4 border-b border-brand-grey/10">
          <span className="w-11 h-11 rounded-full shrink-0 flex items-center justify-center
            font-body text-[15px] font-semibold bg-brand-burgundy/10 text-brand-burgundy">
            {initials(name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-body text-brand-navy font-semibold truncate flex items-center gap-1.5">
              {name}
              {self && (
                <span className="font-body text-[10px] px-1.5 py-0.5 rounded bg-brand-yellow/30 text-brand-navy font-semibold">YOU</span>
              )}
            </p>
            <p className="font-body text-brand-grey text-[13px] truncate">{user.email}</p>
          </div>
        </div>

        {/* Roles checklist */}
        <p className="font-body text-xs font-semibold text-brand-grey uppercase tracking-wide px-2 mt-4 mb-2">
          Roles
        </p>
        <div className="bg-brand-grey/[0.05] rounded-2xl divide-y divide-brand-grey/10 overflow-hidden">
          {ROLES.map((r) => {
            const on = selected.includes(r.value);
            return (
              <button
                key={r.value}
                onClick={() => toggle(r.value)}
                className="w-full px-4 py-3 flex items-center gap-3 text-left active:bg-brand-grey/10 transition-colors"
              >
                <span className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center border-2 transition-all
                  ${on ? "bg-brand-burgundy border-brand-burgundy" : "border-brand-grey/30 bg-white"}`}>
                  {on && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                      stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="font-body text-[15px] text-brand-navy capitalize block">{r.value}</span>
                  <span className="font-body text-xs text-brand-grey block truncate">{r.desc}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Meta */}
        <div className="px-2 mt-4 space-y-1">
          {user.last_sign_in_at && (
            <p className="font-body text-xs text-brand-grey">
              Last sign-in · {dateTimeFmt.format(new Date(user.last_sign_in_at))}
            </p>
          )}
          <p className="font-body text-xs text-brand-grey">
            Member since · {dateTimeFmt.format(new Date(user.created_at))}
          </p>
          <div className="flex items-center justify-between">
            <p className="font-body text-xs text-brand-grey">
              Two-factor · {user.mfa_enabled && !mfaCleared ? "Enabled" : "Not set up"}
            </p>
            {user.mfa_enabled && !mfaCleared && (
              <button
                onClick={resetMfa}
                disabled={pending}
                className={`font-body text-xs transition-colors
                  ${confirmReset ? "text-brand-burgundy font-semibold" : "text-brand-grey hover:text-brand-burgundy"}
                  disabled:opacity-50`}
              >
                {pending ? "Resetting…" : confirmReset ? "Tap again to confirm" : "Reset"}
              </button>
            )}
          </div>
        </div>

        {user.person_id && (
          <Link
            href={`/admin-panel/people/${user.person_id}`}
            onClick={onClose}
            className="mt-4 mx-2 px-4 py-3 rounded-2xl bg-brand-grey/[0.05] flex items-center gap-3
              active:bg-brand-grey/10 transition-colors"
          >
            <span className="flex-1 font-body text-[15px] text-brand-navy">View person record</span>
            <svg className="text-brand-grey/40" width="16" height="16" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </Link>
        )}

        {error && <p className="font-body text-xs text-brand-burgundy px-2 mt-3">{error}</p>}

        <button
          onClick={save}
          disabled={pending || !dirty || !selected.length}
          className="w-full mt-5 min-h-[48px] rounded-2xl bg-brand-burgundy
            font-body text-[15px] font-semibold text-brand-off-white
            disabled:opacity-40 active:scale-[0.98] transition-all"
        >
          {pending ? "Saving…" : "Save roles"}
        </button>
        </motion.div>
      </div>
    </>
  );
}
