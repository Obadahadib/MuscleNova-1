"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

export type NavItem = { href: string; label: string; icon: IconName; exact?: boolean };

function useActive(item: NavItem) {
  const pathname = usePathname();
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
}

export function SideNavLink({ item }: { item: NavItem }) {
  const active = useActive(item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
        active ? "bg-electric-tint text-electric-deep" : "text-navy-soft hover:bg-mist hover:text-navy"
      }`}
    >
      <Icon name={item.icon} />
      {item.label}
    </Link>
  );
}

export function TabNavLink({ item }: { item: NavItem }) {
  const active = useActive(item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-14 min-w-[4.25rem] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${active ? "text-electric" : "text-navy-soft"}`}
    >
      <Icon name={item.icon} size={22} />
      {item.label}
    </Link>
  );
}
