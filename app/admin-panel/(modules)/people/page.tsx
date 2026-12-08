import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";

function personStatusColor(status: string) {
  switch (status) {
    case "member":
      return "bg-brand-green/10 text-brand-green";
    case "inbox":
      return "bg-brand-yellow/20 text-brand-yellow-dark";
    case "lead":
      return "bg-brand-navy/10 text-brand-navy";
    case "archived":
      return "bg-brand-grey/20 text-brand-grey";
    default:
      return "bg-brand-grey/20 text-brand-grey";
  }
}

export default async function PeoplePage() {
  const { supabase } = await requireRole("staff");

  const { data: people } = await supabase
    .from("people")
    .select("id, first_name, last_name, email, phone, status, coach_level, auth_user_id")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <ModulePage
      title="People"
      subtitle="Players, coaches, and staff directory."
      icon="people"
      emptyText="No people yet. Add your first person to build the directory."
    >
      {people && people.length > 0 ? (
        <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden">
          <div className="divide-y divide-brand-grey/10">
            {people.map((person) => (
              <div key={person.id} className="px-6 py-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-brand-burgundy/10 flex items-center justify-center shrink-0">
                  <span className="font-heading text-sm text-brand-burgundy">
                    {(person.first_name?.[0] ?? "?").toUpperCase()}
                    {(person.last_name?.[0] ?? "").toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-brand-navy font-medium truncate">
                    {person.first_name} {person.last_name}
                  </p>
                  <p className="font-body text-brand-grey text-sm truncate">
                    {[person.email, person.phone].filter(Boolean).join(" · ") ||
                      "No contact info"}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!person.auth_user_id && (
                    <span className="font-body text-xs px-2.5 py-1 rounded-full bg-brand-grey/10 text-brand-grey">
                      no account
                    </span>
                  )}
                  <span
                    className={`font-body text-xs px-2.5 py-1 rounded-full ${personStatusColor(
                      person.status
                    )}`}
                  >
                    {person.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : undefined}
    </ModulePage>
  );
}
