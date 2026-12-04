"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BriefcaseBusiness, ClipboardList, LayoutDashboard, QrCode, ScrollText, Store, Users, UtensilsCrossed } from "lucide-react";

// ownerOnly must match OWNER_ONLY in src/lib/auth.ts (the proxy enforces it; this only hides the links)
const LINKS = [
  { href: "/admin", label: "Live sales", Icon: LayoutDashboard },
  { href: "/admin/shifts", label: "Shifts & Z-reports", Icon: ClipboardList },
  { href: "/admin/menu", label: "Menu & pricing", Icon: UtensilsCrossed, ownerOnly: true },
  { href: "/admin/branches", label: "Branches & settings", Icon: Store, ownerOnly: true },
  { href: "/admin/qr", label: "QR codes", Icon: QrCode },
  { href: "/admin/applications", label: "Job applications", Icon: BriefcaseBusiness },
  { href: "/admin/users", label: "Users", Icon: Users, ownerOnly: true },
  { href: "/admin/audit", label: "Audit log", Icon: ScrollText, ownerOnly: true },
];

export function AdminNav({ owner, onNavigate }: { owner: boolean; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {LINKS.filter((l) => owner || !l.ownerOnly).map(({ href, label, Icon }) => {
        const active = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 text-sm transition-colors duration-150 ${
              active ? "border-line bg-card font-semibold text-ink" : "border-transparent text-muted hover:bg-card/60 hover:text-ink"
            }`}
          >
            <Icon className={`size-[1.125rem] ${active ? "text-gold" : ""}`} strokeWidth={1.75} aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
