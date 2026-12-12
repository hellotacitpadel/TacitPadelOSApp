"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

export type ErrorKind = "error" | "offline" | "not-found";

function glyph(kind: ErrorKind) {
  const common = {
    width: 28,
    height: 28,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (kind === "offline")
    return (
      <svg {...common}>
        <path d="M1 9a15 15 0 0122 0" opacity="0.35" />
        <path d="M5 12.5a10 10 0 0114 0" opacity="0.35" />
        <path d="M8.5 16a5 5 0 017 0" opacity="0.35" />
        <path d="M4 4l16 16" />
      </svg>
    );
  if (kind === "not-found")
    return (
      <svg {...common}>
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.3-4.3" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M12 9v4M12 17h.01" />
      <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
    </svg>
  );
}

export default function ErrorScreen({
  error,
  reset,
  subject = "page",
  backHref = "/admin-panel/dashboard",
  backLabel = "Back to Dashboard",
  showLogo = false,
  fullScreen = false,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  subject?: string;
  backHref?: string;
  backLabel?: string;
  showLogo?: boolean;
  fullScreen?: boolean;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const networkish =
    typeof error?.message === "string" &&
    /network|fetch|offline|internet|connection/i.test(error.message);

  const [kind, setKind] = useState<ErrorKind>(
    networkish ? "offline" : "error"
  );
  useEffect(() => {
    const off = () => setKind("offline");
    window.addEventListener("offline", off);
    if (typeof navigator !== "undefined" && !navigator.onLine) setKind("offline");
    return () => window.removeEventListener("offline", off);
  }, []);

  const copy =
    kind === "offline"
      ? {
          title: "You're Offline",
          body: `The ${subject} couldn't load because there's no connection. Reconnect and try again.`,
        }
      : {
          title: "Something Went Wrong",
          body: `The ${subject} hit an unexpected error. Your data is safe — try reloading it.`,
        };

  return (
    <div
      className={`${
        fullScreen ? "min-h-dvh bg-brand-off-white" : "min-h-[60dvh]"
      } flex flex-col items-center justify-center gap-6 px-6 text-center`}
    >
      {showLogo && (
        <Image
          src="/images/tacit-padel-logo-burgundy.png"
          alt="Tacit Padel"
          width={256}
          height={144}
          className="h-14 w-auto object-contain"
          priority
        />
      )}
      <div className="w-16 h-16 rounded-full bg-brand-grey/[0.08] text-brand-navy/70
        flex items-center justify-center">
        {glyph(kind)}
      </div>
      <div className="space-y-1.5">
        <h1 className="font-body text-[26px] leading-8 font-semibold text-brand-navy">
          {copy.title}
        </h1>
        <p className="font-body text-[15px] leading-6 text-brand-grey max-w-xs mx-auto">
          {copy.body}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={reset}
          className="h-[50px] px-8 rounded-full bg-brand-burgundy
            font-body text-[17px] font-medium text-white
            active:scale-[0.98] transition-transform"
        >
          Try Again
        </button>
        <Link
          href={backHref}
          className="h-[50px] px-6 rounded-full font-body text-[17px] font-medium
            text-brand-burgundy inline-flex items-center
            active:scale-[0.98] transition-transform"
        >
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
