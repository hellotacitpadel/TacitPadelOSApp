"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  setTaskStatus,
  takeTask,
  assignTask,
} from "@/app/admin-panel/(modules)/tasks/actions";

const CLOSED = ["done", "cancelled", "failed"];

// contextual pipeline actions per current status
const NEXT: Record<string, { status: string; label: string; tone: string }[]> = {
  inbox: [
    { status: "in_progress", label: "Start", tone: "primary" },
    { status: "not_started", label: "To do", tone: "plain" },
    { status: "parked", label: "Park", tone: "plain" },
  ],
  not_started: [
    { status: "in_progress", label: "Start", tone: "primary" },
    { status: "parked", label: "Park", tone: "plain" },
  ],
  parked: [
    { status: "not_started", label: "Unpark", tone: "primary" },
    { status: "cancelled", label: "Cancel", tone: "danger" },
  ],
  awaiting: [
    { status: "in_progress", label: "Resume", tone: "primary" },
    { status: "cancelled", label: "Cancel", tone: "danger" },
  ],
  paused: [
    { status: "in_progress", label: "Resume", tone: "primary" },
    { status: "cancelled", label: "Cancel", tone: "danger" },
  ],
  in_progress: [
    { status: "review", label: "To review", tone: "primary" },
    { status: "done", label: "Done", tone: "success" },
    { status: "paused", label: "Pause", tone: "plain" },
    { status: "awaiting", label: "Awaiting", tone: "plain" },
  ],
  review: [
    { status: "done", label: "Done", tone: "success" },
    { status: "in_progress", label: "Back to work", tone: "plain" },
    { status: "failed", label: "Failed", tone: "danger" },
  ],
  done: [
    { status: "in_progress", label: "Reopen", tone: "plain" },
    { status: "failed", label: "Failed", tone: "danger" },
  ],
  cancelled: [{ status: "inbox", label: "Reopen", tone: "plain" }],
  failed: [
    { status: "in_progress", label: "Retry", tone: "primary" },
    { status: "cancelled", label: "Cancel", tone: "danger" },
  ],
};

const tones: Record<string, string> = {
  primary: "bg-brand-navy text-brand-off-white border-transparent",
  success: "bg-brand-green text-brand-off-white border-transparent",
  danger: "bg-white text-red-500 border-red-200 hover:border-red-400",
  plain: "bg-white text-brand-navy/70 border-brand-grey/15 hover:border-brand-burgundy/40",
};

export default function TaskControls({
  taskId,
  status,
  assigneeIds,
  myPersonId,
  staff,
}: {
  taskId: string;
  status: string;
  assigneeIds: string[];
  myPersonId: string | null;
  staff: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const actions = NEXT[status] ?? NEXT.inbox;
  const imAssigned = myPersonId ? assigneeIds.includes(myPersonId) : false;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {actions.map((a) => (
        <button
          key={a.status}
          disabled={pending}
          onClick={() =>
            start(async () => {
              await setTaskStatus(taskId, a.status);
              router.refresh();
            })
          }
          className={`px-3.5 py-1.5 rounded-full font-body text-[12px] capitalize
            border transition-all active:scale-95 disabled:opacity-50 ${tones[a.tone]}`}
        >
          {a.label}
        </button>
      ))}

      <div className="w-px h-5 bg-brand-grey/15 mx-1 hidden sm:block" />

      {!imAssigned && myPersonId && !CLOSED.includes(status) && (
        <button
          disabled={pending}
          onClick={() =>
            start(async () => {
              await takeTask(taskId);
              router.refresh();
            })
          }
          className="px-3.5 py-1.5 rounded-full font-body text-[12px]
            bg-brand-burgundy/10 text-brand-burgundy border border-transparent
            hover:bg-brand-burgundy/15 active:scale-95 transition-all disabled:opacity-50"
        >
          Take task
        </button>
      )}

      <select
        value={assigneeIds[0] ?? ""}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            await assignTask(taskId, e.target.value || null);
            router.refresh();
          })
        }
        className="px-3 py-1.5 rounded-full bg-white border border-brand-grey/15
          font-body text-[12px] text-brand-navy
          focus:outline-none focus:ring-2 focus:ring-brand-burgundy/30
          disabled:opacity-50 cursor-pointer"
      >
        <option value="">Unassigned</option>
        {staff.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </div>
  );
}
