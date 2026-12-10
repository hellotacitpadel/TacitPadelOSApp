import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export type Role = "customer" | "staff" | "supervisor" | "admin";

const ROLE_ORDER: Record<Role, number> = {
  customer: 0,
  staff: 1,
  supervisor: 2,
  admin: 3,
};

export interface DashboardContext {
  supabase: SupabaseClient;
  user: User;
  firstName: string;
  lastName: string;
  roles: string[];
  primaryRole: Role;
  hasStaffAccess: boolean;
}

export async function getDashboardContext(): Promise<DashboardContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/admin-panel/login");

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  const roles = (roleRows?.map((r) => r.role) as string[]) ?? [];
  const primaryRole: Role = roles.includes("admin")
    ? "admin"
    : roles.includes("supervisor")
    ? "supervisor"
    : roles.includes("staff")
    ? "staff"
    : "customer";

  return {
    supabase,
    user,
    firstName:
      (user.user_metadata?.first_name as string) ??
      user.email?.split("@")[0] ??
      "there",
    lastName: (user.user_metadata?.last_name as string) ?? "",
    roles,
    primaryRole,
    hasStaffAccess: roles.some((r) => r !== "customer"),
  };
}

// Guard: page requires at least `minRole` — otherwise bounce to denied screen
export async function requireRole(minRole: Role): Promise<DashboardContext> {
  const ctx = await getDashboardContext();
  const ok = ctx.roles.some(
    (r) => ROLE_ORDER[r as Role] >= ROLE_ORDER[minRole]
  );
  if (!ok) redirect("/admin-panel/denied");
  return ctx;
}
