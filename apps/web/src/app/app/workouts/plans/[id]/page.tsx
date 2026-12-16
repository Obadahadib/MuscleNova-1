import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  activatePlanAction,
  addDayAction,
  addExerciseAction,
  deleteDayAction,
  deletePlanAction,
  duplicatePlanAction,
  moveExerciseAction,
  removeExerciseAction,
  renamePlanAction,
  startSessionAction,
  updateDayAction,
  updateExerciseAction,
} from "@/app/actions/training";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert, Badge } from "@/components/ui/feedback";
import { Notices, checkbox, smallInput } from "@/components/ui/notices";
import { CATEGORY_LABELS, GOAL_LABELS, LIMITS, SPLIT_LABELS, WEEKDAYS, formatReps, formatRest, type SplitChoice } from "@/lib/training";
import { requireUser } from "@/server/auth/session";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";
import { exerciseOptions, getPlan } from "@/server/training/plans";

export const metadata: Metadata = { title: "Workout plan" };

type Options = Awaited<ReturnType<typeof exerciseOptions>>;

function ExerciseSelect({ options, name, defaultValue, exclude = [], label }: { options: Options; name: string; defaultValue?: string; exclude?: string[]; label: string }) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} aria-label={label} required className={smallInput}>
      {defaultValue ? null : <option value="">Choose an exercise…</option>}
      {CATEGORY_SLUGS.map((c) => (
        <optgroup key={c} label={CATEGORY_LABELS[c]}>
          {options
            .filter((o) => o.categorySlug === c && (o.id === defaultValue || !exclude.includes(o.id)))
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const user = await requireUser();
  const [{ id }, sp, options] = await Promise.all([params, searchParams, exerciseOptions()]);
  const plan = await getPlan(user.id, id);
  if (!plan) notFound();
  const ex = plan.explanation;
  const totalSets = plan.days.reduce((n, d) => n + d.exercises.reduce((m, e) => m + e.sets, 0), 0);

  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/app/workouts" className="font-semibold text-electric-deep hover:underline">
          Workouts
        </Link>{" "}
        / Plan
      </p>
      <PageHeader
        title={plan.name}
        description={`${SPLIT_LABELS[plan.split as SplitChoice] ?? plan.split} · ${plan.days.length} ${plan.days.length === 1 ? "day" : "days"} · ${totalSets} sets a week${plan.goal ? ` · ${GOAL_LABELS[plan.goal]}` : ""}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {plan.isActive ? (
              <Badge tone="success">Active plan</Badge>
            ) : (
              <form action={activatePlanAction}>
                <input type="hidden" name="planId" value={plan.id} />
                <Button size="sm">Set as active plan</Button>
              </form>
            )}
            <form action={duplicatePlanAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <Button size="sm" variant="secondary">
                Duplicate
              </Button>
            </form>
          </div>
        }
      />
      <Notices notice={sp.notice} error={sp.error} />

      {ex ? (
        <Card className="mb-5">
          <CardTitle>Why this plan</CardTitle>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-navy">
            {ex.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {ex.warnings.length ? (
            <div className="mt-4 space-y-2">
              {ex.warnings.map((w) => (
                <Alert key={w} tone="warn">
                  {w}
                </Alert>
              ))}
            </div>
          ) : null}
          {Object.keys(ex.weeklySets).length ? (
            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-wide text-navy-soft">Direct sets per week when generated</p>
              <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {CATEGORY_SLUGS.filter((c) => ex.weeklySets[c]).map((c) => (
                  <div key={c} className="rounded-xl bg-mist px-3 py-2">
                    <dt className="text-xs text-navy-soft">{CATEGORY_LABELS[c]}</dt>
                    <dd className="text-lg font-bold text-navy">{ex.weeklySets[c]}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-xs text-navy-soft">Each set is counted once, for the exercise&apos;s main muscle group. Compound lifts also train other groups.</p>
            </div>
          ) : null}
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-electric-deep">How to progress on this plan</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-navy">
              {ex.progression.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </details>
        </Card>
      ) : null}

      <div className="space-y-5">
        {plan.days.map((day) => {
          const used = day.exercises.map((e) => e.exerciseId);
          return (
            <Card key={day.id} id={`day-${day.id}`} className="scroll-mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{day.name}</CardTitle>
                  <p className="text-sm text-navy-soft">
                    {day.weekday !== null ? `${WEEKDAYS[day.weekday]} · ` : ""}
                    {day.exercises.length} {day.exercises.length === 1 ? "exercise" : "exercises"}
                  </p>
                </div>
                <form action={startSessionAction}>
                  <input type="hidden" name="dayId" value={day.id} />
                  <input type="hidden" name="planId" value={plan.id} />
                  <Button size="sm" disabled={day.exercises.length === 0}>
                    Start this workout
                  </Button>
                </form>
              </div>

              {day.exercises.length === 0 ? <p className="mt-4 text-sm text-navy-soft">No exercises yet. Add one below.</p> : null}
              <ol className="mt-4 divide-y divide-line">
                {day.exercises.map((e, i) => (
                  <li key={e.id} className="py-3">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1">
                        <span className="font-semibold text-navy">
                          {i + 1}. {e.name}
                        </span>
                        <span className="text-sm text-navy-soft">
                          {e.sets} × {formatReps(e.repsMin, e.repsMax)} · rest {formatRest(e.restSeconds)} · <span className="font-semibold text-electric-deep">Edit</span>
                        </span>
                      </summary>
                      <div className="mt-3 rounded-xl bg-mist p-4">
                        <form action={updateExerciseAction} className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                          <input type="hidden" name="id" value={e.id} />
                          <input type="hidden" name="dayId" value={day.id} />
                          <input type="hidden" name="planId" value={plan.id} />
                          <input type="hidden" name="currentExerciseId" value={e.exerciseId} />
                          <label className="col-span-2 text-xs font-semibold text-navy-soft sm:col-span-6">
                            Exercise (choose another to replace it)
                            <span className="mt-1 block">
                              <ExerciseSelect options={options} name="exerciseId" defaultValue={e.exerciseId} exclude={used} label="Exercise" />
                            </span>
                          </label>
                          <label className="text-xs font-semibold text-navy-soft">
                            Sets
                            <input name="sets" type="number" min={1} max={LIMITS.setsPerExercise} defaultValue={e.sets} required className={`${smallInput} mt-1`} />
                          </label>
                          <label className="text-xs font-semibold text-navy-soft">
                            Reps from
                            <input name="repsMin" type="number" min={1} max={100} defaultValue={e.repsMin} required className={`${smallInput} mt-1`} />
                          </label>
                          <label className="text-xs font-semibold text-navy-soft">
                            Reps to
                            <input name="repsMax" type="number" min={1} max={100} defaultValue={e.repsMax} required className={`${smallInput} mt-1`} />
                          </label>
                          <label className="text-xs font-semibold text-navy-soft">
                            Rest (seconds)
                            <input name="restSeconds" type="number" min={0} max={600} step={5} defaultValue={e.restSeconds} required className={`${smallInput} mt-1`} />
                          </label>
                          <div className="col-span-2 flex items-end">
                            <Button size="sm" className="w-full">
                              Save changes
                            </Button>
                          </div>
                        </form>
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                          {(["up", "down"] as const).map((direction) => (
                            <form key={direction} action={moveExerciseAction}>
                              <input type="hidden" name="id" value={e.id} />
                              <input type="hidden" name="dayId" value={day.id} />
                              <input type="hidden" name="planId" value={plan.id} />
                              <input type="hidden" name="direction" value={direction} />
                              <Button size="sm" variant="secondary" disabled={direction === "up" ? i === 0 : i === day.exercises.length - 1}>
                                Move {direction}
                              </Button>
                            </form>
                          ))}
                          <form action={removeExerciseAction}>
                            <input type="hidden" name="id" value={e.id} />
                            <input type="hidden" name="dayId" value={day.id} />
                            <input type="hidden" name="planId" value={plan.id} />
                            <Button size="sm" variant="secondary">
                              Remove
                            </Button>
                          </form>
                          <ButtonLink href={`/app/exercises/${e.slug}`} size="sm" variant="secondary">
                            How to do it
                          </ButtonLink>
                        </div>
                      </div>
                    </details>
                  </li>
                ))}
              </ol>

              <div className="mt-2 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                <form action={addExerciseAction} className="flex gap-2">
                  <input type="hidden" name="dayId" value={day.id} />
                  <input type="hidden" name="planId" value={plan.id} />
                  <ExerciseSelect options={options} name="exerciseId" exclude={used} label={`Exercise to add to ${day.name}`} />
                  <Button size="sm" variant="secondary">
                    Add
                  </Button>
                </form>
                <details>
                  <summary className="cursor-pointer py-2 text-sm font-semibold text-electric-deep sm:text-right">Day settings</summary>
                  <form action={updateDayAction} className="mt-2 grid grid-cols-2 gap-2">
                    <input type="hidden" name="dayId" value={day.id} />
                    <input type="hidden" name="planId" value={plan.id} />
                    <input name="name" defaultValue={day.name} maxLength={60} required aria-label="Day name" className={smallInput} />
                    <select name="weekday" defaultValue={day.weekday ?? ""} aria-label="Weekday" className={smallInput}>
                      <option value="">No fixed weekday</option>
                      {WEEKDAYS.map((w, n) => (
                        <option key={w} value={n}>
                          {w}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" variant="secondary" className="col-span-2">
                      Save day
                    </Button>
                  </form>
                  <form action={deleteDayAction} className="mt-2">
                    <input type="hidden" name="dayId" value={day.id} />
                    <input type="hidden" name="planId" value={plan.id} />
                    <Button size="sm" variant="secondary" className="w-full">
                      Remove this day from the plan
                    </Button>
                  </form>
                </details>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-5">
        <CardTitle>Plan settings</CardTitle>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div className="space-y-3">
            <form action={renamePlanAction} className="flex gap-2">
              <input type="hidden" name="planId" value={plan.id} />
              <input name="name" defaultValue={plan.name} maxLength={60} required aria-label="Plan name" className={smallInput} />
              <Button size="sm" variant="secondary">
                Rename
              </Button>
            </form>
            <form action={addDayAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <Button size="sm" variant="secondary" disabled={plan.days.length >= LIMITS.daysPerPlan}>
                Add a training day
              </Button>
            </form>
          </div>
          <form action={deletePlanAction} className="space-y-3">
            <input type="hidden" name="planId" value={plan.id} />
            <label className="flex items-start gap-2.5 text-sm text-navy">
              <input type="checkbox" name="confirm" className={`${checkbox} mt-0.5`} />
              Delete this plan permanently. Workouts already logged with it are kept.
            </label>
            <Button size="sm" variant="danger">
              Delete plan
            </Button>
          </form>
        </div>
      </Card>
    </>
  );
}
