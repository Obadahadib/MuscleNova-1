import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Alert, EmptyState } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";
import { compareExercises, type ExerciseDetail } from "@/server/library/service";
import { labels, type TrainingGoal } from "@/server/library/taxonomy";

export const metadata: Metadata = { title: "Compare exercises" };

const rows: [string, (e: ExerciseDetail) => React.ReactNode][] = [
  ["Muscle category", (e) => e.category.name],
  ["Primary muscle", (e) => e.primaryMuscle?.name ?? "Not set"],
  ["Secondary muscles", (e) => e.secondaryMuscles.map((m) => m.name).join(", ") || "None"],
  ["Equipment", (e) => e.equipment.name],
  ["Difficulty", (e) => labels.difficulty[e.difficulty]],
  ["Compound or isolation", (e) => (e.mechanics === "compound" ? "Compound" : "Isolation")],
  ["Movement pattern", (e) => labels.pattern(e.movementPattern)],
  ["Exercise type", (e) => labels.exerciseType[e.exerciseType as keyof typeof labels.exerciseType] ?? e.exerciseType],
  ["Training goals", (e) => e.goals.map((g) => labels.goal[g as TrainingGoal] ?? g).join(", ")],
  ["Suggested sets", (e) => e.recommendedSets],
  ["Suggested reps", (e) => e.recommendedReps],
  ["Rest", (e) => e.restInterval],
  ["Execution steps", (e) => `${e.execution.length} steps`],
  [
    "Main safety point",
    (e) => e.safety[0] ?? "None recorded",
  ],
];

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  await requireUser();
  const { ids } = await searchParams;
  const requested = (Array.isArray(ids) ? ids : ids ? [ids] : []).flatMap((v) => v.split(","));
  const items = await compareExercises(requested);
  const tooMany = new Set(requested).size > 4;

  return (
    <>
      <PageHeader
        title="Compare exercises"
        description="See how exercises differ in the muscles they train, the equipment they need and how demanding they are."
        action={
          <ButtonLink href="/app/exercises" variant="secondary" size="sm">
            Back to exercises
          </ButtonLink>
        }
      />
      {tooMany ? (
        <div className="mb-4">
          <Alert tone="warn">Up to four exercises can be compared at once. The first four are shown.</Alert>
        </div>
      ) : null}
      {items.length < 2 ? (
        <EmptyState title={items.length === 1 ? `Pick at least one more exercise to compare with ${items[0].name}` : "Pick two to four exercises to compare"}>
          In the exercise library, tick “Compare” on the exercises you want, then choose “Compare ticked exercises”.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-card">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-canvas">
                <th scope="col" className="w-44 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-navy-soft">
                  Attribute
                </th>
                {items.map((e) => (
                  <th key={e.id} scope="col" className="px-4 py-3 align-bottom">
                    <Link href={`/app/exercises/${e.slug}`} className="font-display text-base font-bold text-navy hover:text-electric">
                      {e.name}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell]) => {
                const values = items.map((e) => cell(e));
                const differs = new Set(values.map(String)).size > 1;
                return (
                  <tr key={label} className="border-b border-line last:border-0">
                    <th scope="row" className="px-4 py-3 align-top font-semibold text-navy-soft">
                      {label}
                    </th>
                    {values.map((v, i) => (
                      <td key={items[i].id} className={`px-4 py-3 align-top ${differs ? "font-semibold text-navy" : "text-navy-soft"}`}>
                        {v}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-3 text-xs text-navy-soft">Rows where the exercises differ are shown in bold.</p>
        </div>
      )}
    </>
  );
}
