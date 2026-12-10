"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  setConversationStatus,
  setAssignee,
  setFollowUp as setFollowUpAction,
} from "@/app/admin-panel/(modules)/crm/actions";

export interface AssigneeOption {
  id: string;
  name: string;
}

const STATUSES = ["open", "pending", "resolved"] as const;

const statusColors: Record<string, string> = {
  open: "bg-brand-green text-brand-off-white",
  pending: "bg-brand-yellow text-brand-navy",
  resolved: "bg-brand-grey text-brand-off-white",
};

export default function CrmControls({
  conversationId,
  status,
  assigneeId,
  followUpAt,
  staff,
}: {
  conversationId: string;
  status: string;
  assigneeId: string | null;
  followUpAt: string | null;
  staff: AssigneeOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [followUp, setFollowUp] = useState(
    followUpAt ? new Date(followUpAt).toISOString().slice(0, 10) : ""
  );

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* status pills */}
      <div className="flex gap-1.5">
        {STATUSES.map((s) => {
          const active = s === status;
          return (
            <button
              key={s}
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await setConversationStatus(conversationId, s);
                  router.refresh();
                })
              }
              className={`px-3.5 py-1.5 rounded-full font-body text-[12px] capitalize
                border transition-all active:scale-95 disabled:opacity-50
                ${active
                  ? statusColors[s] + " border-transparent font-medium"
                  : "bg-white text-brand-navy/70 border-brand-grey/15 hover:border-brand-burgundy/40"
                }`}
            >
              {s}
            </button>
          );
        })}
      </div>

      {/* assignee */}
      <select
        value={assigneeId ?? ""}
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            await setAssignee(conversationId, e.target.value || null);
            router.refresh();
          })
        }
        className="px-3 py-1.5 rounded-full bg-white border border-brand-grey/15
          font-body text-[12px] text-brand-navy capitalize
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

      {/* follow-up */}
      <input
        type="date"
        value={followUp}
        disabled={pending}
        onChange={(e) => {
          setFollowUp(e.target.value);
          start(async () => {
            await setFollowUpAction(conversationId, e.target.value || null);
          });
        }}
        className="px-3 py-1.5 rounded-full bg-white border border-brand-grey/15
          font-body text-[12px] text-brand-navy
          focus:outline-none focus:ring-2 focus:ring-brand-burgundy/30
          disabled:opacity-50"
        title="Follow-up date"
      />
    </div>
  );
}
