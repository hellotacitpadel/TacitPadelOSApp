import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function AdminPanelPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="min-h-[100dvh] bg-brand-burgundy flex flex-col sm:justify-center">
      {/* Hero group — visually centered */}
      <div className="flex-1 sm:flex-none flex flex-col items-center justify-center text-center px-6 pb-10 sm:pb-0">
        <Image
          src="/images/tacit-padel-logo.png"
          alt="Tacit Padel"
          width={480}
          height={270}
          className="h-[clamp(56px,16vw,128px)] w-auto object-contain"
          priority
        />
        <h1 className="font-heading text-[clamp(1.75rem,9vw,4.5rem)] text-brand-off-white leading-tight tracking-wide mt-5 whitespace-nowrap">
          Admin Panel
        </h1>
        <p className="font-body text-brand-off-white/70 mt-3 sm:mt-5 text-[clamp(0.95rem,4vw,1.25rem)] max-w-2xl">
          Manage bookings, coaches, payments, and academy
          operations — all in one place.
        </p>
      </div>

      {/* Actions pinned to thumb zone */}
      <div className="px-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] sm:pb-0 sm:mt-8">
        <div className="flex flex-col sm:flex-row sm:justify-center gap-3 max-w-md sm:max-w-none mx-auto">
          {user ? (
            <Link
              href="/admin-panel/dashboard"
              className="w-full sm:w-auto px-6 py-4 bg-brand-yellow text-brand-burgundy rounded-full
                font-heading tracking-wide uppercase text-sm sm:text-base text-center
                hover:opacity-90 active:scale-[0.98] transition-all"
            >
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/admin-panel/login"
                className="w-full sm:w-auto px-6 py-4 bg-brand-yellow text-brand-burgundy rounded-full
                  font-heading tracking-wide uppercase text-sm sm:text-base text-center
                  hover:opacity-90 active:scale-[0.98] transition-all"
              >
                Sign In
              </Link>
              <Link
                href="/admin-panel/signup"
                className="w-full sm:w-auto px-6 py-4 bg-transparent border border-brand-off-white/30 text-brand-off-white rounded-full
                  font-heading tracking-wide uppercase text-sm sm:text-base text-center
                  hover:bg-white/10 active:scale-[0.98] transition-all"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
        <p className="font-body text-brand-off-white/30 text-xs mt-6 text-center
          sm:mt-0 sm:fixed sm:bottom-6 sm:inset-x-0">
          © {new Date().getFullYear()} Tacit Padel. All rights reserved.
        </p>
      </div>
    </main>
  );
}
