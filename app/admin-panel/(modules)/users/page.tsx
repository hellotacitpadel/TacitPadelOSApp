import Link from "next/link";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { requireRole } from "@/lib/dashboard";
import ModulePage from "@/components/dashboard/module-page";
import UsersFilters from "@/components/dashboard/users-filters";
import UsersDirectory, {
  type AccountUser,
} from "@/components/dashboard/users-directory";
import WhitelistManager from "@/components/dashboard/whitelist-manager";

const ROLES_ORDER = ["admin", "supervisor", "staff", "customer"];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
}

export default async function UsersPage(
  props: {
    searchParams: Promise<{ q?: string; role?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const { supabase, user } = await requireRole("admin");

  const q = (searchParams.q ?? "").replace(/[(),'";\\%_""]/g, "").trim();
  const role = searchParams.role ?? "";

  // auth.users listing requires the admin API — service client, server-side only
  const service = createServiceClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } }
  );

  const [
    { data: authData },
    { data: roleRows },
    { data: mfaRows },
    { data: people },
    { data: profiles },
    { data: whitelist },
  ] = await Promise.all([
    service.auth.admin.listUsers({ perPage: 1000 }),
    supabase.from("user_roles").select("user_id, role"),
    supabase.rpc("mfa_user_status"),
    supabase.from("people").select("id, first_name, last_name, auth_user_id").not("auth_user_id", "is", null),
    supabase.from("employee_profiles").select("person_id, people(id, first_name, last_name, auth_user_id)"),
    supabase
      .from("allowed_emails")
      .select("email, role, note, created_at, expires_at, consumed_at, revoked_at, token_hash")
      .order("email"),
  ]);

  const rolesByUser = new Map<string, string[]>();
  for (const r of roleRows ?? []) {
    rolesByUser.set(r.user_id, [...(rolesByUser.get(r.user_id) ?? []), r.role]);
  }
  const personByAuth = new Map(
    (people ?? []).map((p) => [p.auth_user_id, p])
  );

  const mfaByUser = new Map(
    (mfaRows ?? []).map((r: { user_id: string; last_verified_at: string | null }) => [
      r.user_id,
      r.last_verified_at,
    ])
  );

  const users: AccountUser[] = (authData?.users ?? [])
    .map((u) => {
      const person = personByAuth.get(u.id);
      // "Last sign-in" = last completed login: for MFA users the password
      // step alone doesn't grant access, so take the verified challenge time.
      const mfaVerified = mfaByUser.get(u.id);
      const lastSignIn = [u.last_sign_in_at, mfaVerified]
        .filter((v): v is string => Boolean(v))
        .sort()
        .at(-1) ?? null;
      const mfaEnabled = mfaByUser.has(u.id);
      return {
        id: u.id,
        email: u.email ?? "",
        last_sign_in_at: lastSignIn,
        created_at: u.created_at,
        roles: rolesByUser.get(u.id) ?? ["customer"],
        mfa_enabled: mfaEnabled,
        person_id: person?.id ?? null,
        person_name: person
          ? [person.first_name, person.last_name].filter(Boolean).join(" ")
          : null,
      };
    })
    .sort((a, b) => a.email.localeCompare(b.email));

  // Team members (employee profiles) whose person has no account — invite candidates
  const noAccount = (profiles ?? []).flatMap((p) => {
    const person = p.people as { id: string; first_name: string | null; last_name: string | null; auth_user_id: string | null } | { id: string; first_name: string | null; last_name: string | null; auth_user_id: string | null }[] | null;
    const arr = Array.isArray(person) ? person : person ? [person] : [];
    return arr.filter((x) => !x.auth_user_id);
  });

  const counts = [
    { value: "all", label: "All", count: users.length },
    ...ROLES_ORDER.map((r) => ({
      value: r,
      label: r,
      count: users.filter((u) => u.roles.includes(r)).length,
    })),
  ];

  // ---- Filters ----
  let rows = users;
  if (role) rows = rows.filter((u) => u.roles.includes(role));
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    rows = rows.filter((u) =>
      words.every((w) =>
        [u.person_name, u.email].filter(Boolean).join(" ").toLowerCase().includes(w)
      )
    );
  }
  const noAccountFiltered = q
    ? noAccount.filter((p) =>
        q.toLowerCase().split(/\s+/).every((w) =>
          [p.first_name, p.last_name].filter(Boolean).join(" ").toLowerCase().includes(w)
        )
      )
    : noAccount;

  return (
    <ModulePage
      title="Users & Roles"
      subtitle="Accounts, permission levels, and person-record links."
      icon="shield"
      emptyText="No accounts yet."
    >
      <div className="space-y-5">
        <UsersFilters role={role} q={q} counts={counts} />

        <WhitelistManager entries={whitelist ?? []} />

        {rows.length > 0 ? (
          <UsersDirectory users={rows} selfId={user.id} />
        ) : (
          <div className="bg-white rounded-2xl border border-brand-grey/10 p-10 text-center">
            <p className="font-body text-brand-grey text-sm">
              No accounts match
              {q && <span className="font-medium text-brand-navy"> “{q}”</span>}
              {role && <span> in {role}</span>}
            </p>
          </div>
        )}

        {noAccountFiltered.length > 0 && (
          <div>
            <p className="font-body text-xs font-semibold text-brand-grey uppercase tracking-wide px-2 pb-1.5">
              Team without accounts · {noAccountFiltered.length}
            </p>
            <div className="bg-white rounded-2xl border border-brand-grey/10 overflow-hidden divide-y divide-brand-grey/10">
              {noAccountFiltered.map((p) => {
                const name = [p.first_name, p.last_name].filter(Boolean).join(" ");
                return (
                  <Link
                    key={p.id}
                    href={`/admin-panel/people/${p.id}`}
                    className="px-4 sm:px-5 py-3 flex items-center gap-3 active:bg-brand-off-white transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center
                      font-body text-[12px] font-semibold bg-brand-grey/10 text-brand-grey">
                      {initials(name)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-body text-brand-navy font-medium truncate">{name}</p>
                      <p className="font-body text-brand-grey text-[13px] truncate">
                        Employee profile exists · no sign-in yet
                      </p>
                    </div>
                    <svg className="text-brand-grey/40 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 6l6 6-6 6" />
                    </svg>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </ModulePage>
  );
}
