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
      <div className="flex-1 sm:flex-none flex flex-col items-center justify-center text-center px-8 pb-8 sm:pb-0">
        <Image
          src="/images/tacit-padel-logo.png"
          alt="Tacit Padel"
          width={480}
          height={270}
          className="h-[clamp(56px,16.5vw,128px)] w-auto object-contain"
          priority
        />
        <h1 className="font-heading text-[clamp(1.65rem,7.2vw,4.5rem)] text-brand-off-white leading-tight tracking-wide mt-4 sm:mt-5 whitespace-nowrap">
          Admin Panel
        </h1>
        <p className="font-body text-brand-off-white/70 mt-3 sm:mt-5 text-[clamp(0.95rem,4vw,1.25rem)] max-w-[19rem] sm:max-w-2xl">
          Manage bookings, coaches, payments, and academy
          operations, all in one place.
        </p>
      </div>

      {/* Actions pinned to thumb zone — iOS-style on mobile */}
      <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] sm:px-6 sm:pb-0 sm:mt-8">
        <div className="flex flex-col sm:flex-row sm:justify-center gap-3 max-w-sm sm:max-w-none mx-auto">
          {user ? (
            <Link
              href="/admin-panel/dashboard"
              className="w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 bg-brand-yellow text-brand-burgundy
                rounded-2xl sm:rounded-full font-body font-semibold
                text-[15px] sm:text-base text-center
                hover:opacity-90 active:scale-[0.97] transition-all"
            >
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/admin-panel/login"
                className="w-full sm:w-auto px-6 sm:px-8 py-3.5 sm:py-4 bg-brand-yellow text-brand-burgundy
                  rounded-2xl sm:rounded-full font-body font-semibold
                  text-[15px] sm:text-base text-center
                  hover:opacity-90 active:scale-[0.97] transition-all"
              >
                Sign In
              </Link>
              <Link
                href="/admin-panel/signup"
                className="w-full sm:w-auto px-6 sm:px-8 py-2.5 sm:py-4 sm:bg-brand-off-white/[0.08]
                  sm:border sm:border-brand-off-white/15
                  text-brand-off-white/70 sm:text-brand-off-white rounded-2xl sm:rounded-full
                  font-body font-medium sm:font-semibold
                  text-[15px] sm:text-base text-center
                  hover:bg-white/10 active:opacity-70 sm:active:scale-[0.97] transition-all"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
        <p className="font-body text-brand-off-white/30 text-[11px] sm:text-xs mt-5 text-center
          sm:mt-0 sm:fixed sm:bottom-6 sm:inset-x-0">
          © {new Date().getFullYear()} Tacit Padel. All rights reserved.
        </p>
      </div>
    </main>
  );
}
