import { researchOverview } from "@/server/research/admin";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { getOverview } from "@/server/admin/service";
import { requireAdmin } from "@/server/auth/session";
import { getSettings } from "@/server/settings";
import { libraryStats } from "@/server/library/admin";
import { aiOverview, listCoachesForAdmin } from "@/server/ai/admin";
import { decideMode } from "@/server/ai/config";

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <Card>
      <p className="text-sm font-medium text-navy-soft">{label}</p>
      <p className="mt-2 font-display text-3xl font-bold text-navy">{value}</p>
      {hint ? <p className="mt-1 text-xs text-navy-soft">{hint}</p> : null}
    </Card>
  );
}

export default async function AdminOverviewPage() {
  const admin = await requireAdmin();
  const [o, settings, lib, ai, coaches, research] = await Promise.all([getOverview(admin), getSettings(), libraryStats(admin), aiOverview(admin), listCoachesForAdmin(admin), researchOverview(admin)]);
  const liveCoaches = coaches.filter((c) => c.enabled && decideMode(c, ai.settings, ai.spendUsd * 1_000_000).mode === "live").length;
  const engine = /^postgres(ql)?:\/\//.test(process.env.DATABASE_URL ?? "") ? "PostgreSQL server" : "Embedded PostgreSQL (local file)";
  const status: [string, React.ReactNode][] = [
    ["Database", <Badge key="d" tone="success">{engine}</Badge>],
    ["Registration", settings.registrationOpen ? <Badge key="r" tone="success">Open</Badge> : <Badge key="r" tone="warn">Closed</Badge>],
    ["Email delivery", <Badge key="e">Local outbox, no provider connected</Badge>],
    ["AI coaches", liveCoaches > 0 ? <Badge key="a" tone="warn">Live AI on for {liveCoaches}</Badge> : <Badge key="a" tone="info">Demo mode, no provider called</Badge>],
    ["Payments", <Badge key="p">Disabled</Badge>],
  ];
  return (
    <>
      <PageHeader title="Overview" description="Platform activity and system status." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Registered users" value={o.totalUsers} />
        <Stat label="New registrations" value={o.newThisWeek} hint="Last 7 days" />
        <Stat label="Active users" value={o.activeThisWeek} hint="Signed in during the last 7 days" />
        <Stat label="Suspended accounts" value={o.suspended} />
        <Stat label="Exercises" value={lib.exercises} hint={`${lib.drafts} in draft`} />
        <Stat label="Muscles" value={lib.muscles} hint="In five fixed categories" />
        <Stat label="Equipment types" value={lib.equipment} />
        <Stat label="Coach replies" value={ai.repliesThisWeek} hint={`Last 7 days · ${ai.conversations} conversations in total`} />
        <Stat label="Research articles" value={research.published} hint={`${research.drafts} in draft · ${research.reviewed} expert-reviewed`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>System status</CardTitle>
          <dl className="mt-4 divide-y divide-line text-sm">
            {status.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-navy-soft">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-navy-soft">
            Roles: {o.byRole.admin ?? 0} administrator(s), {o.byRole.trainer ?? 0} trainer(s), {o.byRole.user ?? 0} regular user(s).
          </p>
        </Card>

        <Card>
          <CardTitle>Recent admin activity</CardTitle>
          {o.recentAudit.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No activity yet">Role changes, suspensions and settings updates are recorded here.</EmptyState>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line text-sm">
              {o.recentAudit.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-4 py-2.5">
                  <span className="min-w-0 truncate text-navy">
                    <span className="font-semibold">{a.action}</span>
                    {a.target ? <span className="text-navy-soft"> · {a.target}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs text-navy-soft">
                    {a.actor ?? "Deleted user"} · {a.createdAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
