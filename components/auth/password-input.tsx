"use client";

import { useState } from "react";

interface PasswordInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  showStrength?: boolean;
  required?: boolean;
  minLength?: number;
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0112 19c-6.5 0-10-7-10-7a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 5c6.5 0 10 7 10 7a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

type Strength = { score: number; label: string; color: string };

function getStrength(password: string): Strength {
  if (!password) return { score: 0, label: "", color: "" };

  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 2) return { score: 1, label: "Weak", color: "bg-red-500" };
  if (score === 3) return { score: 2, label: "Fair", color: "bg-brand-yellow" };
  if (score === 4) return { score: 3, label: "Good", color: "bg-brand-green/70" };
  return { score: 4, label: "Strong", color: "bg-brand-green" };
}

export default function PasswordInput({
  value,
  onChange,
  placeholder = "••••••••",
  autoComplete = "current-password",
  showStrength = false,
  required = true,
  minLength,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getStrength(value) : null;

  return (
    <div>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          autoComplete={autoComplete}
          minLength={minLength}
          className="w-full px-4 py-4 pr-12 bg-white border border-brand-grey/15 rounded-2xl
            font-body text-base text-brand-navy placeholder:text-brand-grey/40
            shadow-sm
            focus:outline-none focus:border-brand-burgundy focus:ring-2 focus:ring-brand-burgundy/20
            transition-all"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-4 top-1/2 -translate-y-1/2
            text-brand-grey/50 hover:text-brand-navy transition-colors"
        >
          <EyeIcon open={visible} />
        </button>
      </div>

      {showStrength && value.length > 0 && strength && (
        <div className="mt-3">
          {/* Segmented bar */}
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((segment) => (
              <div
                key={segment}
                className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                  segment <= strength.score ? strength.color : "bg-brand-grey/15"
                }`}
              />
            ))}
          </div>
          <p className="font-body text-xs text-brand-grey mt-1.5">
            {strength.label}
            {strength.score < 4 && (
              <span className="text-brand-grey/50">
                {" "}— use 12+ characters with mixed case, numbers & symbols
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
