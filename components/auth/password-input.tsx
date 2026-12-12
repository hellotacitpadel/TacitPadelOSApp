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

type Strength = { score: number; color: string };

function getStrength(password: string): Strength {
  if (!password) return { score: 0, color: "" };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 2) return { score: 1, color: "text-red-500" };
  if (score === 3) return { score: 2, color: "text-brand-yellow" };
  if (score === 4) return { score: 3, color: "text-brand-green/70" };
  return { score: 4, color: "text-brand-green" };
}

// Chunked suggestion — grouped like a phone number so it's easy to read
const SUGGEST_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
function suggestPassword(): string {
  const seg = () =>
    Array.from(
      { length: 4 },
      () => SUGGEST_CHARS[crypto.getRandomValues(new Uint8Array(1))[0] % SUGGEST_CHARS.length]
    ).join("");
  return `${seg()}-${seg()}-${seg()}`;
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
  const [suggestion, setSuggestion] = useState(suggestPassword);
  const strength = showStrength ? getStrength(value) : null;
  const R = 7;
  const CIRC = 2 * Math.PI * R;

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
            ? "w-full px-4 py-4 pr-12 bg-transparent font-mono tracking-wider text-base text-brand-navy placeholder:font-body placeholder:tracking-normal placeholder:text-brand-grey/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-burgundy/25 transition-colors"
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

      {/* Chunked suggestion — appears when the field is empty */}
      {showStrength && !value && (
        <button
          type="button"
          onClick={() => {
            onChange(suggestion);
            setSuggestion(suggestPassword());
          }}
          className="mt-2.5 flex items-center gap-2 font-body text-xs text-brand-burgundy
            hover:underline underline-offset-2"
        >
          Use suggested:
          <span className="font-mono tracking-wider">{suggestion}</span>
        </button>
      )}

      {/* Closure ring — fills as strength grows, closes at strong */}
      {showStrength && value.length > 0 && strength && (
        <div className="mt-3 flex items-center gap-2.5">
          <svg width="20" height="20" viewBox="0 0 20 20" className="-rotate-90">
            <circle
              cx="10" cy="10" r={R} fill="none"
              stroke="currentColor" strokeWidth="2.5"
              className="text-brand-grey/15"
            />
            <circle
              cx="10" cy="10" r={R} fill="none"
              stroke="currentColor" strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - strength.score / 4)}
              className={`${strength.color} transition-all duration-300`}
            />
            {strength.score === 4 && (
              <path
                d="M6.5 10.2l2.4 2.4 4.6-4.8"
                fill="none" stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round"
                className="text-brand-green"
              />
            )}
          </svg>
          {strength.score < 4 ? (
            <p className="font-body text-xs text-brand-grey/60">
              Keep going — 12+ characters, mixed case, numbers & symbols
            </p>
          ) : (
            <p className="font-body text-xs text-brand-green">
              Strong password
            </p>
          )}
        </div>
      )}
    </div>
  );
}
