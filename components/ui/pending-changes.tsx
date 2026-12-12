"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  drainQueue, listJobs, removeJobAt, jobLabel,
  QUEUE_CHANGED, notifyQueueChanged, type OfflineJob,
} from "./offline-queue";
import { useToast } from "./toast";

// Pending-changes pill + management sheet: shows how many mutations are
// queued offline; lets the user review, cancel, or force-sync them.
export default function PendingChanges() {
  const { success, error: toastError } = useToast();
  const router = useRouter();
  const [jobs, setJobs] = useState<OfflineJob[]>([]);
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [mounted, setMounted] = useState(false);

  const reload = () => setJobs(listJobs());
  useEffect(() => {
    setMounted(true);
    reload();
    window.addEventListener(QUEUE_CHANGED, reload);
    window.addEventListener("online", reload);
    return () => {
      window.removeEventListener(QUEUE_CHANGED, reload);
      window.removeEventListener("online", reload);
    };
  }, []);

  const cancel = (i: number) => {
    removeJobAt(i);
    notifyQueueChanged();
    reload();
  };

  const syncNow = async () => {
    setSyncing(true);
    const r = await drainQueue();
    setSyncing(false);
    if (r.done) {
      success(`Synced ${r.done} queued change${r.done === 1 ? "" : "s"}`);
      router.refresh();
    }
    if (r.failed) toastError(`${r.failed} change${r.failed === 1 ? "" : "s"} failed — still queued`);
    notifyQueueChanged();
    reload();
  };

  if (!mounted || jobs.length === 0) return null;

  const pill = (
    <motion.button
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={() => setOpen(true)}
      className="fixed top-3 right-3 z-40 px-3.5 py-2 rounded-full
        bg-brand-navy text-white font-body text-[12px] font-semibold
        shadow-lg flex items-center gap-2"
    >
      <span className="w-2 h-2 rounded-full bg-brand-yellow" />
      {jobs.length} pending
    </motion.button>
  );

  const sheet = createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-auto
              sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2
              sm:w-[420px] z-[90] bg-white rounded-t-3xl sm:rounded-3xl
              max-h-[70dvh] overflow-y-auto
              pb-[calc(env(safe-area-inset-bottom)+1rem)]"
          >
            <div className="flex justify-center pt-3 pb-1 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-brand-grey/20" />
            </div>
            <div className="flex items-center justify-between px-6 py-3">
              <h3 className="font-heading text-brand-navy text-sm tracking-wide uppercase">
                Pending changes
              </h3>
              <button
                onClick={syncNow}
                disabled={syncing}
                className="px-4 py-2 rounded-full bg-brand-burgundy text-brand-off-white
                  font-body font-semibold text-[13px] disabled:opacity-50
                  active:scale-[0.97] transition-transform"
              >
                {syncing ? "Syncing…" : "Sync now"}
              </button>
            </div>
            <div className="px-6 pb-2 space-y-1">
              {jobs.map((j, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 px-4 py-3 rounded-2xl
                    bg-brand-off-white/70"
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      j.t.startsWith("delete") ? "bg-red-500" : "bg-brand-burgundy"
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-[14px] font-medium text-brand-navy truncate">
                      {jobLabel(j)}
                    </p>
                    <p className="font-body text-[11px] text-brand-grey truncate">
                      {new Date(j.at).toLocaleTimeString()}
                      {typeof j.p === "string" ? ` · ${j.p.slice(0, 8)}…` : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => cancel(i)}
                    className="shrink-0 px-3 py-1.5 rounded-full font-body text-[12px]
                      font-semibold text-red-600 hover:bg-red-50 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              ))}
              <p className="px-4 pt-2 font-body text-[11px] text-brand-grey/60">
                These run automatically when you&rsquo;re back online.
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );

  return (
    <>
      {pill}
      {sheet}
    </>
  );
}
