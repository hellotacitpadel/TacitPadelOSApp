export default function PageSkeleton({ stats = false, label = "Loading" }: { stats?: boolean; label?: string }) {
  return (
    <div className="space-y-6">
      <p className="sr-only" aria-live="polite">{label}…</p>
      <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-32 rounded-lg bg-brand-grey/15" />
        <div className="h-4 w-64 rounded bg-brand-grey/10" />
      </div>
      <div className="flex gap-2">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-9 w-24 shrink-0 rounded-full bg-brand-grey/10" />
        ))}
      </div>
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-brand-grey/10" />
          ))}
        </div>
      )}
      <div className="bg-white rounded-2xl border border-brand-grey/10 divide-y divide-brand-grey/10 overflow-hidden">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="px-4 sm:px-6 py-3.5 flex items-center gap-3">
            <div className="w-6 h-6 rounded bg-brand-grey/15 shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-4 w-2/3 max-w-xs rounded bg-brand-grey/15" />
              <div className="h-3 w-1/3 max-w-[10rem] rounded bg-brand-grey/10" />
            </div>
            <div className="h-6 w-20 rounded-full bg-brand-grey/10 shrink-0" />
            <div className="h-4 w-16 rounded bg-brand-grey/10 shrink-0 hidden sm:block" />
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}
