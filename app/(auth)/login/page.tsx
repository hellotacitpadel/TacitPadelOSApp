"use client";

import { useState } from "react";
import PasswordInput from "@/components/auth/password-input";
import AuthShell from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to the admin panel">
      <form onSubmit={handleSubmit} className="space-y-5">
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
            autoFocus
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
            autoComplete="current-password"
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
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      <p className="text-center mt-8 font-body text-brand-grey text-sm">
        Need access?{" "}
        <Link href="/signup" className="text-brand-burgundy font-body hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
