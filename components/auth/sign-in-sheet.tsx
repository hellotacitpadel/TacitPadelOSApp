"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import LoginForm from "@/components/auth/login-form";

export default function SignInSheet({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function handleClick() {
    if (window.innerWidth >= 1024) router.push("/admin-panel/login");
    else setOpen(true);
  }

  return (
    <>
      <button onClick={handleClick} className={className}>
        Sign In
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
                  onClick={() => setOpen(false)}
                />
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", damping: 30, stiffness: 300 }}
                  className="fixed inset-x-0 bottom-0 z-[90] bg-brand-off-white rounded-t-[28px]
                    max-h-[92dvh] overflow-y-auto
                    pb-[calc(env(safe-area-inset-bottom)+1.5rem)]"
                >
                  <div className="flex justify-center pt-3 pb-1">
                    <div className="w-10 h-1 rounded-full bg-brand-grey/25" />
                  </div>
                  <div className="px-6 pt-2 pb-6">
                    <h2 className="font-heading text-2xl text-brand-navy tracking-wide">
                      Welcome back
                    </h2>
                    <p className="font-body text-sm text-brand-grey mt-1 mb-6">
                      Sign in to the admin panel
                    </p>
                    <LoginForm />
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
