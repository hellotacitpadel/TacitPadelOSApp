import { getDashboardContext } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

export default async function ProfileSettingsPage() {
  const { user, roles } = await getDashboardContext();

  const fields = [
    { label: "Name", value: [user.user_metadata?.first_name, user.user_metadata?.last_name].filter(Boolean).join(" ") || "—" },
    { label: "Email", value: user.email ?? "—" },
    { label: "Phone", value: user.user_metadata?.phone ?? "—" },
    { label: "Role", value: roles.map((r) => r.charAt(0).toUpperCase() + r.slice(1)).join(", ") || "—" },
  ];

  return (
    <ModulePage
      title="Profile"
      subtitle="Your account details."
      icon="person"
    >
      <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
        <div className="divide-y divide-brand-grey/10">
          {fields.map((f) => (
            <div key={f.label} className="px-6 py-4 flex items-center gap-4">
              <span className="font-body text-brand-grey text-sm w-24 shrink-0">
                {f.label}
              </span>
              <span className="font-body text-brand-navy truncate">{f.value}</span>
            </div>
          ))}
        </div>
      </div>
    </ModulePage>
  );
}
