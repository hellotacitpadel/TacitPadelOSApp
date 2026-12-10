import Image from "next/image";
import SignOutButton from "@/components/auth/sign-out-button";

export default function AccessDeniedPage() {
  return (
    <main className="min-h-screen bg-brand-burgundy flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
        <Image
          src="/images/tacit-padel-logo.png"
          alt="Tacit Padel"
          width={480}
          height={270}
          className="h-[clamp(48px,14vw,96px)] w-auto object-contain mx-auto"
          priority
        />
        <h1 className="font-heading text-[clamp(1.5rem,7vw,3rem)] text-brand-off-white leading-tight tracking-wide mt-8">
          No Access
        </h1>
        <p className="font-body text-brand-off-white/70 mt-4 text-[clamp(0.9rem,3.5vw,1.1rem)] max-w-md">
          The admin panel is for internal staff only. Contact your
          administrator if you believe this is a mistake.
        </p>
        <SignOutButton
          label="Sign Out"
          className="mt-10 px-8 py-4 bg-brand-yellow text-brand-burgundy rounded-full
            font-heading tracking-wide uppercase text-sm sm:text-base
            hover:opacity-90 active:scale-[0.98] transition-all"
        />
      </div>
    </main>
  );
}
