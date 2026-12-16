import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/feedback";
import { Logo } from "@/components/ui/logo";
import { type NavItem, SideNavLink, TabNavLink } from "./nav-link";

/**
 * Shared frame for the signed-in areas: sidebar on desktop, bottom tab bar on
 * phones. The user area and the admin area pass their own navigation.
 */
export function AppShell({
  nav,
  home,
  user,
  area,
  children,
}: {
  nav: NavItem[];
  home: string;
  user: { displayName: string; email: string };
  area?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface p-4 lg:flex">
        <div className="flex items-center justify-between px-2 py-2">
          <Logo href={home} />
          {area ? <Badge tone="info">{area}</Badge> : null}
        </div>
        <nav className="mt-6 flex flex-1 flex-col gap-1" aria-label="Main">
          {nav.map((item) => (
            <SideNavLink key={item.href} item={item} />
          ))}
        </nav>
        <div className="rounded-xl border border-line bg-canvas p-3">
          <p className="truncate text-sm font-semibold text-navy">{user.displayName}</p>
          <p className="truncate text-xs text-navy-soft">{user.email}</p>
          <form action={logoutAction} className="mt-3">
            <Button variant="secondary" size="sm" className="w-full">
              Sign out
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2">
            <Logo href={home} />
            {area ? <Badge tone="info">{area}</Badge> : null}
          </div>
          <form action={logoutAction}>
            <Button variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Main">
          {nav.map((item) => (
            <TabNavLink key={item.href} item={item} />
          ))}
        </nav>
      </div>
    </div>
  );
}
