"use server";

import { revalidatePath } from "next/cache";
import { createClient as createServiceClient } from "@supabase/supabase-js";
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Add an email to the signup whitelist — and retro-fix any account
// that already signed up and is stuck on 'customer'.
export async function addAllowedEmail(email: string, role: string, note?: string) {
  const { supabase, user } = await requireRole("admin");

  const clean = email.trim().toLowerCase();
  if (!EMAIL_RE.test(clean)) return { error: "Not a valid email." };
  if (!(VALID_ROLES as readonly string[]).includes(role)) return { error: "Bad role." };

  const { error } = await supabase
    .from("allowed_emails")
    .upsert(
      { email: clean, role, note: note?.trim() || null, invited_by: user.id },
      { onConflict: "email" }
    );
  if (error) return { error: error.message };

  // Retroactive grant: find an existing auth user with this email
  const service = createServiceClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } }
  );
  const { data: authData } = await service.auth.admin.listUsers({ perPage: 1000 });
  const authUser = (authData?.users ?? []).find(
    (u) => u.email?.toLowerCase() === clean
  );
  if (authUser) {
    const { data: existing } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", authUser.id);
    const roles = (existing ?? []).map((r) => r.role);
    if (!roles.includes(role)) {
      await supabase
        .from("user_roles")
        .insert({ user_id: authUser.id, role, assigned_by: user.id });
    }
  }

  revalidatePath("/admin-panel/users");
  return { ok: true };
}

export async function removeAllowedEmail(email: string) {
  const { supabase } = await requireRole("admin");
  const { error } = await supabase
    .from("allowed_emails")
    .delete()
    .eq("email", email);
  if (error) return { error: error.message };
  revalidatePath("/admin-panel/users");
  return { ok: true };
}
