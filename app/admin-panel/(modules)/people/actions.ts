"use server";

import { requireRole } from "@/lib/dashboard";
import type { AuditFeed } from "@/components/dashboard/lazy-audit-log";

export async function getPersonAudit(): Promise<AuditFeed> {
  const { supabase } = await requireRole("staff");
  const { data: auditAll } = await supabase
    .from("person_audit")
    .select("id, person_id, actor, action, changes, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = auditAll ?? [];
  const personIds = [...new Set(rows.map((a) => a.person_id))];
  const actorIds = [...new Set(rows.map((a) => a.actor).filter(Boolean))] as string[];
  const [{ data: ppl }, { data: actorPeople }] = await Promise.all([
    personIds.length
      ? supabase.from("people").select("id, first_name, last_name").in("id", personIds)
      : Promise.resolve({ data: [] as { id: string; first_name: string | null; last_name: string | null }[] }),
    actorIds.length
      ? supabase.from("people").select("auth_user_id, first_name, last_name").in("auth_user_id", actorIds)
      : Promise.resolve({ data: [] as { auth_user_id: string | null; first_name: string | null; last_name: string | null }[] }),
  ]);
  const nameById = new Map(
    (ppl ?? []).map((p) => [p.id, [p.first_name, p.last_name].filter(Boolean).join(" ").trim()])
  );
  const actors: Record<string, string> = {};
  for (const p of actorPeople ?? []) {
    const n = [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
    if (p.auth_user_id && n) actors[p.auth_user_id] = n;
  }
  return {
    items: rows.map((a) => ({
      ...a,
      changes: a.changes as Record<string, unknown> | null,
      link: nameById.get(a.person_id)
        ? { href: `/admin-panel/people/${a.person_id}`, title: nameById.get(a.person_id)! }
        : null,
    })),
    actors,
  };
}
