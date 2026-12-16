import type { Metadata } from "next";
import { setUserRoleAction, setUserStatusAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { listUsers } from "@/server/admin/service";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const { q = "", notice, error } = await searchParams;
  const users = await listUsers(admin, q);
  const fmt = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never");

  return (
    <>
      <PageHeader title="Users" description="Search accounts, manage roles and apply account restrictions." />
      <form className="mb-5 flex max-w-xl gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Search users
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search by name or email"
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-sm focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15"
        />
        <Button variant="secondary">Search</Button>
      </form>
      <div className="mb-5 space-y-3">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </div>

      {users.length === 0 ? (
        <EmptyState title="No users found">{q ? `Nobody matches “${q}”.` : "Nobody has registered yet."}</EmptyState>
      ) : (
        <ul className="space-y-3">
          {users.map((u) => {
            const self = u.id === admin.id;
            return (
              <li key={u.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-navy">
                      {u.displayName}
                      {self ? <Badge tone="info">You</Badge> : null}
                      {u.status === "suspended" ? <Badge tone="danger">Suspended</Badge> : null}
                      {u.emailVerifiedAt ? null : <Badge tone="warn">Email not confirmed</Badge>}
                    </p>
                    <p className="truncate text-sm text-navy-soft">{u.email}</p>
                    <p className="mt-1 text-xs text-navy-soft">
                      Joined {fmt(u.createdAt)} · Last sign-in {fmt(u.lastLoginAt)}
                    </p>
                  </div>
                  {self ? (
                    <p className="text-xs text-navy-soft">You cannot change your own role or status.</p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={setUserRoleAction} className="flex items-center gap-2">
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="hidden" name="q" value={q} />
                        <label htmlFor={`role-${u.id}`} className="sr-only">
                          Role for {u.displayName}
                        </label>
                        <select id={`role-${u.id}`} name="role" defaultValue={u.role} className="h-9 rounded-xl border border-line bg-surface px-2.5 text-sm">
                          <option value="user">Regular user</option>
                          <option value="trainer">Trainer</option>
                          <option value="admin">Administrator</option>
                        </select>
                        <Button variant="secondary" size="sm">
                          Save role
                        </Button>
                      </form>
                      <form action={setUserStatusAction}>
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="hidden" name="q" value={q} />
                        <input type="hidden" name="status" value={u.status === "active" ? "suspended" : "active"} />
                        <Button variant={u.status === "active" ? "danger" : "secondary"} size="sm">
                          {u.status === "active" ? "Suspend" : "Reactivate"}
                        </Button>
                      </form>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
