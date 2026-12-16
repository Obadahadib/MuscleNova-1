import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addSessionExerciseAction, completeSessionAction, deleteSessionAction, removeSessionExerciseAction } from "@/app/actions/training";
import { SetLogForm } from "@/components/forms/training-forms";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { Notices, checkbox, smallInput } from "@/components/ui/notices";
import { CATEGORY_LABELS, LIMITS, formatReps, formatRest } from "@/lib/training";
import { requireUser } from "@/server/auth/session";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";
import { exerciseOptions } from "@/server/training/plans";
import { getSession, type LoggedSet } from "@/server/training/sessions";

export const metadata: Metadata = { title: "Workout" };

const kg = (n: number) => (n === 0 ? "bodyweight" : `${n} kg`);
const describe = (sets: LoggedSet[]) => sets.map((s) => `${kg(s.weightKg)} × ${s.reps}`).join(", ");
const day = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const user = await requireUser();
  const [{ id }, sp, options] = await Promise.all([params, searchParams, exerciseOptions()]);
  const session = await getSession(user.id, id);
  if (!session) notFound();
  const used = session.exercises.map((e) => e.exerciseId);
  const allSets = session.exercises.flatMap((e) => e.sets);
  const volume = Math.round(allSets.reduce((n, s) => n + s.weightKg * s.reps, 0));

  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/app/workouts" className="font-semibold text-electric-deep hover:underline">
          Workouts
        </Link>{" "}
        / Workout
      </p>
      <PageHeader
        title={session.name}
        description={`${day(session.startedAt)} · ${allSets.length} ${allSets.length === 1 ? "set" : "sets"} logged · ${volume.toLocaleString("en-GB")} kg lifted`}
        action={<Badge tone={session.completedAt ? "success" : "info"}>{session.completedAt ? "Completed" : "In progress"}</Badge>}
      />
      <Notices notice={sp.notice} error={sp.error} />

      <div className="space-y-5">
        {session.exercises.length === 0 ? <Card><p className="text-sm text-navy-soft">This workout has no exercises yet. Add the first one below.</p></Card> : null}
        {session.exercises.map((e) => {
          const rowCount = Math.min(LIMITS.setsPerExercise, Math.max(e.targetSets, e.sets.length) + 1);
          const rows = Array.from({ length: rowCount }, (_, i) => ({ weightKg: e.sets[i] ? String(e.sets[i].weightKg) : "", reps: e.sets[i] ? String(e.sets[i].reps) : "" }));
          const previous = (e.previous?.sets ?? []).map((s) => ({ weightKg: String(s.weightKg), reps: String(s.reps) }));
          return (
            <Card key={e.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>
                    <Link href={`/app/exercises/${e.slug}`} className="hover:text-electric-deep">
                      {e.name}
                    </Link>
                  </CardTitle>
                  <p className="mt-0.5 text-sm text-navy-soft">
                    Target: {e.targetSets} {e.targetSets === 1 ? "set" : "sets"} of {formatReps(e.repsMin, e.repsMax)} · rest {formatRest(e.restSeconds)}
                  </p>
                </div>
                <form action={removeSessionExerciseAction}>
                  <input type="hidden" name="sessionExerciseId" value={e.id} />
                  <input type="hidden" name="sessionId" value={session.id} />
                  <Button size="sm" variant="secondary">
                    Remove
                  </Button>
                </form>
              </div>
              <p className="mt-3 rounded-xl bg-mist px-3 py-2 text-sm text-navy">
                {e.previous ? (
                  <>
                    <strong>Last time</strong> ({e.previous.date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}): {describe(e.previous.sets)}
                  </>
                ) : (
                  "No earlier record for this exercise. Today sets the baseline."
                )}
              </p>
              <div className="mt-4 max-w-md">
                <SetLogForm sessionExerciseId={e.id} rows={rows} previous={previous} />
              </div>
              <p className="mt-2 text-xs text-navy-soft">Leave the weight empty for bodyweight exercises. Empty rows are ignored.</p>
            </Card>
          );
        })}

        <Card>
          <CardTitle>Add an exercise</CardTitle>
          <form action={addSessionExerciseAction} className="mt-3 flex max-w-xl gap-2">
            <input type="hidden" name="sessionId" value={session.id} />
            <select name="exerciseId" defaultValue="" required aria-label="Exercise to add" className={smallInput}>
              <option value="">Choose an exercise…</option>
              {CATEGORY_SLUGS.map((c) => (
                <optgroup key={c} label={CATEGORY_LABELS[c]}>
                  {options
                    .filter((o) => o.categorySlug === c && !used.includes(o.id))
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <Button size="sm" variant="secondary">
              Add
            </Button>
          </form>
        </Card>

        <Card>
          <CardTitle>{session.completedAt ? "Workout notes" : "Finish workout"}</CardTitle>
          <form action={completeSessionAction} className="mt-3 space-y-3">
            <input type="hidden" name="sessionId" value={session.id} />
            <label className="block text-sm font-semibold text-navy">
              Notes (optional)
              <textarea name="notes" defaultValue={session.notes} maxLength={500} rows={3} className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-navy" placeholder="How did it go?" />
            </label>
            <Button>{session.completedAt ? "Save notes" : "Finish workout"}</Button>
            {session.completedAt ? null : <p className="text-xs text-navy-soft">Save the sets for each exercise first. A finished workout counts towards your progress and can still be corrected afterwards.</p>}
          </form>
          <form action={deleteSessionAction} className="mt-5 space-y-3 border-t border-line pt-4">
            <input type="hidden" name="sessionId" value={session.id} />
            <label className="flex items-start gap-2.5 text-sm text-navy">
              <input type="checkbox" name="confirm" className={`${checkbox} mt-0.5`} />
              Delete this workout and its sets permanently.
            </label>
            <Button size="sm" variant="danger">
              Delete workout
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
