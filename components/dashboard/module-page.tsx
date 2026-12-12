import { Icon } from "./dashboard-shell";
import CollapsingHeader from "@/components/ui/collapsing-header";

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
      {/* Module header — large title collapses into the top bar on scroll */}
      <CollapsingHeader title={title} subtitle={subtitle} action={action} />

      {children ?? (
        <div className="bg-white rounded-2xl border border-brand-grey/10 p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-brand-off-white flex items-center justify-center mx-auto mb-4">
            <Icon name={icon} className="w-8 h-8 text-brand-grey/40" />
          </div>
          <p className="font-body text-brand-grey">
            {emptyText ?? "Nothing here yet."}
          </p>
          {action && (
            <div className="mt-6 flex justify-center">{action}</div>
          )}
        </div>
      )}
    </div>
  );
}
