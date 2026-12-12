"use client";

import { Suspense, useEffect, useState } from "react";
import { motion } from "framer-motion";
import PasswordInput from "@/components/auth/password-input";
import AuthShell from "@/components/auth/auth-shell";
import AsyncButton, { type AsyncStatus } from "@/components/ui/async-button";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

function getEmailProviderUrl(email: string): string | null {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (domain.includes("gmail") || domain.includes("googlemail"))
    return "https://mail.google.com";
  if (
    domain.includes("outlook") ||
    domain.includes("hotmail") ||
    domain.includes("live") ||
    domain.includes("msn")
  )
    return "https://outlook.live.com";
  if (domain.includes("yahoo")) return "https://mail.yahoo.com";
  if (
    domain.includes("icloud") ||
    domain.includes("me.com") ||
    domain.includes("mac.com")
  )
    return "https://www.icloud.com/mail";
  if (domain.includes("proton")) return "https://mail.proton.me";
  return null; // Custom domain — resolved via /api/mail-provider
}

function MailIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="4" width="20" height="16" rx="3" />
      <path d="M2 7l10 6 10-6" />
    </svg>
  );
}

type Invite = { email: string; role: string };
type InviteState = "loading" | "ready" | "invalid" | "missing";

function SignupInner() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<AsyncStatus>("idle");
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [mailUrl, setMailUrl] = useState<string | null>(null);
  const router = useRouter();
  const params = useSearchParams();
  const supabase = createClient();
  const { success } = useToast();
  const [formError, setFormError] = useState("");

  const token = params.get("invite");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [inviteState, setInviteState] = useState<InviteState>(
    () => (token ? "loading" : "missing")
  );

  useEffect(() => {
    if (!token) return;
    let alive = true;
    supabase
      .rpc("invite_lookup", { p_token: token })
      .then(({ data, error }) => {
        if (!alive) return;
        const row = !error && Array.isArray(data) ? data[0] : null;
        setInvite(row ? { email: row.email, role: row.role } : null);
        setInviteState(row ? "ready" : "invalid");
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!invite) return;
    setFormError("");
    setStatus("loading");

    const { data, error } = await supabase.auth.signUp({
      email: invite.email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
          invite_token: token,
        },
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
      },
    });

    if (error) {
      setFormError(
        /already registered|already been registered|User already/i.test(error.message)
          ? "That email already has an account — sign in instead."
          : /rate limit/i.test(error.message)
            ? "Too many attempts — wait a minute and try again."
            : /invite/i.test(error.message)
              ? "This invite link is invalid, expired, or already used."
              : error.message
      );
      setStatus("error");
      setTimeout(() => setStatus("idle"), 600);
    } else if (data.user) {
      setStatus("success");
      if (data.session) {
        // Email confirmation disabled — go straight in
        setTimeout(() => {
          success("Account created");
          router.push("/admin-panel/dashboard");
          router.refresh();
        }, 450);
      } else {
        // Email confirmation required — show confirmation screen
        setConfirmEmail(invite.email);
        success("Account created — check your email");

        // Resolve the right mail provider for the button
        const known = getEmailProviderUrl(invite.email);
        if (known) {
          setMailUrl(known);
        } else {
          const domain = invite.email.split("@")[1];
          fetch(`/api/mail-provider?domain=${encodeURIComponent(domain)}`)
            .then((r) => r.json())
            .then((d) => setMailUrl(d.url ?? `https://mail.${domain}`))
            .catch(() => setMailUrl(`https://mail.${domain}`));
        }
      }
    }
  }

  const gateCopy = {
    loading: { title: "Create account", subtitle: "Checking your invite…" },
    missing: { title: "Invitation required", subtitle: "Signups are invite-only" },
    invalid: { title: "Invite unavailable", subtitle: "This link can't be used" },
  } as const;

  return (
    <AuthShell
      title={
        confirmEmail
          ? "Check your email"
          : inviteState === "ready"
            ? "Create account"
            : gateCopy[inviteState].title
      }
      subtitle={
        confirmEmail
          ? "One more step before you can sign in"
          : inviteState === "ready"
            ? `You've been invited as ${invite?.role}`
            : gateCopy[inviteState].subtitle
      }
    >
      {confirmEmail ? (
        /* Email confirmation screen */
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="text-center"
        >
          <div className="w-20 h-20 rounded-3xl bg-brand-burgundy/10 flex items-center justify-center mx-auto">
            <MailIcon className="text-brand-burgundy" />
          </div>

          <h3 className="font-heading text-xl text-brand-navy mt-6 tracking-wide">
            Confirm your email
          </h3>
          <p className="font-body text-brand-grey mt-3 leading-relaxed">
            We sent a confirmation link to
            <br />
            <span className="text-brand-navy font-medium">{confirmEmail}</span>
            <br />
            Click the link in the email to activate your account.
          </p>

          <a
            href={mailUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className={`block w-full py-3.5 mt-8 bg-brand-burgundy text-brand-off-white rounded-2xl
              font-body font-semibold text-[15px]
              hover:bg-brand-burgundy/90 active:scale-[0.98] transition-all
              ${!mailUrl ? "opacity-50 pointer-events-none" : ""}`}
          >
            Open Mail App
          </a>

          <p className="font-body text-brand-grey/60 text-xs mt-6">
            Didn&apos;t receive it? Check your spam folder.
          </p>

          <Link
            href="/admin-panel/login"
            className="inline-block mt-4 font-body text-sm text-brand-burgundy hover:underline"
          >
            Back to sign in
          </Link>
        </motion.div>
      ) : inviteState !== "ready" ? (
        /* Invite gate: loading / missing / invalid */
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="text-center"
        >
          {inviteState === "loading" ? (
            <div className="flex items-center justify-center gap-1.5 py-14">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  animate={{ opacity: [0.25, 1, 0.25] }}
                  transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }}
                  className="w-2 h-2 rounded-full bg-brand-burgundy"
                />
              ))}
            </div>
          ) : (
            <>
              <div className="w-20 h-20 rounded-3xl bg-brand-burgundy/10 flex items-center justify-center mx-auto">
                <svg
                  width="32" height="32" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="1.5"
                  strokeLinecap="round" strokeLinejoin="round"
                  className="text-brand-burgundy"
                >
                  <rect x="4" y="10" width="16" height="11" rx="3" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
              </div>
              <h3 className="font-heading text-xl text-brand-navy mt-6 tracking-wide">
                {inviteState === "missing" ? "You need an invite" : "Link expired or used"}
              </h3>
              <p className="font-body text-brand-grey mt-3 leading-relaxed">
                {inviteState === "missing"
                  ? "Admin panel accounts are invite-only. Ask an administrator to send you an invite link."
                  : "This invite link is invalid, expired, or already used. Ask an administrator for a new one."}
              </p>
              <Link
                href="/admin-panel/login"
                className="inline-block mt-8 font-body text-sm text-brand-burgundy hover:underline"
              >
                Back to sign in
              </Link>
            </>
          )}
        </motion.div>
      ) : (
        /* Signup form */
        <>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="bg-white rounded-2xl border border-brand-grey/15 shadow-sm
              overflow-hidden divide-y divide-brand-grey/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-brand-grey/10">
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  autoComplete="given-name"
                  autoFocus
                  className="w-full px-4 py-4 bg-transparent font-body text-base text-brand-navy
                    rounded-t-2xl sm:rounded-tr-none
                    placeholder:text-brand-grey/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-offset-2 focus-visible:ring-brand-burgundy/25"
                  aria-label="First name"

                  placeholder="First name"
                />
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  autoComplete="family-name"
                  className="w-full px-4 py-4 bg-transparent font-body text-base text-brand-navy
                    sm:rounded-tr-2xl
                    placeholder:text-brand-grey/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-offset-2 focus-visible:ring-brand-burgundy/25"
                  aria-label="Last name"

                  placeholder="Last name"
                />
              </div>
              <div
                aria-label="Invited email"
                className="w-full px-4 py-4 flex items-center justify-between gap-3"
              >
                <span className="font-body text-base text-brand-navy truncate">
                  {invite?.email}
                </span>
                <span className="font-body text-[11px] px-2.5 py-1 rounded-full bg-brand-burgundy/10 text-brand-burgundy capitalize shrink-0">
                  {invite?.role}
                </span>
              </div>
              <PasswordInput
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                minLength={8}
                showStrength
                placeholder="Password (8+ characters)"
                bare
              />
            </div>

            {formError && (
              <p role="alert" className="font-body text-[13px] text-red-600 px-1 -mt-1">
                {formError}
              </p>
            )}

            <AsyncButton
              type="submit"
              status={status}
              className="w-full py-3.5 bg-brand-burgundy text-brand-off-white rounded-2xl
                font-body font-semibold text-[15px]
                hover:bg-brand-burgundy/90 active:scale-[0.98]
                disabled:opacity-70 disabled:cursor-not-allowed
                transition-all"
            >
              Sign Up
            </AsyncButton>
          </form>

          <p className="text-center mt-8 font-body text-brand-grey text-sm">
            Already have an account?{" "}
            <Link href="/admin-panel/login" className="text-brand-burgundy font-body hover:underline">
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupInner />
    </Suspense>
  );
}
