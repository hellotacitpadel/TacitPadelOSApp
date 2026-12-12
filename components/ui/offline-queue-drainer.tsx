"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { drainQueue } from "./offline-queue";
import { useToast } from "./toast";

// Drains the offline mutation queue on mount and whenever connectivity
// returns. Mounted once in DashboardShell.
export default function OfflineQueueDrainer() {
  const { success, error: toastError } = useToast();
  const router = useRouter();

  useEffect(() => {
    let live = true;
    const run = async () => {
      if (!navigator.onLine) return;
      const r = await drainQueue();
      if (!live || (!r.done && !r.failed)) return;
      if (r.done) {
        success(`Synced ${r.done} queued change${r.done === 1 ? "" : "s"}`);
        router.refresh();
      }
      if (r.failed) toastError(`${r.failed} queued change${r.failed === 1 ? "" : "s"} failed — still queued`);
    };
    run();
    window.addEventListener("online", run);
    return () => { live = false; window.removeEventListener("online", run); };
  }, []);

  return null;
}
