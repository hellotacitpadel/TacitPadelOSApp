"use client";

import { useState } from "react";
import PasswordInput from "@/components/auth/password-input";
import AuthShell from "@/components/auth/auth-shell";
import AsyncButton, { type AsyncStatus } from "@/components/ui/async-button";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<AsyncStatus>("idle");
  const router = useRouter();
  const supabase = createClient();
  const { success } = useToast();
  const [formError, setFormError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setStatus("loading");

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setFormError(
        /invalid login/i.test(error.message)
          ? "Wrong email or password — try again, or check caps lock."
          : error.message
      );
      setStatus("error");
      setTimeout(() => setStatus("idle"), 600);
    } else {
      setStatus("success");
      setTimeout(() => {
        success("Welcome back");
        router.push("/admin-panel/dashboard");
        router.refresh();
      }, 450);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to the admin panel">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-white rounded-2xl border border-brand-grey/15 divide-y divide-brand-grey/10
          shadow-sm overflow-hidden">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            autoFocus
            className="w-full px-4 py-4 bg-transparent font-body text-base text-brand-navy
              placeholder:text-brand-grey/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-burgundy/25"
            aria-label="Email"

            placeholder="Email"
          />
          <PasswordInput
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
            placeholder="Password"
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
          Sign In
        </AsyncButton>
      </form>

      <p className="text-center mt-8 font-body text-brand-grey text-sm">
        Need access?{" "}
        <Link href="/admin-panel/signup" className="text-brand-burgundy font-body hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
