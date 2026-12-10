"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignOutButton({
  label = "Sign Out",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  const router = useRouter();
  const supabase = createClient();

  return (
    <button
      onClick={async () => {
        await supabase.auth.signOut();
        router.push("/admin-panel");
        router.refresh();
      }}
      className={className}
    >
      {label}
    </button>
  );
}
