"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  {
    label: "Account",
    items: [
      { label: "Notifications", href: "/admin-panel/settings/notifications" },
    ],
  },
  {
    label: "Workspace",
    adminOnly: true,
    items: [{ label: "General", href: "/admin-panel/settings/general" }],
  },
];

export default function SettingsNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  return (
    <nav className="flex md:flex-col md:w-48 shrink-0 gap-1 overflow-x-auto pb-1 md:pb-0">
      {groups
        .filter((g) => !g.adminOnly || isAdmin)
        .map((group) => (
          <div key={group.label} className="flex md:flex-col gap-1">
            <p className="hidden md:block px-3 pt-3 pb-1 font-body text-[11px] uppercase tracking-wide text-brand-grey/60">
              {group.label}
            </p>
            {group.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`block px-3 py-1.5 rounded-lg font-body text-sm transition-colors whitespace-nowrap
                  ${pathname === item.href || pathname.startsWith(item.href + "/")
                    ? "bg-brand-burgundy/10 text-brand-burgundy font-medium"
                    : "text-brand-grey hover:bg-brand-grey/10"
                  }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        ))}
    </nav>
  );
}
