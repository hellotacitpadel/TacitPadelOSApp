"use client";

import AuthShell from "@/components/auth/auth-shell";
import LoginForm from "@/components/auth/login-form";

export default function LoginPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to the admin panel">
      <LoginForm />
    </AuthShell>
  );
}
