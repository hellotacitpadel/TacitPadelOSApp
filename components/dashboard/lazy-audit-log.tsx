"use client";

import { useEffect, useState } from "react";
import EventActivityList, { type AuditEntry } from "./event-activity";

/** Serializable audit feed returned by each module's get*Audit server action. */
export interface AuditFeed {
  items: AuditEntry[];
  actors: Record<string, string>;
}

/** Fetches the audit feed on mount — the Audit Log tab only mounts when opened,
 *  so the audit queries never run for users who stay on Records/Analytics. */
export default function LazyAuditLog({
  load,
  fieldLabels,
}: {
  load: () => Promise<AuditFeed>;
  fieldLabels?: Record<string, string>;
}) {
  const [feed, setFeed] = useState<AuditFeed | null>(null);

  useEffect(() => {
    let live = true;
    load()
      .then((f) => { if (live) setFeed(f); })
      .catch(() => { if (live) setFeed({ items: [], actors: {} }); });
    return () => { live = false; };
  }, [load]);

  if (!feed) {
    return (
      <div className="bg-white rounded-2xl border border-brand-grey/10 p-5 space-y-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex gap-3 animate-pulse">
            <div className="h-7 w-7 shrink-0 rounded-full bg-brand-grey/10" />
            <div className="flex-1 space-y-1.5 py-1">
              <div className="h-3 w-2/3 rounded bg-brand-grey/10" />
              <div className="h-2.5 w-1/3 rounded bg-brand-grey/[0.07]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!feed.items.length) {
    return (
      <p className="font-body text-sm text-brand-grey text-center py-10">
        No activity yet.
      </p>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
      <EventActivityList
        items={feed.items}
        actorName={new Map(Object.entries(feed.actors))}
        fieldLabels={fieldLabels}
      />
    </div>
  );
}
