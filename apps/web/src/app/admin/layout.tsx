import type { Metadata } from "next";
import { AppShell } from "@/components/shell/app-shell";
import type { NavItem } from "@/components/shell/nav-link";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · MuscleNova Admin" }, robots: { index: false, follow: false } };

const nav: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "chart", exact: true },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/exercises", label: "Exercises", icon: "dumbbell" },
  { href: "/admin/muscles", label: "Anatomy", icon: "body" },
  { href: "/admin/nutrition", label: "Nutrition", icon: "bowl" },
  { href: "/admin/research", label: "Research", icon: "book" },
  { href: "/admin/ai", label: "AI coaches", icon: "spark" },
  { href: "/admin/equipment", label: "Equipment", icon: "tag" },
  { href: "/admin/outbox", label: "Mail", icon: "mail" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
  { href: "/app", label: "User area", icon: "back" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <AppShell nav={nav} home="/admin" user={admin} area="Admin">
      {children}
    </AppShell>
  );
}
