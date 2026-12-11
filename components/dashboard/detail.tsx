import Link from "next/link";

export const statusColors: Record<string, string> = {
  active: "bg-brand-green/10 text-brand-green",
  confirmed: "bg-brand-green/10 text-brand-green",
  inbox: "bg-brand-grey/10 text-brand-grey",
  prospect: "bg-brand-navy/10 text-brand-navy",
  dormant: "bg-brand-grey/10 text-brand-grey",
  alumni: "bg-brand-navy/10 text-brand-navy",
  revisit: "bg-brand-yellow/20 text-brand-burgundy",
  rearrange: "bg-brand-yellow/20 text-brand-burgundy",
  pending: "bg-brand-yellow/20 text-brand-burgundy",
  payment_processing: "bg-brand-navy/10 text-brand-navy",
  blocked: "bg-red-500/10 text-red-600",
  cancelled: "bg-red-500/10 text-red-600",
  late_cancellation: "bg-red-500/10 text-red-600",
  no_show: "bg-red-500/10 text-red-600",
  archived: "bg-brand-grey/10 text-brand-grey/60",
  draft: "bg-brand-grey/10 text-brand-grey/60",
  previous: "bg-brand-grey/10 text-brand-grey",
  proposed: "bg-brand-yellow/20 text-brand-burgundy",
  paid: "bg-brand-green/10 text-brand-green",
  reconciled: "bg-brand-navy/10 text-brand-navy",
  unpaid: "bg-red-500/10 text-red-600",
  deferred: "bg-brand-yellow/20 text-brand-burgundy",
  sent: "bg-brand-navy/10 text-brand-navy",
  // task statuses
  not_started: "bg-brand-grey/10 text-brand-grey",
  parked: "bg-brand-grey/10 text-brand-grey/60",
  awaiting: "bg-brand-yellow/20 text-brand-burgundy",
  paused: "bg-brand-yellow/20 text-brand-burgundy",
  in_progress: "bg-brand-navy/10 text-brand-navy",
  review: "bg-brand-navy/10 text-brand-navy",
  done: "bg-brand-green/10 text-brand-green",
  failed: "bg-red-500/10 text-red-600",
};

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="font-body text-sm text-brand-burgundy flex items-center gap-1 mb-3"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 6l-6 6 6 6" />
      </svg>
      {children}
    </Link>
  );
}

export function StatusPill({ status }: { status: string | null }) {
  if (!status) return null;
  return (
    <span className={`font-body text-[11px] px-2.5 py-1 rounded-full capitalize ${statusColors[status] ?? statusColors.archived}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function Card({
  title,
  children,
  collapsible = false,
}: {
  title: string;
  children: React.ReactNode;
  collapsible?: boolean;
}) {
  const body = (
    <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden divide-y divide-brand-grey/10">
      {children}
    </div>
  );
  if (collapsible) {
    return (
      <details open className="group/card">
        <summary
          className="px-2 py-1.5 font-body text-xs font-semibold text-brand-grey uppercase tracking-wide
            flex items-center gap-1.5 cursor-pointer select-none list-none
            [&::-webkit-details-marker]:hidden active:opacity-60"
        >
          <svg
            width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
            className="transition-transform duration-200 group-open/card:rotate-90"
          >
            <path d="M9 6l6 6-6 6" />
          </svg>
          {title}
        </summary>
        {body}
      </details>
    );
  }
  return (
    <div>
      <p className="px-2 py-1.5 font-body text-xs font-semibold text-brand-grey uppercase tracking-wide">
        {title}
      </p>
      {body}
    </div>
  );
}

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-4 sm:px-5 py-3 flex items-baseline gap-4">
      <span className="w-32 shrink-0 font-body text-xs font-medium text-brand-grey uppercase tracking-wide">
        {label}
      </span>
      <span className="font-body text-sm text-brand-navy min-w-0 break-words">
        {children}
      </span>
    </div>
  );
}

export function ListRow({
  href,
  icon,
  title,
  sub,
  right,
}: {
  href?: string;
  icon?: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  right?: React.ReactNode;
}) {
  const inner = (
    <>
      {icon}
      <div className="min-w-0 flex-1">
        <p className="font-body text-sm text-brand-navy truncate">{title}</p>
        {sub && <p className="font-body text-xs text-brand-grey truncate">{sub}</p>}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {right}
        {href && (
          <svg className="text-brand-grey/40" width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6l6 6-6 6" />
          </svg>
        )}
      </div>
    </>
  );
  return href ? (
    <Link href={href} className="px-4 sm:px-5 py-3 flex items-center gap-3 active:bg-brand-off-white transition-colors">
      {inner}
    </Link>
  ) : (
    <div className="px-4 sm:px-5 py-3 flex items-center gap-3">{inner}</div>
  );
}
