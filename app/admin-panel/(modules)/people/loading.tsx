export default function PeopleLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-28 rounded-lg bg-brand-grey/15" />
        <div className="h-4 w-56 rounded bg-brand-grey/10" />
      </div>
      <div className="h-9 w-48 rounded-full bg-brand-grey/15" />
      <div className="h-11 rounded-xl bg-brand-grey/10" />
      <div className="flex gap-2">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-9 w-20 shrink-0 rounded-full bg-brand-grey/10" />
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-brand-grey/10 divide-y divide-brand-grey/10 overflow-hidden">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="px-4 sm:px-6 py-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-brand-grey/15 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 rounded bg-brand-grey/15" />
              <div className="h-3 w-56 rounded bg-brand-grey/10" />
            </div>
            <div className="h-6 w-14 rounded-full bg-brand-grey/10" />
          </div>
        ))}
      </div>
    </div>
  );
}
