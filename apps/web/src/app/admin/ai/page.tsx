import type { Metadata } from "next";
import { setCoachEnabledAction } from "@/app/actions/coaches";
import { CoachAvatar } from "@/components/coaches/avatar";
import { AiSettingsForm } from "@/components/forms/coach-forms";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { aiOverview, listCoachesForAdmin } from "@/server/ai/admin";
import { decideMode } from "@/server/ai/config";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "AI coaches" };

const money = (n: number) => `$${n.toFixed(n > 0 && n < 0.01 ? 4 : 2)}`;

export default async function AdminAiPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const [{ notice, error }, overview, coaches] = await Promise.all([searchParams, aiOverview(admin), listCoachesForAdmin(admin)]);
  const { settings } = overview;
  const modes = coaches.map((c) => ({ coach: c, mode: decideMode(c, settings, overview.spendUsd * 1_000_000) }));
  const liveCount = modes.filter((m) => m.coach.enabled && m.mode.mode === "live").length;
  const keyConfigured = overview.providers.some((p) => p.keyConfigured);
  const steps: [string, boolean, string][] = [
    ["API key on the server", keyConfigured, keyConfigured ? "A key is present. It is never shown here." : `Not set. It goes in the server environment as ${overview.providers.map((p) => p.keyEnv).join(" / ")}.`],
    ["Live AI master switch", settings.liveEnabled, settings.liveEnabled ? "On." : "Off."],
    ["Coaches set to a live provider", coaches.some((c) => c.provider !== "demo"), `${coaches.filter((c) => c.provider !== "demo").length} of ${coaches.length}.`],
    ["Within the monthly budget", overview.spendUsd < settings.monthlyBudgetUsd, `${money(overview.spendUsd)} of ${money(settings.monthlyBudgetUsd)} used this month (estimate).`],
  ];
  return (
    <>
      <PageHeader
        title="AI coaches"
        description="Switch coaches on and off, edit their instructions, and control whether any live AI is used."
        action={
          <ButtonLink href="/admin/ai/knowledge" variant="secondary" size="sm">
            Knowledge notes
          </ButtonLink>
        }
      />
      <div className="mb-5 space-y-3">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {liveCount === 0 ? (
          <Alert tone="info">
            <strong>Everything is in demo mode.</strong> No AI provider is being called and nothing is being charged. Members see prepared responses, clearly labelled as demo.
          </Alert>
        ) : (
          <Alert tone="warn">
            <strong>Live AI is active for {liveCount} coach(es).</strong> Each answer from those coaches is a paid request to the provider. To stop immediately, untick the master switch below and save.
          </Alert>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <CardTitle>The five coaches</CardTitle>
          <ul className="mt-4 divide-y divide-line">
            {modes.map(({ coach: c, mode }) => {
              const usage = overview.byCoach.find((u) => u.coachSlug === c.slug);
              return (
                <li key={c.slug} className="flex flex-wrap items-center gap-4 py-4">
                  <CoachAvatar avatar={c.defaultAvatar} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-navy">{c.name}</span>
                      {c.enabled ? mode.mode === "live" ? <Badge tone="success">Live AI</Badge> : <Badge tone="info">Demo mode</Badge> : <Badge tone="warn">Switched off</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-navy-soft">
                      {mode.reason} {usage ? `${usage.replies} ${usage.replies === 1 ? "reply" : "replies"} this month.` : "No replies this month."}
                    </p>
                  </div>
                  <form action={setCoachEnabledAction}>
                    <input type="hidden" name="slug" value={c.slug} />
                    <input type="hidden" name="enabled" value={c.enabled ? "false" : "true"} />
                    <Button variant={c.enabled ? "ghost" : "secondary"} size="sm">
                      {c.enabled ? "Switch off" : "Switch on"}
                    </Button>
                  </form>
                  <ButtonLink href={`/admin/ai/coaches/${c.slug}`} variant="secondary" size="sm">
                    Edit
                  </ButtonLink>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardTitle>Live AI checklist</CardTitle>
          <p className="mt-1 text-xs text-navy-soft">All four must be true before any coach uses a live model. An API key alone activates nothing.</p>
          <ul className="mt-4 space-y-3 text-sm">
            {steps.map(([label, done, detail]) => (
              <li key={label} className="flex items-start gap-2.5">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${done ? "bg-neon" : "bg-line"}`} aria-hidden="true" />
                <span>
                  <span className="block font-semibold text-navy">
                    {label}
                    <span className="sr-only">{done ? " — yes" : " — no"}</span>
                  </span>
                  <span className="block text-xs text-navy-soft">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-navy-soft">The full activation guide is in the repository at docs/ai-activation.</p>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card>
          <CardTitle>Limits and safety</CardTitle>
          <div className="mt-4">
            <AiSettingsForm values={settings} />
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardTitle>Usage this month</CardTitle>
            <p className="mt-1 text-xs text-navy-soft">
              {overview.conversations} conversations in total, {overview.repliesThisWeek} replies in the last 7 days. Costs are estimates from published prices; the provider&apos;s billing page is the source of truth.
            </p>
            {overview.byCoach.length === 0 ? (
              <div className="mt-4">
                <EmptyState title="No coach activity yet this month" />
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[28rem] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-navy-soft">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Coach</th>
                      <th className="py-2 pr-3 font-semibold">Replies</th>
                      <th className="py-2 pr-3 font-semibold">Live</th>
                      <th className="py-2 pr-3 font-semibold">Errors</th>
                      <th className="py-2 pr-3 font-semibold">Tokens in / out</th>
                      <th className="py-2 font-semibold">Est. cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-navy">
                    {overview.byCoach.map((u) => (
                      <tr key={u.coachSlug}>
                        <td className="py-2 pr-3 font-semibold capitalize">{u.coachSlug}</td>
                        <td className="py-2 pr-3">{u.replies}</td>
                        <td className="py-2 pr-3">{u.live}</td>
                        <td className="py-2 pr-3">{u.errors}</td>
                        <td className="py-2 pr-3">
                          {u.inputTokens.toLocaleString("en")} / {u.outputTokens.toLocaleString("en")}
                        </td>
                        <td className="py-2">{money(u.costUsd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardTitle>Recent provider errors</CardTitle>
            {overview.errors.length === 0 ? (
              <p className="mt-2 text-sm text-navy-soft">None. Errors from a live AI provider are listed here; the member receives a labelled demo response instead.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {overview.errors.map((e) => (
                  <li key={e.id} className="py-2.5">
                    <span className="font-semibold capitalize text-navy">{e.coachSlug}</span> <Badge tone="danger">{e.errorCode}</Badge>
                    <p className="mt-0.5 text-xs text-navy-soft">
                      {e.errorMessage} · {e.model} · {e.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
