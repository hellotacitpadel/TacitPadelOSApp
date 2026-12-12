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
  bare?: boolean;
}

// The little guy — open eyes while the password is masked, looks away
// (eyes closed) when you reveal it.
function Face({ away }: { away: boolean }) {
  return (
    <svg
      width="22" height="22" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="9" />
      {away ? (
        <>
          <path d="M6.8 10.5c.7.9 1.9.9 2.6 0" />
          <path d="M14.6 10.5c.7.9 1.9.9 2.6 0" />
        </>
      ) : (
        <>
          <circle cx="8.5" cy="10" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="10" r="0.9" fill="currentColor" stroke="none" />
        </>
      )}
      <path d="M9.3 15.3c1.6.9 3.8.9 5.4 0" />
    </svg>
  );
}

type Strength = { score: number; bar: string; label: string; hint: boolean };

function getStrength(password: string): Strength {
  if (!password) return { score: 0, bar: "", label: "", hint: false };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 2)
    return { score: 1, bar: "bg-red-500", label: "Weak password", hint: true };
  if (score === 3)
    return { score: 2, bar: "bg-brand-yellow", label: "Fair — add mixed case, numbers & symbols", hint: true };
  if (score === 4)
    return { score: 3, bar: "bg-brand-green/70", label: "Good — almost there", hint: true };
  return { score: 4, bar: "bg-brand-green", label: "Strong password", hint: false };
}

export default function PasswordInput({
  value,
  onChange,
  placeholder = "••••••••",
  autoComplete = "current-password",
  showStrength = false,
  required = true,
  minLength,
  bare = false,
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
          aria-label={placeholder}
          className={bare
            ? "w-full px-4 py-4 pr-12 bg-transparent font-mono tracking-wider text-base text-brand-navy rounded-b-2xl placeholder:font-body placeholder:tracking-normal placeholder:text-brand-grey/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-offset-2 focus-visible:ring-brand-burgundy/25 transition-colors"
            : "w-full px-4 py-4 pr-12 bg-white border border-brand-grey/15 rounded-2xl font-mono tracking-wider text-base text-brand-navy placeholder:font-body placeholder:tracking-normal placeholder:text-brand-grey/40 shadow-sm focus:outline-none focus:border-brand-burgundy focus:ring-2 focus:ring-brand-burgundy/20 transition-all"}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-11 h-11
            flex items-center justify-center rounded-xl
            text-brand-grey/50 hover:text-brand-navy transition-colors"
        >
          <Face away={visible} />
        </button>
      </div>



      {/* iOS-style segmented meter + muted caption */}
      {showStrength && value.length > 0 && strength && (
        <div className={bare ? "px-4 pb-3.5 -mt-1" : "mt-3"}>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors duration-300
                  ${i <= strength.score ? strength.bar : "bg-brand-grey/15"}`}
              />
            ))}
          </div>
          <p
            className={`mt-1.5 font-body text-[11px]
              ${strength.hint ? "text-brand-grey/60" : "text-brand-green"}`}
          >
            {strength.label}
          </p>
        </div>
      )}
    </div>
  );
}
