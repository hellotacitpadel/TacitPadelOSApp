"use server";

import { createHash, randomBytes } from "crypto";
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
const INVITE_TTL_DAYS = 7;

function mintInvite() {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 86400_000).toISOString(),
  };
}

// Deliver the invite link via Resend — returns true on success.
async function sendInviteEmail(to: string, link: string, role: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;
  if (!key || !from) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to,
      subject: "You're invited to the Tacit Padel Admin Panel",
      html: `<div style="font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #E8E8E8">
  <div style="background:#531D26;padding:28px 24px;text-align:center">
    <img src="https://dsulhuahlniqqbmlsqpf.supabase.co/storage/v1/object/public/assets/tacit-padel-logo.png" alt="Tacit Padel" width="160" style="display:block;margin:0 auto;width:160px;max-width:60%" />
  </div>
  <div style="padding:36px 32px">
    <h1 style="margin:0 0 12px;font-size:22px;color:#14203E">You're invited</h1>
    <p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#4A4A4A">
      An administrator invited you to the Tacit Padel Admin Panel as <strong style="text-transform:capitalize">${role}</strong>.
      This link works once and expires in 7 days.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:24px">
      <tr><td align="center" style="background:#531D26;border-radius:999px">
        <a href="${link}" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:600;color:#F4F4F4;text-decoration:none">Accept invite</a>
      </td></tr>
    </table>
  </div>
</div>`,
    }),
  }).catch(() => null);
  return res?.ok === true;
}

// Add an email to the signup whitelist with a one-time invite link —
// and retro-fix any account that already signed up as 'customer'.
// Returns the invite link once; only the token hash is stored.
export async function addAllowedEmail(email: string, role: string, note?: string) {
  const { supabase, user } = await requireRole("admin");

  const clean = email.trim().toLowerCase();
  if (!EMAIL_RE.test(clean)) return { error: "Not a valid email." };
  if (!(VALID_ROLES as readonly string[]).includes(role)) return { error: "Bad role." };

  const { token, tokenHash, expiresAt } = mintInvite();
  const { error } = await supabase
    .from("allowed_emails")
    .upsert(
      {
        email: clean,
        role,
        note: note?.trim() || null,
        invited_by: user.id,
        token_hash: tokenHash,
        expires_at: expiresAt,
        consumed_at: null,
        revoked_at: null,
      },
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

  const link = `/admin-panel/signup?invite=${token}`;
  const emailed = await sendInviteEmail(
    clean,
    `${process.env.APP_URL}${link}`,
    role
  );

  revalidatePath("/admin-panel/users");
  return { ok: true, link, emailed };
}

// Issue a fresh link for an existing entry — invalidates the previous
// token and un-consumes/un-revokes the row.
export async function regenerateInvite(email: string) {
  const { supabase } = await requireRole("admin");

  const { token, tokenHash, expiresAt } = mintInvite();
  const { data: row, error } = await supabase
    .from("allowed_emails")
    .update({
      token_hash: tokenHash,
      expires_at: expiresAt,
      consumed_at: null,
      revoked_at: null,
    })
    .eq("email", email)
    .select("role")
    .single();
  if (error) return { error: error.message };

  const link = `/admin-panel/signup?invite=${token}`;
  const emailed = await sendInviteEmail(
    email,
    `${process.env.APP_URL}${link}`,
    row?.role ?? "staff"
  );

  revalidatePath("/admin-panel/users");
  return { ok: true, link, emailed };
}

// Clear a user's TOTP factors (lost device / lockout). Their next
// sign-in is routed back through enrollment by the proxy.
export async function resetUserMfa(userId: string) {
  await requireRole("admin");

  const service = createServiceClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } }
  );
  const { data, error } = await service.auth.admin.mfa.listFactors({ userId });
  if (error) return { error: error.message };

  for (const f of data?.factors ?? []) {
    const { error: delErr } = await service.auth.admin.mfa.deleteFactor({
      userId,
      id: f.id,
    });
    if (delErr) return { error: delErr.message };
  }

  revalidatePath("/admin-panel/users");
  return { ok: true };
}

export async function revokeInvite(email: string) {
  const { supabase } = await requireRole("admin");
  const { error } = await supabase
    .from("allowed_emails")
    .update({ revoked_at: new Date().toISOString() })
    .eq("email", email)
    .is("consumed_at", null);
  if (error) return { error: error.message };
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
