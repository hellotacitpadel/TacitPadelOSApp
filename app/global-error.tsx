"use client";

import { useEffect } from "react";

// Renders when the root layout itself crashes — inline styles only, since
// global CSS may not have loaded.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html>
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          padding: 24,
          textAlign: "center",
          background: "#FAF7F2",
          fontFamily: "system-ui, -apple-system, sans-serif",
          WebkitFontSmoothing: "antialiased",
        }}
      >
        <img
          src="/images/tacit-padel-logo-burgundy.png"
          alt="Tacit Padel"
          style={{ height: 56, width: "auto", objectFit: "contain" }}
        />
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "rgba(138,143,152,0.12)",
            color: "rgba(27,42,74,0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 9v4M12 17h.01" />
            <path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
          </svg>
        </div>
        <div>
          <h1
            style={{
              margin: 0,
              fontSize: 26,
              lineHeight: "32px",
              fontWeight: 600,
              color: "#1B2A4A",
            }}
          >
            Something Went Wrong
          </h1>
          <p
            style={{
              margin: "8px 0 0",
              fontSize: 15,
              lineHeight: "22px",
              color: "#8A8F98",
              maxWidth: 320,
            }}
          >
            The app hit an unexpected error. Your data is safe — try reloading it.
          </p>
        </div>
        <button
          onClick={reset}
          style={{
            height: 50,
            padding: "0 32px",
            border: "none",
            borderRadius: 9999,
            background: "#7C213A",
            color: "#fff",
            fontSize: 17,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Try Again
        </button>
      </body>
    </html>
  );
}
