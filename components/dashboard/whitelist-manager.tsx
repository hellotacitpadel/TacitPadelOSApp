"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  addAllowedEmail,
  regenerateInvite,
  removeAllowedEmail,
  revokeInvite,
} from "@/app/admin-panel/(modules)/users/actions";
import CopyButton from "@/components/ui/copy-button";

export interface AllowedEmail {
  email: string;
  role: string;
  note: string | null;
  created_at: string;
  expires_at: string | null;
  consumed_at: string | null;
  revoked_at: string | null;
  token_hash: string | null;
}

const ROLES = ["staff", "supervisor", "admin"] as const;

const rolePill: Record<string, string> = {
  admin: "bg-brand-burgundy/10 text-brand-burgundy",
  supervisor: "bg-brand-navy/10 text-brand-navy",
  staff: "bg-brand-green/10 text-brand-green",
};

type InviteStatus = "pending" | "accepted" | "expired" | "revoked" | "legacy";

function inviteStatus(e: AllowedEmail): InviteStatus {
  if (e.revoked_at) return "revoked";
  if (e.consumed_at) return "accepted";
  if (e.expires_at && new Date(e.expires_at).getTime() < Date.now()) return "expired";
  if (e.token_hash) return "pending";
  return "legacy";
}

const statusPill: Record<InviteStatus, string> = {
  pending: "bg-brand-navy/10 text-brand-navy",
  accepted: "bg-brand-green/10 text-brand-green",
  expired: "bg-brand-grey/10 text-brand-grey",
  revoked: "bg-red-500/10 text-red-500",
  legacy: "bg-amber-500/10 text-amber-600",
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
  const [freshLink, setFreshLink] = useState<{ email: string; url: string; emailed: boolean } | null>(null);
  const [pending, start] = useTransition();

  function showLink(link: string, forEmail: string, emailed: boolean) {
    setFreshLink({ email: forEmail, url: `${window.location.origin}${link}`, emailed });
  }

  function add() {
    const e = email.trim();
    if (!e || pending) return;
    setError(null);
    setFreshLink(null);
    start(async () => {
      const res = await addAllowedEmail(e, role);
      if (res?.error) setError(res.error);
      else {
        setEmail("");
        if (res?.link) showLink(res.link, e, res.emailed === true);
      }
      router.refresh();
    });
  }

  function regenerate(e: string) {
    setError(null);
    start(async () => {
      const res = await regenerateInvite(e);
      if (res?.error) setError(res.error);
      else if (res?.link) showLink(res.link, e, res.emailed === true);
      router.refresh();
    });
  }

  function revoke(e: string) {
    start(async () => {
      await revokeInvite(e);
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
        Invites · {entries.length}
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
              Invite
            </button>
          </div>
        </div>
        {error && (
          <p className="px-4 sm:px-5 py-2 font-body text-xs text-red-500 border-b border-brand-grey/10">
            {error}
          </p>
        )}

        {/* fresh invite link — shown once */}
        <AnimatePresence>
          {freshLink && (
            <motion.div
              key={freshLink.url}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-brand-grey/10 overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3 bg-brand-green/[0.06] flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-body text-xs text-brand-grey">
                    {freshLink.emailed
                      ? `Invite emailed to ${freshLink.email} — link shown once, expires in 7 days`
                      : `Invite link for ${freshLink.email} — shown once, expires in 7 days`}
                  </p>
                  <p className="font-body text-sm text-brand-navy truncate">{freshLink.url}</p>
                </div>
                <CopyButton text={freshLink.url} label="Copy" />
                <button
                  onClick={() => setFreshLink(null)}
                  aria-label="Dismiss"
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0
                    text-brand-grey hover:text-brand-navy active:scale-95 transition-all"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* entries */}
        <div className="divide-y divide-brand-grey/10">
          {entries.length === 0 && (
            <p className="px-4 sm:px-5 py-6 font-body text-sm text-brand-grey text-center">
              No invites yet — nobody can create an account until you send one.
            </p>
          )}
          {entries.map((e) => {
            const st = inviteStatus(e);
            return (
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
                  className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${statusPill[st]}`}
                >
                  {st}
                </span>
                <span
                  className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${
                    rolePill[e.role] ?? "bg-brand-grey/10 text-brand-grey"
                  }`}
                >
                  {e.role}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {(st === "pending" || st === "expired" || st === "revoked" || st === "legacy") && (
                    <button
                      onClick={() => regenerate(e.email)}
                      disabled={pending}
                      aria-label={`New invite link for ${e.email}`}
                      title="New invite link"
                      className="w-8 h-8 rounded-full flex items-center justify-center
                        text-brand-grey hover:text-brand-navy hover:bg-brand-grey/10
                        active:scale-95 transition-all disabled:opacity-40"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
                        strokeLinejoin="round">
                        <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
                        <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
                      </svg>
                    </button>
                  )}
                  {st === "pending" && (
                    <button
                      onClick={() => revoke(e.email)}
                      disabled={pending}
                      aria-label={`Revoke invite for ${e.email}`}
                      title="Revoke invite"
                      className="w-8 h-8 rounded-full flex items-center justify-center
                        text-brand-grey hover:text-amber-600 hover:bg-amber-50
                        active:scale-95 transition-all disabled:opacity-40"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                  <button
                    onClick={() => remove(e.email)}
                    disabled={pending}
                    aria-label={`Remove ${e.email}`}
                    title="Remove"
                    className="w-8 h-8 rounded-full flex items-center justify-center
                      text-brand-grey hover:text-red-500 hover:bg-red-50
                      active:scale-95 transition-all disabled:opacity-40"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
      <p className="px-2 pt-1.5 font-body text-[11px] text-brand-grey/70">
        Invite links work once and expire after 7 days. Legacy entries (no link generated) still admit by email — regenerate to convert them.
      </p>
    </div>
  );
}
