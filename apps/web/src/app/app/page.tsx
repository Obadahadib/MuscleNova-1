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

export const metadata: Metadata = { title: "Dashboard" };

const goalLabels: Record<string, string> = {
  hypertrophy: "Muscle hypertrophy",
  strength: "Strength",
  general_fitness: "General fitness",
  maintenance: "Muscle maintenance",
  consistency: "Training consistency",
};

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ welcome?: string; verification?: string }> }) {
  const user = await requireUser();
  const [profile, sp, recommended, recent, coaches] = await Promise.all([getProfile(user.id), searchParams, recommendedExercises(user.id), recentlyViewed(user.id, 3), listCoaches(user.id)]);

  const checks = [
    { label: "Date of birth", done: Boolean(profile?.dateOfBirth) },
    { label: "Height", done: Boolean(profile?.heightCm) },
    { label: "Weight", done: Boolean(profile?.weightKg) },
    { label: "Training experience", done: Boolean(profile?.experience) },
    { label: "Main goal", done: Boolean(profile?.goal) },
    { label: "Training days per week", done: Boolean(profile?.trainingDaysPerWeek) },
  ];
  const completed = checks.filter((c) => c.done).length;
  const percent = Math.round((completed / checks.length) * 100);

  return (
    <>
      <PageHeader
        title={`${sp.welcome ? "Welcome" : "Welcome back"}, ${user.displayName.split(" ")[0]}`}
        description="Your MuscleNova home. More sections appear here as each part of the platform is released."
      />

      <div className="space-y-4">
        {sp.verification === "sent" ? <Alert tone="success">A new confirmation link has been sent to {user.email}.</Alert> : null}
        {sp.verification === "limited" ? <Alert tone="warn">You have requested several links already. Please try again in an hour.</Alert> : null}
        {!user.emailVerifiedAt ? (
          <Alert tone="warn">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                Please confirm your email address. We sent a link to <strong>{user.email}</strong>.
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
          <div className="flex items-center justify-between">
            <CardTitle>Profile setup</CardTitle>
            <Badge tone={percent === 100 ? "success" : "info"}>{percent}% complete</Badge>
          </div>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completion">
            <div className="h-full rounded-full bg-neon transition-[width] duration-500" style={{ width: `${percent}%` }} />
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.label} className={`flex items-center gap-2 ${c.done ? "text-navy" : "text-navy-soft"}`}>
                <span className={`size-2 shrink-0 rounded-full ${c.done ? "bg-neon" : "bg-line"}`} aria-hidden="true" />
                {c.label}
                <span className="sr-only">{c.done ? " — done" : " — missing"}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-navy-soft">These details will personalise your workout plans and nutrition estimates.</p>
          <ButtonLink href="/app/profile" variant={percent === 100 ? "secondary" : "primary"} size="sm" className="mt-4">
            {percent === 100 ? "Edit profile" : "Complete profile"}
          </ButtonLink>
        </Card>

        <Card>
          <CardTitle>Your summary</CardTitle>
          <dl className="mt-4 divide-y divide-line text-sm">
            {[
              ["Main goal", profile?.goal ? goalLabels[profile.goal] : "Not set"],
              ["Experience", profile?.experience ? profile.experience[0].toUpperCase() + profile.experience.slice(1) : "Not set"],
              ["Training days", profile?.trainingDaysPerWeek ? `${profile.trainingDaysPerWeek} per week` : "Not set"],
              ["Height", profile?.heightCm ? `${Number(profile.heightCm)} cm` : "Not set"],
              ["Weight", profile?.weightKg ? `${Number(profile.weightKg)} kg` : "Not set"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt className="text-navy-soft">{k}</dt>
                <dd className="font-semibold text-navy">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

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
                <Link href={`/app/coaches/${c.slug}`} className="flex h-full flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-4 text-center shadow-card hover:border-electric">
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
          <p className="mt-1 text-sm text-navy-soft">What you can use today, and what is still being built.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {roadmap.map((r) => (
              <li key={r.name} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3">
                <span className="text-sm font-medium text-navy">{r.name}</span>
                {r.done ? <Badge tone="success">Available</Badge> : <Badge>In development</Badge>}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
