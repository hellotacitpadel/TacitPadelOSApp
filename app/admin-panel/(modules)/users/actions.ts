"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dashboard";

const VALID_ROLES = ["customer", "staff", "supervisor", "admin"] as const;

export async function setUserRoles(userId: string, roles: string[]) {
  const { supabase, user } = await requireRole("admin");

  const next = [...new Set(roles.filter((r) => (VALID_ROLES as readonly string[]).includes(r)))];
  if (!next.length) return { error: "User must have at least one role." };
  // Lockout guard: you can't strip your own admin role
  if (userId === user.id && !next.includes("admin")) {
    return { error: "You can't remove your own admin role." };
  }

  const { error: delError } = await supabase
    .from("user_roles")
    .delete()
    .eq("user_id", userId);
  if (delError) return { error: delError.message };

  const { error: insError } = await supabase
    .from("user_roles")
    .insert(next.map((role) => ({ user_id: userId, role, assigned_by: user.id })));
  if (insError) return { error: insError.message };

  revalidatePath("/admin-panel/users");
  return { ok: true };
}
