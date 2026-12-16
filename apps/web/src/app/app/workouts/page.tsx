import type { Metadata } from "next";
import Link from "next/link";
import { createEmptyPlanAction, generatePlanAction, startSessionAction } from "@/app/actions/training";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { Notices, smallInput } from "@/components/ui/notices";
import { SPLIT_CHOICES, SPLIT_LABELS, WEEKDAYS, weekStart, type SplitChoice } from "@/lib/training";
import { getProfile } from "@/server/auth/service";
import { requireUser } from "@/server/auth/session";
import { getActivePlan, listPlans } from "@/server/training/plans";
import { getTrainingProfile } from "@/server/training/profile";
import { completedDayIdsThisWeek, listSessions, openSessions } from "@/server/training/sessions";

export const metadata: Metadata = { title: "Workouts" };

const dateTime = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

export default async function WorkoutsPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const user = await requireUser();
  const [sp, profile, training, plans, active, open, recent, doneIds] = await Promise.all([
    searchParams,
    getProfile(user.id),
    getTrainingProfile(user.id),
    listPlans(user.id),
    getActivePlan(user.id),
    openSessions(user.id),
    listSessions(user.id, 8),
    completedDayIdsThisWeek(user.id, weekStart(new Date())),
  ]);
  const today = (new Date().getUTCDay() + 6) % 7;

  return (
    <>
      <PageHeader title="Workouts" description="Your plans, this week's schedule and the workouts you have logged." action={<ButtonLink href="/app/progress" variant="secondary" size="sm">View progress</ButtonLink>} />
      <Notices notice={sp.notice} error={sp.error} />

      {!training ? (
        <EmptyState title="Start with the training questionnaire">
          Answer a few questions about your goal, schedule and equipment, and MuscleNova will build your first plan.
          <span className="mt-4 block">
            <ButtonLink href="/app/onboarding">Answer the questionnaire</ButtonLink>
          </span>
        </EmptyState>
      ) : null}

      {open.length ? (
        <div className="mb-5 space-y-3">
          {open.map((s) => (
            <Alert key={s.id} tone="info">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  You have an unfinished workout: <strong>{s.name}</strong>, started {dateTime(s.startedAt)}.
                </span>
                <ButtonLink href={`/app/workouts/session/${s.id}`} size="sm">
                  Continue
                </ButtonLink>
              </div>
            </Alert>
          ))}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {active ? (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>This week: {active.name}</CardTitle>
                  <p className="mt-1 text-sm text-navy-soft">
                    {active.days.filter((d) => doneIds.includes(d.id)).length} of {active.days.length} planned {active.days.length === 1 ? "workout" : "workouts"} completed since Monday.
                  </p>
                </div>
                <ButtonLink href={`/app/workouts/plans/${active.id}`} variant="secondary" size="sm">
                  View and edit plan
                </ButtonLink>
              </div>
              <ul className="mt-4 divide-y divide-line">
                {active.days.map((d) => {
                  const done = doneIds.includes(d.id);
                  return (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-navy">
                          {d.name}
                          {d.weekday === today ? <span className="ml-2"><Badge tone="info">Today</Badge></span> : null}
                          {done ? <span className="ml-2"><Badge tone="success">Done this week</Badge></span> : null}
                        </p>
                        <p className="text-sm text-navy-soft">
                          {d.weekday !== null ? `${WEEKDAYS[d.weekday]} · ` : ""}
                          {d.exercises.length} {d.exercises.length === 1 ? "exercise" : "exercises"}
                        </p>
                      </div>
                      <form action={startSessionAction}>
                        <input type="hidden" name="dayId" value={d.id} />
                        <input type="hidden" name="planId" value={active.id} />
                        <Button size="sm" variant={d.weekday === today && !done ? "primary" : "secondary"}>
                          Start workout
                        </Button>
                      </form>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : training ? (
            <EmptyState title="No active plan">Generate a plan on the right, or open one of your saved plans and set it as active.</EmptyState>
          ) : null}

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Recent workouts</CardTitle>
              <form action={startSessionAction}>
                <Button size="sm" variant="secondary">
                  Start a free workout
                </Button>
              </form>
            </div>
            {recent.length === 0 ? (
              <p className="mt-3 text-sm text-navy-soft">Nothing logged yet. Start a workout from your plan and record your sets as you go.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {recent.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <Link href={`/app/workouts/session/${s.id}`} className="font-semibold text-navy hover:text-electric-deep">
                      {s.name}
                    </Link>
                    <span className="text-navy-soft">
                      {dateTime(s.startedAt)} · {s.setCount} {s.setCount === 1 ? "set" : "sets"} · {Math.round(s.volumeKg).toLocaleString("en-GB")} kg lifted
                      {s.completedAt ? "" : " · in progress"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {training ? (
            <Card>
              <CardTitle>Generate a plan</CardTitle>
              <p className="mt-1 text-sm text-navy-soft">Built from your questionnaire answers by fixed rules. The new plan becomes your active plan; older plans are kept.</p>
              <form action={generatePlanAction} className="mt-4 space-y-3">
                <label className="block text-sm font-semibold text-navy">
                  Training days per week
                  <select name="days" defaultValue={String(profile?.trainingDaysPerWeek ?? 3)} className={`${smallInput} mt-1.5`}>
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-semibold text-navy">
                  Split
                  <select name="split" defaultValue={training.preferredSplit} className={`${smallInput} mt-1.5`}>
                    {SPLIT_CHOICES.map((s) => (
                      <option key={s} value={s}>
                        {SPLIT_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </label>
                <Button className="w-full">Generate plan</Button>
              </form>
              <Link href="/app/onboarding" className="mt-3 inline-block text-sm font-semibold text-electric-deep hover:underline">
                Change my questionnaire answers
              </Link>
            </Card>
          ) : null}

          <Card>
            <CardTitle>Your plans</CardTitle>
            {plans.length === 0 ? (
              <p className="mt-2 text-sm text-navy-soft">No plans yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {plans.map((p) => (
                  <li key={p.id} className="py-2.5">
                    <Link href={`/app/workouts/plans/${p.id}`} className="font-semibold text-navy hover:text-electric-deep">
                      {p.name}
                    </Link>
                    {p.isActive ? <span className="ml-2"><Badge tone="success">Active</Badge></span> : null}
                    <p className="text-xs text-navy-soft">
                      {SPLIT_LABELS[p.split as SplitChoice] ?? p.split} · {p.dayCount} {p.dayCount === 1 ? "day" : "days"} · {p.exerciseCount} exercises
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <form action={createEmptyPlanAction} className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
              <input name="name" placeholder="Name for an empty plan" aria-label="Name for an empty plan" maxLength={60} required className={smallInput} />
              <Button size="sm" variant="secondary">
                Create
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
