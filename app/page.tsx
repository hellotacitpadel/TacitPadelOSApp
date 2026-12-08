import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="min-h-screen bg-brand-burgundy flex flex-col">
      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
        <Image
          src="/images/tacit-padel-logo.png"
          alt="Tacit Padel"
          width={480}
          height={120}
          className="h-24 md:h-32 w-auto object-contain mx-auto"
          priority
        />
        <h1 className="font-heading text-5xl md:text-7xl text-brand-off-white leading-tight tracking-wide mt-4">
          Admin Panel
        </h1>
        <p className="font-body text-brand-off-white/70 mt-8 text-lg md:text-xl max-w-2xl">
          Manage bookings, coaches, payments, and academy operations —
          all in one place.
        </p>

        <div className="flex flex-row gap-4 mt-12">
          {user ? (
            <Link
              href="/dashboard"
              className="px-8 py-4 bg-brand-yellow text-brand-burgundy rounded-full
                font-heading tracking-wide uppercase
                hover:opacity-90 active:scale-[0.98] transition-all"
            >
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="px-8 py-4 bg-brand-yellow text-brand-burgundy rounded-full
                  font-heading tracking-wide uppercase
                  hover:opacity-90 active:scale-[0.98] transition-all"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="px-8 py-4 bg-transparent border border-brand-off-white/30 text-brand-off-white rounded-full
                  font-heading tracking-wide uppercase
                  hover:bg-white/10 active:scale-[0.98] transition-all"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <div />
      </div>

      {/* Footer */}
      <footer className="px-6 lg:px-12 py-6 text-center">
        <p className="font-body text-brand-off-white/30 text-sm">
          © {new Date().getFullYear()} Tacit Padel. All rights reserved.
        </p>
      </footer>
    </main>
  );
}
