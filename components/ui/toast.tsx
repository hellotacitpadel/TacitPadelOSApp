"use client";

import { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

type ToastVariant = "success" | "error" | "info" | "warning";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant, action?: ToastAction) => void;
  success: (message: string, action?: ToastAction) => void;
  error: (message: string, action?: ToastAction) => void;
  info: (message: string, action?: ToastAction) => void;
  warning: (message: string, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

const VARIANTS: Record<ToastVariant, { color: string; icon: ReactNode }> = {
  success: {
    color: "bg-brand-green",
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    ),
  },
  error: {
    color: "bg-red-500",
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    ),
  },
  warning: {
    color: "bg-brand-yellow",
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 9v4M12 17h.01" />
        <circle cx="12" cy="12" r="10" />
      </svg>
    ),
  },
  info: {
    color: "bg-brand-navy",
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 16v-4M12 8h.01" />
        <circle cx="12" cy="12" r="10" />
      </svg>
    ),
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "info", action?: ToastAction) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, message, variant, action }]);
      setTimeout(() => remove(id), action ? 5000 : 4000);
    },
    [remove]
  );

  const value: ToastContextValue = {
    toast,
    success: (m, a) => toast(m, "success", a),
    error: (m, a) => toast(m, "error", a),
    info: (m, a) => toast(m, "info", a),
    warning: (m, a) => toast(m, "warning", a),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Toast viewport — fixed top-center */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="false"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 items-center w-full px-4 pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((t) => {
            const variant = VARIANTS[t.variant];
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: -16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.96 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => remove(t.id)}
                className="pointer-events-auto cursor-pointer
                  bg-white/95 backdrop-blur-md
                  border border-black/[0.06] shadow-[0_8px_30px_rgba(0,0,0,0.12)]
                  rounded-2xl pl-4 pr-5 py-3
                  flex items-center gap-3 max-w-sm"
              >
                <span
                  className={`w-5 h-5 rounded-full ${variant.color}
                    text-white flex items-center justify-center shrink-0`}
                >
                  {variant.icon}
                </span>
                <span className="font-body text-sm text-brand-navy leading-snug">
                  {t.message}
                </span>
                {t.action && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      t.action!.onClick();
                      remove(t.id);
                    }}
                    className="font-body text-sm font-semibold text-brand-burgundy
                      shrink-0 -mr-1 px-2 py-1 rounded-lg active:bg-brand-grey/10"
                  >
                    {t.action.label}
                  </button>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
