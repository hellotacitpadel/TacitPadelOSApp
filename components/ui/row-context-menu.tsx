"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMenuKeyboard } from "@/components/ui/use-menu-keyboard";

export interface ContextAction {
  label: string;
  destructive?: boolean;
  icon?: React.ReactNode;
  onAction: () => void;
}

// Long-press (mobile) / right-click (desktop) context menu on a row.
// `onContextMenu` covers both gestures natively.
export default function RowContextMenu({
  title,
  actions,
  children,
}: {
  title?: string;
  actions: ContextAction[];
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const menuRef = useMenuKeyboard(open, () => setOpen(false));
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <>
      <div
        onContextMenu={(e) => {
          e.preventDefault();
          navigator.vibrate?.(10);
          setOpen(true);
        }}
      >
        {children}
      </div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.15 }}
                  className="fixed inset-0 z-[80] bg-black/30 backdrop-blur-[2px]"
                  onClick={() => setOpen(false)}
                />
                {/* Mobile: bottom action sheet. Desktop: centered popover */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ duration: reduce ? 0 : 0.15, ease: [0.32, 0.72, 0, 1] }}
                  className="fixed z-[90] inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-auto
                    sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2
                    sm:w-72 bg-white rounded-2xl shadow-2xl
                    border border-brand-grey/10 overflow-hidden
                    pb-[env(safe-area-inset-bottom)]"
                >
                  {title && (
                    <p className="px-4 pt-3.5 pb-2 font-body text-[11px] font-semibold
                      text-brand-grey/60 uppercase tracking-wide truncate">
                      {title}
                    </p>
                  )}
                  <div ref={menuRef} role="menu" className="divide-y divide-brand-grey/10">
                    {actions.map((a) => (
                      <button
                        key={a.label}
                        role="menuitem"
                        onClick={() => {
                          setOpen(false);
                          a.onAction();
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3.5
                          font-body text-[15px] text-left active:bg-brand-grey/[0.06]
                          ${a.destructive ? "text-red-600" : "text-brand-navy"}`}
                      >
                        {a.icon}
                        {a.label}
                      </button>
                    ))}
                    <button
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="w-full px-4 py-3.5 font-body text-[15px] font-semibold
                        text-brand-navy text-center active:bg-brand-grey/[0.06]"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
