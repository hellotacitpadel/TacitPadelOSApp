"use client";

// Offline mutation queue — serializable intents stored in localStorage,
// replayed in order when connectivity returns.
import { createSale, deleteSale } from "@/app/admin-panel/(modules)/sales/actions";
import { deleteEvent, updateEvent } from "@/app/admin-panel/(modules)/events/actions";

export interface OfflineJob {
  t: "createSale" | "deleteSale" | "deleteEvent" | "updateEvent";
  p: any;
  at: number;
}

const KEY = "offline-mutation-queue";

export function queueLength(): number {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as OfflineJob[]).length;
  } catch {
    return 0;
  }
}

export function listJobs(): OfflineJob[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}

export function removeJobAt(i: number) {
  const q = listJobs();
  const [job] = q.splice(i, 1);
  writeQueue(q);
  return job;
}

export function jobLabel(j: OfflineJob): string {
  switch (j.t) {
    case "createSale": return "New sale";
    case "deleteSale": return "Delete sale";
    case "deleteEvent": return "Delete event";
    case "updateEvent": return "Update event";
    default: return j.t;
  }
}

// Directories listen for this to un-hide rows whose queued delete was cancelled.
export const QUEUE_CHANGED = "tp-offline-queue-changed";
export function notifyQueueChanged() {
  window.dispatchEvent(new CustomEvent(QUEUE_CHANGED));
}

export function enqueue(t: OfflineJob["t"], p: any): number {
  let q: OfflineJob[] = [];
  try { q = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch {}
  q.push({ t, p, at: Date.now() });
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch {}
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(QUEUE_CHANGED));
  return q.length;
}

function writeQueue(q: OfflineJob[]) {
  try { localStorage.setItem(KEY, JSON.stringify(q)); } catch {}
  notifyQueueChanged();
}

// IDs with a pending queued delete — directories hide these rows so a
// queued delete doesn't leave a "ghost" entry visible until sync.
export function queuedDeletedIds(t: "deleteSale" | "deleteEvent"): Set<string> {
  const out = new Set<string>();
  try {
    const q = JSON.parse(localStorage.getItem(KEY) ?? "[]") as OfflineJob[];
    for (const j of q) if (j.t === t && typeof j.p === "string") out.add(j.p);
  } catch {}
  return out;
}

async function run(job: OfflineJob): Promise<{ error?: string }> {
  try {
    switch (job.t) {
      case "createSale": return await createSale(job.p);
      case "deleteSale": return await deleteSale(job.p);
      case "deleteEvent": return await deleteEvent(job.p);
      case "updateEvent": {
        const { id, ...fields } = job.p;
        return await updateEvent(id, fields);
      }
    }
  } catch (e) {
    return { error: String(e) };
  }
  return { error: "unknown job" };
}

function isNetworkish(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  // Thrown fetch failures: TypeError "Failed to fetch" (Chrome/Safari),
  // "NetworkError" (Firefox), "Load failed" (Safari), "fetch failed" (Node).
  return /failed to fetch|networkerror|load failed|fetch failed|network request|econn|etimedout|enotfound/i.test(msg);
}

function offline(): boolean {
  return typeof navigator !== "undefined" && !navigator.onLine;
}

// Call a mutation; if offline — OR the call fails with a transport-level
// error (wifi→data handoff, captive portal) — queue it for replay instead.
export async function callOrQueue(
  t: OfflineJob["t"],
  p: any,
  fn: () => Promise<{ error?: string }>
): Promise<{ error?: string; queued?: boolean }> {
  if (offline()) {
    enqueue(t, p);
    return { queued: true };
  }
  try {
    return await fn();
  } catch (e) {
    // createSale isn't idempotent — only queue it on a certain offline state,
    // never on a transport throw (the request may have landed server-side).
    if (offline() || (isNetworkish(e) && t !== "createSale")) {
      enqueue(t, p);
      return { queued: true };
    }
    return { error: String(e) };
  }
}

let draining = false;

// Returns {done, failed} — failed jobs are kept in the queue.
export async function drainQueue(): Promise<{ done: number; failed: number }> {
  if (draining) return { done: 0, failed: 0 };
  draining = true;
  let done = 0, failed = 0;
  try {
    let q: OfflineJob[] = [];
    try { q = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch {}
    const keep: OfflineJob[] = [];
    for (const job of q) {
      if (!navigator.onLine) { keep.push(job, ...q.slice(q.indexOf(job) + 1)); break; }
      const r = await run(job);
      if (r?.error) { keep.push(job); failed++; }
      else done++;
    }
    writeQueue(keep);
  } finally {
    draining = false;
  }
  return { done, failed };
}
