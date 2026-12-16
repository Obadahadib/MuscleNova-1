import type { Metadata } from "next";
import { resendVerificationAction } from "@/app/actions/auth";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert, Badge } from "@/components/ui/feedback";
import { roadmap } from "@/lib/muscle-categories";
import { getProfile } from "@/server/auth/service";
import { requireUser } from "@/server/auth/session";
import { ExerciseCard, ExerciseGrid } from "@/components/library/exercise-card";
import { recentlyViewed, recommendedExercises } from "@/server/library/service";
import Link from "next/link";
import { CoachAvatar } from "@/components/coaches/avatar";
import { ModeBadge } from "@/components/coaches/mode-badge";
import { listCoaches } from "@/server/ai/service";
import { startSessionAction } from "@/app/actions/training";
import { Meter } from "@/components/charts/charts";
import { WEEKDAYS, isoDate, weekStart } from "@/lib/training";
import { getDay } from "@/server/nutrition/log";
import { getTargets } from "@/server/nutrition/profile";
import { getActivePlan } from "@/server/training/plans";
import { getTrainingProfile } from "@/server/training/profile";
import { trainingSummary } from "@/server/training/progress";
import {
  completedDayIdsThisWeek,
  openSessions,
} from "@/server/training/sessions";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; verification?: string }>;
}) {
  const user = await requireUser();
  const [profile, sp, recommended, recent, coaches] = await Promise.all([
    getProfile(user.id),
    searchParams,
    recommendedExercises(user.id),
    recentlyViewed(user.id, 3),
    listCoaches(user.id),
  ]);

  const [training, plan, summary, doneIds, open, food, targetState] =
    await Promise.all([
      getTrainingProfile(user.id),
      getActivePlan(user.id),
      trainingSummary(user.id),
      completedDayIdsThisWeek(user.id, weekStart(new Date())),
      openSessions(user.id),
      getDay(user.id, isoDate(new Date())),
      getTargets(user.id),
    ]);
  const weekday = (new Date().getUTCDay() + 6) % 7;
  const targets = targetState.ready ? targetState.targets : null;
  // Today's workout: the day planned for this weekday, otherwise the next one not yet done this week.
  const todays = plan?.days.find(
    (d) => d.weekday === weekday && !doneIds.includes(d.id),
  );
  const next = todays ?? plan?.days.find((d) => !doneIds.includes(d.id));

  const checks = [
    { label: "Date of birth", done: Boolean(profile?.dateOfBirth) },
    { label: "Height", done: Boolean(profile?.heightCm) },
    { label: "Weight", done: Boolean(profile?.weightKg) },
    { label: "Training experience", done: Boolean(profile?.experience) },
    { label: "Main goal", done: Boolean(profile?.goal) },
    {
      label: "Training days per week",
      done: Boolean(profile?.trainingDaysPerWeek),
    },
  ];
  const completed = checks.filter((c) => c.done).length;
  const percent = Math.round((completed / checks.length) * 100);

  return (
    <>
      <PageHeader
        title={`${sp.welcome ? "Welcome" : "Welcome back"}, ${user.displayName.split(" ")[0]}`}
        description="Today's training and nutrition at a glance."
      />

      <div className="space-y-4">
        {sp.verification === "sent" ? (
          <Alert tone="success">
            A new confirmation link has been created for {user.email}. Email delivery is not connected yet, so it has not been sent to your inbox; the administrator can pass it on.
          </Alert>
        ) : null}
        {sp.verification === "limited" ? (
          <Alert tone="warn">
            You have requested several links already. Please try again in an
            hour.
          </Alert>
        ) : null}
        {!user.emailVerifiedAt ? (
          <Alert tone="warn">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                Your email address <strong>{user.email}</strong> is not confirmed yet. Email delivery is not connected, so the confirmation link has to come from the administrator.
              </span>
              <form action={resendVerificationAction}>
                <Button variant="secondary" size="sm">
                  Send the link again
                </Button>
              </form>
            </div>
          </Alert>
        ) : null}
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <CardTitle>{todays ? "Today's workout" : "Next workout"}</CardTitle>
            {summary.streakWeeks > 0 ? (
              <Badge tone="success">{summary.streakWeeks}-week streak</Badge>
            ) : null}
          </div>
          {open.length ? (
            <>
              <p className="mt-3 text-sm text-navy">
                You have an unfinished workout: <strong>{open[0].name}</strong>.
              </p>
              <ButtonLink
                href={`/app/workouts/session/${open[0].id}`}
                size="sm"
                className="mt-4"
              >
                Continue workout
              </ButtonLink>
            </>
          ) : !training ? (
            <>
              <p className="mt-3 text-sm text-navy-soft">
                Answer a short questionnaire about your goal, schedule and
                equipment, and MuscleNova builds your first plan.
              </p>
              <ButtonLink href="/app/onboarding" size="sm" className="mt-4">
                Get my plan
              </ButtonLink>
            </>
          ) : !plan ? (
            <>
              <p className="mt-3 text-sm text-navy-soft">
                You have no active plan.
              </p>
              <ButtonLink href="/app/workouts" size="sm" className="mt-4">
                Go to workouts
              </ButtonLink>
            </>
          ) : next ? (
            <>
              <p className="mt-3 text-lg font-bold text-navy">{next.name}</p>
              <p className="text-sm text-navy-soft">
                {next.exercises.length} exercises:{" "}
                {next.exercises
                  .slice(0, 3)
                  .map((e) => e.name)
                  .join(", ")}
                {next.exercises.length > 3
                  ? ` and ${next.exercises.length - 3} more`
                  : ""}
              </p>
              <form action={startSessionAction} className="mt-4">
                <input type="hidden" name="dayId" value={next.id} />
                <input type="hidden" name="planId" value={plan.id} />
                <Button size="sm">Start workout</Button>
              </form>
            </>
          ) : (
            <p className="mt-3 text-sm text-navy">
              Every workout planned for this week is done. Rest is part of
              training.
            </p>
          )}
          {plan ? (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs font-bold uppercase tracking-wide text-navy-soft">
                This week · {plan.days.filter((d) => doneIds.includes(d.id)).length} of {plan.days.length} done
              </p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {plan.days.map((d) => {
                  const done = doneIds.includes(d.id);
                  return (
                    <li key={d.id} className="flex items-center gap-2">
                      <span
                        className={`size-2 shrink-0 rounded-full ${done ? "bg-neon" : "bg-line"}`}
                        aria-hidden="true"
                      />
                      <span className={done ? "text-navy" : "text-navy-soft"}>
                        {d.weekday !== null
                          ? `${WEEKDAYS[d.weekday].slice(0, 3)} · `
                          : ""}
                        {d.name}
                      </span>
                      <span className="sr-only">
                        {done ? " — done" : " — not done yet"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <Link
                href="/app/progress"
                className="mt-3 inline-block text-sm font-semibold text-electric-deep hover:underline"
              >
                View progress
              </Link>
            </div>
          ) : null}
        </Card>

        <Card>
          <CardTitle>Nutrition today</CardTitle>
          <div className="mt-4 space-y-4">
            <Meter
              label="Calories"
              value={food.totals.kcal}
              target={targets?.kcal ?? null}
              unit="kcal"
            />
            <Meter
              label="Protein"
              value={food.totals.proteinG}
              target={targets?.proteinG ?? null}
              unit="g"
            />
            <Meter
              label="Carbohydrate"
              value={food.totals.carbsG}
              target={targets?.carbsG ?? null}
              unit="g"
            />
            <Meter
              label="Fat"
              value={food.totals.fatG}
              target={targets?.fatG ?? null}
              unit="g"
            />
          </div>
          <p className="mt-4 text-xs text-navy-soft">
            {targets
              ? "Targets are estimates, not a medical prescription."
              : "Set up your nutrition profile to see daily targets."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ButtonLink href="/app/nutrition/foods" size="sm">
              Log food
            </ButtonLink>
            <ButtonLink
              href={targets ? "/app/nutrition" : "/app/nutrition/profile"}
              variant="secondary"
              size="sm"
            >
              {targets ? "Open diary" : "Set up targets"}
            </ButtonLink>
          </div>
        </Card>

        {percent < 100 ? (
          <Card className="md:col-span-2">
            <div className="flex items-center justify-between">
              <CardTitle>Profile setup</CardTitle>
              <Badge tone={percent === 100 ? "success" : "info"}>
                {percent}% complete
              </Badge>
            </div>
            <div
              className="mt-4 h-2.5 overflow-hidden rounded-full bg-mist"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Profile completion"
            >
              <div
                className="h-full rounded-full bg-neon transition-[width] duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {checks.map((c) => (
                <li
                  key={c.label}
                  className={`flex items-center gap-2 ${c.done ? "text-navy" : "text-navy-soft"}`}
                >
                  <span
                    className={`size-2 shrink-0 rounded-full ${c.done ? "bg-neon" : "bg-line"}`}
                    aria-hidden="true"
                  />
                  {c.label}
                  <span className="sr-only">
                    {c.done ? " — done" : " — missing"}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-navy-soft">
              These details personalise your workout plans and nutrition
              estimates.
            </p>
            <ButtonLink
              href="/app/profile"
              variant="secondary"
              size="sm"
              className="mt-4"
            >
              Complete profile
            </ButtonLink>
          </Card>
        ) : null}

        <section className="md:col-span-2" aria-labelledby="coaches">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h2 id="coaches" className="text-lg font-bold text-navy">
              Your coaches
            </h2>
            <ButtonLink href="/app/coaches" variant="ghost" size="sm">
              See all five
            </ButtonLink>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {coaches.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/app/coaches/${c.slug}`}
                  className="flex h-full flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-center shadow-card hover:border-electric"
                >
                  <CoachAvatar avatar={c.avatar} size={56} />
                  <span className="text-sm font-bold text-navy">{c.name}</span>
                  <ModeBadge enabled={c.enabled} mode={c.mode.mode} />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="md:col-span-2" aria-labelledby="recommended">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="recommended" className="text-lg font-bold text-navy">
                Recommended exercises
              </h2>
              <p className="text-sm text-navy-soft">{recommended.reason}</p>
            </div>
            <ButtonLink href="/app/exercises" variant="secondary" size="sm">
              Browse all exercises
            </ButtonLink>
          </div>
          <ExerciseGrid>
            {recommended.items.map((e) => (
              <ExerciseCard key={e.id} exercise={e} />
            ))}
          </ExerciseGrid>
        </section>

        {recent.length > 0 ? (
          <section className="md:col-span-2" aria-labelledby="recent">
            <h2 id="recent" className="mb-3 text-lg font-bold text-navy">
              Recently viewed
            </h2>
            <ExerciseGrid>
              {recent.map((e) => (
                <ExerciseCard key={e.id} exercise={e} />
              ))}
            </ExerciseGrid>
          </section>
        ) : null}

        <Card className="md:col-span-2">
          <CardTitle>Platform roadmap</CardTitle>
          <p className="mt-1 text-sm text-navy-soft">
            What you can use today, and what is still being built.
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {roadmap.map((r) => (
              <li
                key={r.name}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3"
              >
                <span className="text-sm font-medium text-navy">{r.name}</span>
                {r.done ? (
                  <Badge tone="success">Available</Badge>
                ) : (
                  <Badge>In development</Badge>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
