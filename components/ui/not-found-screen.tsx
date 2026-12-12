import Image from "next/image";
import Link from "next/link";

export default function NotFoundScreen({
  subject = "page",
  backHref = "/admin-panel/dashboard",
  backLabel = "Back to Dashboard",
  showLogo = false,
  fullScreen = false,
}: {
  subject?: string;
  backHref?: string;
  backLabel?: string;
  showLogo?: boolean;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={`${
        fullScreen ? "min-h-dvh bg-brand-off-white" : "min-h-[60dvh]"
      } flex flex-col items-center justify-center gap-6 px-6 text-center`}
    >
      {showLogo && (
        <Image
          src="/images/tacit-padel-logo-burgundy.png"
          alt="Tacit Padel"
          width={256}
          height={144}
          className="h-14 w-auto object-contain"
          priority
        />
      )}
      <div className="w-16 h-16 rounded-full bg-brand-grey/[0.08] text-brand-navy/70
        flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
      </div>
      <div className="space-y-1.5">
        <h1 className="font-body text-[26px] leading-8 font-semibold text-brand-navy">
          {subject === "page" ? "Page Not Found" : "Not Found"}
        </h1>
        <p className="font-body text-[15px] leading-6 text-brand-grey max-w-xs mx-auto">
          This {subject} doesn&apos;t exist or may have been removed.
        </p>
      </div>
      <Link
        href={backHref}
        className="h-[50px] px-8 rounded-full bg-brand-burgundy
          font-body text-[17px] font-medium text-white
          active:scale-[0.98] transition-transform inline-flex items-center"
      >
        {backLabel}
      </Link>
    </div>
  );
}
