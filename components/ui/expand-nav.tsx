"use client";

import { createContext, useContext, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";

// Fake shared-element transition — layoutId can't cross server-component
// page boundaries, so we clone the tapped row's rect + content into a fixed
// overlay that springs into the detail header's footprint while the route
// swaps underneath. Reads as "the card grew into the page".
const ExpandNavCtx = createContext<(href: string, el: HTMLElement) => void>(
  () => {}
);

export const useExpandNav = () => useContext(ExpandNavCtx);

export function ExpandNavProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [src, setSrc] = useState<{ rect: DOMRect; html: string } | null>(null);

  const go = useCallback(
    (href: string, el: HTMLElement) => {
      if (reduced) {
        router.push(href);
        return;
      }
      setSrc({ rect: el.getBoundingClientRect(), html: el.outerHTML });
      router.push(href);
      setTimeout(() => setSrc(null), 400);
    },
    [router, reduced]
  );

  return (
    <ExpandNavCtx.Provider value={go}>
      {children}
      {typeof window !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {src && (
              <motion.div
                initial={{
                  top: src.rect.top,
                  left: src.rect.left,
                  width: src.rect.width,
                  height: src.rect.height,
                  borderRadius: 0,
                  opacity: 1,
                }}
                animate={{
                  top: 20,
                  left: 16,
                  width: window.innerWidth - 32,
                  height: 84,
                  borderRadius: 16,
                  opacity: 0,
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
                className="fixed z-[75] bg-white border border-brand-grey/10
                  shadow-xl pointer-events-none overflow-hidden"
              >
                <div dangerouslySetInnerHTML={{ __html: src.html }} />
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </ExpandNavCtx.Provider>
  );
}
