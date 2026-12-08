"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import PasswordInput from "@/components/auth/password-input";
import AuthShell from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

function getEmailProviderUrl(email: string): string {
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
  return `https://${domain}`;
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

export default function SignupPage() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { first_name: firstName, last_name: lastName },
      },
    });

    setLoading(false);

    if (error) {
      setError(error.message);
    } else if (data.user) {
      if (data.session) {
        // Email confirmation disabled — go straight in
        setToast("Account created");
        router.push("/dashboard");
        router.refresh();
      } else {
        // Email confirmation required — show confirmation screen
        setConfirmEmail(email);
        setToast("Account created — check your email");
        setTimeout(() => setToast(null), 5000);
      }
    }
  }

  return (
    <AuthShell
      title={confirmEmail ? "Check your email" : "Create account"}
      subtitle={
        confirmEmail
          ? "One more step before you can sign in"
          : "Register for admin panel access"
      }
    >
      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50
              bg-brand-navy text-brand-off-white font-body text-sm
              px-5 py-3 rounded-2xl shadow-lg flex items-center gap-3"
          >
            <span className="w-2 h-2 rounded-full bg-brand-yellow" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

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
            href={getEmailProviderUrl(confirmEmail)}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full py-4 mt-8 bg-brand-burgundy text-brand-off-white rounded-2xl
              font-heading tracking-wide uppercase text-sm shadow-sm
              hover:bg-brand-burgundy/90 active:scale-[0.98] transition-all"
          >
            Open Mail App
          </a>

          <p className="font-body text-brand-grey/60 text-xs mt-6">
            Didn&apos;t receive it? Check your spam folder.
          </p>

          <Link
            href="/login"
            className="inline-block mt-4 font-body text-sm text-brand-burgundy hover:underline"
          >
            Back to sign in
          </Link>
        </motion.div>
      ) : (
        /* Signup form */
        <>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-body text-brand-navy mb-2">
                  First name
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  autoComplete="given-name"
                  autoFocus
                  className="w-full px-4 py-4 bg-white border border-brand-grey/15 rounded-2xl
                    font-body text-base text-brand-navy placeholder:text-brand-grey/40
                    shadow-sm
                    focus:outline-none focus:border-brand-burgundy focus:ring-2 focus:ring-brand-burgundy/20
                    transition-all"
                  placeholder="John"
                />
              </div>
              <div>
                <label className="block text-sm font-body text-brand-navy mb-2">
                  Last name
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  autoComplete="family-name"
                  className="w-full px-4 py-4 bg-white border border-brand-grey/15 rounded-2xl
                    font-body text-base text-brand-navy placeholder:text-brand-grey/40
                    shadow-sm
                    focus:outline-none focus:border-brand-burgundy focus:ring-2 focus:ring-brand-burgundy/20
                    transition-all"
                  placeholder="Doe"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-body text-brand-navy mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="w-full px-4 py-4 bg-white border border-brand-grey/15 rounded-2xl
                  font-body text-base text-brand-navy placeholder:text-brand-grey/40
                  shadow-sm
                  focus:outline-none focus:border-brand-burgundy focus:ring-2 focus:ring-brand-burgundy/20
                  transition-all"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-sm font-body text-brand-navy mb-2">
                Password
              </label>
              <PasswordInput
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                minLength={8}
                showStrength
                placeholder="At least 8 characters"
              />
            </div>

            {error && (
              <p className="text-sm text-red-600 font-body">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-brand-burgundy text-brand-off-white rounded-2xl
                font-heading tracking-wide uppercase text-sm shadow-sm
                hover:bg-brand-burgundy/90 active:scale-[0.98]
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all"
            >
              {loading ? "Creating account..." : "Sign Up"}
            </button>
          </form>

          <p className="text-center mt-8 font-body text-brand-grey text-sm">
            Already have an account?{" "}
            <Link href="/login" className="text-brand-burgundy font-body hover:underline">
              Sign in
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
