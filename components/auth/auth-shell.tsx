"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export default function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Brand panel */}
      <div className="flex lg:w-1/2 lg:min-h-screen bg-brand-burgundy flex-col justify-between p-6 lg:p-12 relative overflow-hidden">
        {/* Subtle texture */}
        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage:
              "radial-gradient(circle at 30% 20%, #F6C749 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        {/* Logo — centered on mobile, left on desktop */}
        <div className="relative z-10 flex justify-center lg:justify-start">
          <Link href="/">
            <Image
              src="/images/tacit-padel-logo.png"
              alt="Tacit Padel"
              width={288}
              height={162}
              className="h-[72px] w-auto object-contain"
              priority
            />
          </Link>
        </div>

        {/* Page title — inside burgundy on all screens */}
        <div className="relative z-10 mt-8 lg:mt-0 pb-4 lg:pb-0">
          <h2 className="font-heading text-3xl lg:text-5xl text-brand-yellow leading-tight tracking-wide">
            {title}
          </h2>
          <p className="font-body text-brand-off-white/70 mt-2 lg:mt-6 lg:text-lg max-w-md">
            {subtitle}
          </p>
        </div>

        {/* Footer — desktop only */}
        <div className="relative z-10 hidden lg:block">
          <p className="font-body text-brand-off-white/40 text-sm">
            © {new Date().getFullYear()} Tacit Padel. All rights reserved.
          </p>
        </div>
      </div>

      {/* Form panel — bottom sheet on mobile */}
      <motion.div
        initial={{ y: 48 }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="flex-1 lg:w-1/2 bg-brand-off-white
          rounded-t-[28px] lg:rounded-none -mt-5 lg:mt-0
          flex flex-col items-center
          px-6 pt-3 pb-10 lg:p-8"
      >
        {/* Grab handle — mobile only */}
        <div className="w-10 h-1 rounded-full bg-brand-grey/25 mb-7 lg:hidden" />

        <div className="w-full max-w-sm flex-1 flex flex-col justify-start lg:justify-center">
          {children}
        </div>
      </motion.div>
    </div>
  );
}
