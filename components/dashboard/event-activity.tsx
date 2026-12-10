import Link from "next/link";

const TZ = "Asia/Jakarta";
const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, day: "numeric", month: "short", year: "numeric",
});
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false,
});
const idr = (n: number) => `Rp ${(n * 1000).toLocaleString("id-ID")}`;

export const FIELD_LABELS: Record<string, string> = {
  title: "Event", status: "Status", event_type: "Type", product_code: "Product",
  scheduled_start: "Scheduled", scheduled_end: "End", court_name: "Court",
  facility: "Facility", capacity: "Capacity", parent_event_id: "Parent",
  financial_route: "Route", paid_to: "Paid to", payment_channel: "Channel",
  payment_verified_at: "Verified at", published_price_per_student_idr: "Price pp",
  clinic_level: "Level", clinic_format: "Format", player_academy_tier: "PA Tier",
  cancelled_by: "Cancelled by", cancellation_notes: "Cancel notes", notes: "Notes",
};

const auditValue = (col: string, v: unknown): string => {
  if (v === null || v === undefined || v === "") return "Empty";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return col === "published_price_per_student_idr" ? idr(v) : String(v);
  if (typeof v === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
      const d = new Date(v);
      return `${dateFmt.format(d)} ${timeFmt.format(d)}`;
    }
    return v.replace(/_/g, " ");
  }
  return String(v);
};

const REL_LABELS: Record<string, string> = {
  payment_verified_by: "payment verifier",
  responsible: "assignee",
  fao: "FAO",
};
const relLabel = (r: string) => REL_LABELS[r] ?? r.replace(/_/g, " ");

export interface AuditEntry {
  id: string;
  actor: string | null;
  action: string;
  changes: Record<string, unknown> | null;
  created_at: string;
  link?: { href: string; title: string } | null;
}

export default function EventActivityList({
  items,
  actorName,
}: {
  items: AuditEntry[];
  actorName: Map<string, string>;
}) {
  return (
    <div className="divide-y divide-brand-grey/10">
      {items.map((a) => {
        const who = (a.actor && actorName.get(a.actor)) || "Someone";
        const initial = who.trim()[0]?.toUpperCase() ?? "?";
        const ch = (a.changes ?? {}) as { relation?: string; op?: string; name?: string };
        const diffs = ch as Record<string, { old?: unknown; new?: unknown }>;
        const when = `${dateFmt.format(new Date(a.created_at))} · ${timeFmt.format(new Date(a.created_at))}`;
        return (
          <div key={a.id} className="px-4 sm:px-5 py-3 flex gap-3">
            <span className="mt-0.5 h-7 w-7 shrink-0 rounded-full bg-brand-navy/[0.07] text-brand-navy flex items-center justify-center font-body text-[11px] font-semibold">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-body text-[13px] text-brand-navy">
                <span className="font-semibold">{who}</span>
                {a.action === "relation" ? (
                  <>
                    {` ${ch.op ?? "changed"} ${relLabel(ch.relation ?? "relation")} `}
                    <span className="font-semibold">{ch.name ?? "—"}</span>
                    {a.link && " on "}
                  </>
                ) : (
                  a.action === "insert" ? " created " : " edited "
                )}
                {a.action !== "relation" && !a.link && "this record"}
                {a.link && (
                  <Link href={a.link.href} className="font-semibold text-brand-burgundy hover:underline underline-offset-2">
                    {a.link.title}
                  </Link>
                )}
              </p>
              {a.action === "update" && (
                <div className="mt-1 space-y-0.5">
                  {Object.entries(diffs).map(([col, d]) => (
                    <p key={col} className="font-body text-xs text-brand-navy/70">
                      <span className="font-medium">{FIELD_LABELS[col] ?? col.replace(/_/g, " ")}</span>
                      {" · "}
                      <span className="line-through opacity-60">{auditValue(col, d.old)}</span>
                      {" → "}
                      <span>{auditValue(col, d.new)}</span>
                    </p>
                  ))}
                </div>
              )}
              <p className="mt-1 font-body text-[11px] text-brand-navy/45">{when}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
