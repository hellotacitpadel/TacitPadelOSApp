"use server";

import { requireRole } from "@/lib/dashboard";
import type { AuditFeed } from "@/components/dashboard/lazy-audit-log";

export async function getLedgerAudit(): Promise<AuditFeed> {
  const { supabase } = await requireRole("staff");
  const { data: auditAll } = await supabase
    .from("ledger_audit")
    .select("id, ledger_id, actor, action, changes, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = auditAll ?? [];
  const ledgerIds = [...new Set(rows.map((a) => a.ledger_id))];
  const actorIds = [...new Set(rows.map((a) => a.actor).filter(Boolean))] as string[];
  const [{ data: entries }, { data: actorPeople }] = await Promise.all([
    ledgerIds.length
      ? supabase.from("ledger").select("id, item").in("id", ledgerIds)
      : Promise.resolve({ data: [] as { id: string; item: string | null }[] }),
    actorIds.length
      ? supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
      : Promise.resolve({ data: [] as { auth_user_id: string | null; first_name: string | null; last_name: string | null }[] }),
  ]);
  const itemById = new Map((entries ?? []).map((e) => [e.id, e.item]));
  const actors: Record<string, string> = {};
  for (const p of actorPeople ?? []) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (p.auth_user_id && n) actors[p.auth_user_id] = n;
  }
  return {
    items: rows.map((a) => ({
      ...a,
      changes: a.changes as Record<string, unknown> | null,
      link: itemById.has(a.ledger_id)
        ? { href: `/admin-panel/ledger/${a.ledger_id}`, title: itemById.get(a.ledger_id)! }
        : null,
    })),
    actors,
  };
}
