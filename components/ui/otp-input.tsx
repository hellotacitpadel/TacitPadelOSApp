"use client";

import { useRef, useState } from "react";

export default function OtpInput({
  value,
  onChange,
  length = 6,
  autoFocus = false,
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  length?: number;
  autoFocus?: boolean;
  disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const digits = value.padEnd(length).split("").slice(0, length);

  return (
    <div
      role="group"
      aria-label="Verification code"
      className="relative grid gap-2"
      style={{ gridTemplateColumns: `repeat(${length}, 1fr)` }}
      onClick={() => ref.current?.focus()}
    >
      {/* Real input — invisible, captures typing + paste + iOS autofill */}
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        onChange={(e) =>
          onChange(e.target.value.replace(/\D/g, "").slice(0, length))
        }
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-text"
        aria-label="Enter verification code"
      />
      {digits.map((d, i) => {
        const active = focused && i === Math.min(value.length, length - 1);
        const filled = d.trim() !== "";
        return (
          <div
            key={i}
            className={`h-14 rounded-2xl flex items-center justify-center
              font-body text-xl font-medium transition-all duration-150
              ${filled ? "bg-white text-brand-navy" : "bg-white/60 text-brand-navy"}
              ${active
                ? "border-2 border-brand-burgundy shadow-[0_0_0_3px_rgba(83,29,38,0.15)]"
                : "border border-brand-grey/20"}`}
          >
            {filled ? (
              d
            ) : active ? (
              <span className="w-0.5 h-6 bg-brand-navy animate-pulse rounded-full" />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
