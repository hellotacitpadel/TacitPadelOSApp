"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import AuthShell from "@/components/auth/auth-shell";
import AsyncButton, { type AsyncStatus } from "@/components/ui/async-button";
import OtpInput from "@/components/ui/otp-input";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";

type Stage = "loading" | "enroll" | "challenge";

function MfaInner() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = createClient();
  const { success } = useToast();

  const [stage, setStage] = useState<Stage>(
    () => (params.get("mode") === "challenge" ? "challenge" : "loading")
  );
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  // Auto-submit fires requestSubmit() synchronously after setCode — the submit
  // handler would read a stale state value (one digit short), so mirror the
  // latest code in a ref for verify() to read.
  const codeRef = useRef("");
  const [status, setStatus] = useState<AsyncStatus>("idle");
  const [formError, setFormError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let alive = true;

    async function setup() {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const verified = (factors?.totp ?? []).find((f) => f.status === "verified");
      if (!alive) return;

      // A verified factor always means challenge — never let ?mode=enroll
      // re-enroll over it (would let a password-only attacker register
      // their own device and bypass MFA entirely)
      if (verified) {
        setFactorId(verified.id);
        setStage("challenge");
        return;
      }

      // Enroll — reuse a pending enrollment from this tab (refresh-safe:
      // re-enrolling mints a new secret, silently invalidating a scanned QR)
      const cached = sessionStorage.getItem("mfa-enroll");
      const pending = cached
        ? (JSON.parse(cached) as { factorId: string; qr: string; secret: string })
        : null;
      const live = (factors?.all ?? []).find(
        (f) => f.id === pending?.factorId && f.status === "unverified"
      );
      if (pending && live) {
        setFactorId(pending.factorId);
        setQr(pending.qr);
        setSecret(pending.secret);
        setStage("enroll");
        return;
      }
      sessionStorage.removeItem("mfa-enroll");

      // Drop stale unverified factors, then start fresh
      const stale = (factors?.all ?? []).filter(
        (f) => f.factor_type === "totp" && f.status === "unverified"
      );
      for (const f of stale) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
      });
      if (!alive) return;
      if (error) {
        setFormError(error.message);
        setStage("enroll");
        return;
      }
      setFactorId(data.id);
      setQr(data.totp.qr_code);
      setSecret(data.totp.secret);
      sessionStorage.setItem(
        "mfa-enroll",
        JSON.stringify({
          factorId: data.id,
          qr: data.totp.qr_code,
          secret: data.totp.secret,
        })
      );
      setStage("enroll");
    }

    setup();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verifying = useRef(false);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId || verifying.current) return;
    verifying.current = true;
    setFormError("");
    setStatus("loading");

    // Always mint a fresh challenge — they expire (~5 min) and each verify
    // consumes one, so reusing a stale challengeId fails intermittently
    const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId });
    if (chErr) {
      setFormError(chErr.message);
      setStatus("error");
      verifying.current = false;
      setTimeout(() => setStatus("idle"), 600);
      return;
    }

    const { error } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: ch.id,
      code: codeRef.current.trim(),
    });

    if (error) {
      setFormError(
        /invalid|expired|token/i.test(error.message)
          ? "That code didn't work. Check the time on your device and try again."
          : error.message
      );
      setStatus("error");
      setCode("");
      codeRef.current = "";
      verifying.current = false;
      setTimeout(() => setStatus("idle"), 600);
      return;
    }

    sessionStorage.removeItem("mfa-enroll");
    setStatus("success");
    setTimeout(() => {
      success(stage === "enroll" ? "Two-factor authentication enabled" : "Welcome back");
      router.push("/admin-panel/dashboard");
      router.refresh();
    }, 450);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/admin-panel");
    router.refresh();
  }

  const isEnroll = stage === "enroll";

  return (
    <AuthShell
      title={isEnroll ? "Two-factor setup" : "Two-factor check"}
      subtitle={
        isEnroll
          ? "Add an extra layer of security to your account"
          : "Enter the 6-digit code from your authenticator app"
      }
    >
      {stage === "loading" ? (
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
          {isEnroll && qr && (
            <div className="bg-white rounded-3xl border border-brand-grey/10 shadow-sm px-6 pt-7 pb-6 mb-6 text-center">
              {qr.startsWith("data:") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt="Authenticator QR code" className="inline-block w-44 h-44" />
              ) : (
                <div
                  className="inline-block [&>svg]:w-44 [&>svg]:h-44"
                  dangerouslySetInnerHTML={{ __html: qr }}
                />
              )}
              {secret && (
                <div className="mt-5">
                  <p className="font-body text-xs text-brand-grey mb-2">
                    Can&apos;t scan? Enter this key manually
                  </p>
                  <code className="inline-block px-3.5 py-1.5 rounded-full bg-brand-grey/[0.08]
                    font-mono text-[13px] tracking-wide text-brand-navy select-all">
                    {secret}
                  </code>
                </div>
              )}
            </div>
          )}

          <form ref={formRef} onSubmit={verify} className="space-y-5">
            <OtpInput
              value={code}
              onChange={(v) => {
                codeRef.current = v;
                setCode(v);
                if (v.length === 6 && status !== "loading") {
                  formRef.current?.requestSubmit();
                }
              }}
              autoFocus
            />

            {formError && (
              <p role="alert" className="font-body text-[13px] text-red-600 px-1 -mt-1">
                {formError}
              </p>
            )}

            <AsyncButton
              type="submit"
              status={status}
              disabled={code.length !== 6}
              className="w-full py-3.5 bg-brand-burgundy text-brand-off-white rounded-2xl
                font-body font-semibold text-[15px]
                hover:bg-brand-burgundy/90 active:scale-[0.98]
                disabled:opacity-70 disabled:cursor-not-allowed
                transition-all"
            >
              {isEnroll ? "Turn on two-factor" : "Verify"}
            </AsyncButton>
          </form>

          <p className="text-center mt-8">
            <button
              onClick={signOut}
              className="font-body text-sm text-brand-grey hover:text-brand-navy transition-colors"
            >
              Sign out instead
            </button>
          </p>
        </>
      )}
    </AuthShell>
  );
}

export default function MfaPage() {
  return (
    <Suspense>
      <MfaInner />
    </Suspense>
  );
}
