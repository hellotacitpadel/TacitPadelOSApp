import { Icon } from "./dashboard-shell";

interface ModulePageProps {
  title: string;
  subtitle: string;
  icon?: string;
  emptyText?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}

export default function ModulePage({
  title,
  subtitle,
  icon = "home",
  emptyText,
  action,
  children,
}: ModulePageProps) {
  return (
    <div>
      {/* Module header */}
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h3 className="font-heading text-2xl text-brand-navy">{title}</h3>
          <p className="font-body text-brand-grey mt-1">{subtitle}</p>
        </div>
        {action}
      </div>

      {children ?? (
        <div className="bg-white rounded-2xl border border-brand-grey/10 p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-brand-off-white flex items-center justify-center mx-auto mb-4">
            <Icon name={icon} className="w-8 h-8 text-brand-grey/40" />
          </div>
          <p className="font-body text-brand-grey">
            {emptyText ?? "Nothing here yet."}
          </p>
        </div>
      )}
    </div>
  );
}
