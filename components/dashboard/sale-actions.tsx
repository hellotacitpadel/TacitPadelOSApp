"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  deleteSale,
  getSaleDeleteImpact,
} from "@/app/admin-panel/(modules)/sales/actions";
import SaleNew, { type EditSalePrefill } from "@/components/dashboard/sale-new";
import { useToast } from "@/components/ui/toast";
import { callOrQueue } from "@/components/ui/offline-queue";
import SlideToConfirm from "@/components/ui/slide-to-confirm";
import HoldToFill from "@/components/ui/hold-to-fill";

type Impact = {
  ledger: { id: string; item: string; signed_amount_idr: number | null }[];
  invoices: { id: string; title: string }[];
  eventTitle: string | null;
};

const idr = (n: number | null) =>
  n == null
    ? "Rp 0"
    : `Rp ${(n * 1000).toLocaleString("id-ID", { maximumFractionDigits: 0 })}`;

export default function SaleActions({
  saleId,
  saleTitle,
  prefill,
}: {
  saleId: string;
  saleTitle: string;
  prefill: EditSalePrefill;
}) {
  const router = useRouter();
  const { info, error: toastError } = useToast();
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<"menu" | "edit" | "delete">("menu");
  const [impact, setImpact] = useState<Impact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const close = () => {
    setMode("menu");
    setImpact(null);
    setError(null);
  };

  async function openDelete() {
    setMode("delete");
    const res = await getSaleDeleteImpact(saleId);
    if (res.impact) setImpact(res.impact);
  }

  function remove() {
    close();
    info(`Deleting ${saleTitle}…`, {
      label: "Undo",
      onClick: () => {
        if (deleteTimer.current) clearTimeout(deleteTimer.current);
      },
    });
    deleteTimer.current = setTimeout(() => {
      startTransition(async () => {
        const r = await callOrQueue("deleteSale", saleId, () => deleteSale(saleId));
        if (r.queued) {
          info("Offline — delete queued, will sync when reconnected");
          router.push("/admin-panel/sales");
          return;
        }
        if (r.error) {
          toastError(r.error);
          return;
        }
        router.push("/admin-panel/sales");
        router.refresh();
      });
    }, 4800);
  }

  const deleteConfirm = (
    <div className="space-y-3">
      <p className="font-body text-sm text-brand-navy">
        Delete <span className="font-semibold">{saleTitle}</span>?
      </p>
      {impact ? (
        <ul className="space-y-1.5 font-body text-xs text-brand-grey">
          <li>Sale + all links (event, students, coach, orgs, areas)</li>
          {impact.ledger.map((l) => (
            <li key={l.id} className="text-red-600">
              Ledger entry — {l.item} · {idr(l.signed_amount_idr)}
            </li>
          ))}
          {impact.invoices.map((inv) => (
            <li key={inv.id} className="text-red-600">
              Removed from invoice — {inv.title}
            </li>
          ))}
          {impact.eventTitle && (
            <li>Unlinked from event — {impact.eventTitle}</li>
          )}
        </ul>
      ) : (
        <p className="font-body text-xs text-brand-grey">Checking what this affects…</p>
      )}
      <p className="font-body text-xs text-brand-grey">
        This is permanent and can&rsquo;t be undone.
      </p>
    </div>
  );

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="Sale actions"
        className="w-11 h-11 rounded-full bg-brand-navy/[0.06] text-brand-navy
          flex items-center justify-center active:scale-95 transition-all"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </button>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 top-11 z-40 w-44 bg-white rounded-2xl border
              border-brand-grey/15 shadow-xl p-1.5"
          >
            <button
              onClick={() => {
                setMenuOpen(false);
                setMode("edit");
              }}
              className="w-full text-left px-3 py-2 rounded-xl font-body text-[13px]
                text-brand-navy hover:bg-brand-navy/[0.05]"
            >
              Edit sale
            </button>
            <button
              onClick={() => {
                setMenuOpen(false);
                openDelete();
              }}
              className="w-full text-left px-3 py-2 rounded-xl font-body text-[13px]
                text-red-600 hover:bg-red-50"
            >
              Delete sale
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {mode === "edit" && <SaleNew editing={prefill} onClose={close} />}

      {mode === "delete" &&
        createPortal(
          <AnimatePresence>
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
                onClick={close}
              />
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                className="sm:hidden fixed inset-x-0 bottom-0 z-[90] bg-white rounded-t-3xl
                  max-h-[85dvh] overflow-y-auto pb-[calc(env(safe-area-inset-bottom)+1rem)]"
              >
                <div className="flex justify-center pt-3 pb-1">
                  <div className="w-10 h-1 rounded-full bg-brand-grey/20" />
                </div>
                <div className="flex items-center justify-between px-6 py-3">
                  <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                    Delete sale
                  </h3>
                  <button
                    onClick={close}
                    aria-label="Close"
                    className="w-11 h-11 rounded-full bg-brand-navy/5 text-brand-navy flex items-center justify-center"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <div className="px-6">{deleteConfirm}</div>
                <div className="px-6 pt-5">
                  {error && <p className="mb-3 font-body text-xs text-red-600">{error}</p>}
                  <HoldToFill
                    label="Hold to delete"
                    onConfirm={remove}
                    disabled={pending || !impact}
                    pending={pending}
                  />
                </div>
              </motion.div>
              <div className="hidden sm:flex fixed inset-0 z-[90] items-center justify-center p-4 pointer-events-none">
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
                  className="w-[440px] max-w-full bg-white rounded-3xl shadow-2xl p-6 pointer-events-auto"
                >
                  <div className="flex items-center justify-between pb-4">
                    <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                      Delete sale
                    </h3>
                    <button
                      onClick={close}
                      aria-label="Close"
                      className="w-11 h-11 rounded-full bg-brand-navy/5 text-brand-navy flex items-center justify-center"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  {deleteConfirm}
                  <div className="pt-5">
                    {error && <p className="mb-3 font-body text-xs text-red-600">{error}</p>}
                    <SlideToConfirm
                      label="Slide to delete"
                      onConfirm={remove}
                      disabled={pending || !impact}
                      pending={pending}
                    />
                  </div>
                </motion.div>
              </div>
            </>
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
