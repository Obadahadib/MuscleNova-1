import { AppShell } from "@/components/shell/app-shell";
import type { NavItem } from "@/components/shell/nav-link";
import { requireUser } from "@/server/auth/session";

export default async function UserAreaLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const nav: NavItem[] = [
    { href: "/app", label: "Dashboard", icon: "home", exact: true },
    { href: "/app/workouts", label: "Workouts", icon: "calendar" },
    { href: "/app/progress", label: "Progress", icon: "chart" },
    { href: "/app/nutrition", label: "Nutrition", icon: "bowl" },
    { href: "/app/coaches", label: "Coaches", icon: "chat" },
    { href: "/app/exercises", label: "Exercises", icon: "dumbbell" },
    { href: "/app/muscles", label: "Anatomy", icon: "body" },
    { href: "/app/research", label: "Research", icon: "book" },
    { href: "/app/search", label: "Search", icon: "search" },
    { href: "/app/profile", label: "Profile", icon: "user" },
    { href: "/app/settings", label: "Settings", icon: "settings" },
  ];
  if (user.role === "admin") nav.push({ href: "/admin", label: "Admin", icon: "shield" });
  return (
    <AppShell nav={nav} home="/app" user={user}>
      {children}
    </AppShell>
  );
}
