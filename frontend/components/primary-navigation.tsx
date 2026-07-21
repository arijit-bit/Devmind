"use client";

import Link from "next/link";
import { Bot, Hammer, Images } from "lucide-react";

const navigationItems = [
  { href: "/analizer", label: "Analizer", icon: Bot },
  { href: "/agent", label: "Agent", icon: Hammer },
  { href: "/gallery", label: "Gallery", icon: Images },
];

export function PrimaryNavigation({
  pathname,
  onNavigate,
}: {
  pathname: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav className="space-y-0.5 px-3 pb-2" aria-label="Primary navigation">
      {navigationItems.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} onClick={onNavigate}>
            <span
              className={`flex items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-foreground/80 hover:bg-accent/60 hover:text-foreground"
              }`}
            >
              <Icon size={15} className="shrink-0" />
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
