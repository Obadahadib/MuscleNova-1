import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseCard, ExerciseGrid, FavoriteButton } from "@/components/library/exercise-card";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";
import { ArticleLinks } from "@/components/research/parts";
import { getExercise, isFavorite, recordView, relatedExercises } from "@/server/library/service";
import { articlesForExercise } from "@/server/research/service";
import { labels, type TrainingGoal } from "@/server/library/taxonomy";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const exercise = await getExercise((await params).slug);
  return { title: exercise?.name ?? "Exercise not found" };
}

function List({ items, ordered = false }: { items: string[]; ordered?: boolean }) {
  if (items.length === 0) return <p className="text-sm text-navy-soft">Nothing recorded yet.</p>;
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`space-y-2 pl-5 text-sm leading-relaxed text-navy ${ordered ? "list-decimal" : "list-disc"} marker:font-semibold marker:text-electric`}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </Tag>
  );
}

function Variations({ title, items }: { title: string; items: { slug: string; name: string; difficulty: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-sm font-bold text-navy">{title}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((v) => (
          <li key={v.slug}>
            <Link href={`/app/exercises/${v.slug}`} className="inline-flex rounded-xl border border-line bg-canvas px-3 py-1.5 text-sm font-semibold text-navy hover:border-electric hover:text-electric">
              {v.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function ExercisePage({ params }: Props) {
  const user = await requireUser();
  const exercise = await getExercise((await params).slug);
  if (!exercise) notFound();
  await recordView(user.id, exercise.id);
  const [favorite, related, research] = await Promise.all([isFavorite(user.id, exercise.id), relatedExercises(exercise, user.id), articlesForExercise(exercise.id)]);
  const facts: [string, string][] = [
    ["Equipment", exercise.equipment.name],
    ["Difficulty", labels.difficulty[exercise.difficulty]],
    ["Exercise type", labels.exerciseType[exercise.exerciseType as keyof typeof labels.exerciseType] ?? exercise.exerciseType],
    ["Movement", exercise.mechanics === "compound" ? "Compound" : "Isolation"],
    ["Movement pattern", labels.pattern(exercise.movementPattern)],
    ["Training goals", exercise.goals.map((g) => labels.goal[g as TrainingGoal] ?? g).join(", ")],
  ];
  const hasVariations = exercise.easier.length + exercise.harder.length + exercise.alternatives.length > 0;

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-navy-soft">
        <Link href="/app/exercises" className="font-semibold text-electric hover:underline">
          Exercises
        </Link>{" "}
        /{" "}
        <Link href={`/app/exercises?category=${exercise.category.slug}`} className="font-semibold text-electric hover:underline">
          {exercise.category.name}
        </Link>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">{exercise.name}</h1>
          <p className="mt-2 max-w-2xl text-navy-soft">{exercise.description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <FavoriteButton exerciseId={exercise.id} isFavorite={favorite} name={exercise.name} withLabel />
          <ButtonLink href={`/app/exercises/compare?ids=${exercise.slug}`} variant="secondary" size="sm">
            Compare
          </ButtonLink>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardTitle>How to do it</CardTitle>
            <h3 className="mt-4 text-sm font-bold text-navy">Starting position</h3>
            <p className="mt-1 text-sm leading-relaxed text-navy">{exercise.startingPosition}</p>
            <h3 className="mb-2 mt-4 text-sm font-bold text-navy">Execution</h3>
            <List items={exercise.execution} ordered />
            <h3 className="mt-4 text-sm font-bold text-navy">Breathing</h3>
            <p className="mt-1 text-sm leading-relaxed text-navy">{exercise.breathing}</p>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardTitle>Common mistakes</CardTitle>
              <div className="mt-3">
                <List items={exercise.commonMistakes} />
              </div>
            </Card>
            <Card>
              <CardTitle>Safety</CardTitle>
              <div className="mt-3">
                <List items={exercise.safety} />
              </div>
            </Card>
          </div>

          {hasVariations ? (
            <Card>
              <CardTitle>Variations and alternatives</CardTitle>
              <div className="mt-4 space-y-4">
                <Variations title={labels.relation.easier} items={exercise.easier} />
                <Variations title={labels.relation.harder} items={exercise.harder} />
                <Variations title={labels.relation.alternative} items={exercise.alternatives} />
              </div>
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          <Card>
            <CardTitle>Muscles worked</CardTitle>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-navy-soft">Primary</dt>
                <dd className="mt-1">
                  {exercise.primaryMuscle ? (
                    <Link href={`/app/muscles/${exercise.primaryMuscle.slug}`} className="font-semibold text-electric hover:underline">
                      {exercise.primaryMuscle.name}
                    </Link>
                  ) : (
                    "Not set"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-navy-soft">Secondary</dt>
                <dd className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                  {exercise.secondaryMuscles.length === 0
                    ? "None"
                    : exercise.secondaryMuscles.map((m) => (
                        <Link key={m.slug} href={`/app/muscles/${m.slug}`} className="font-semibold text-electric hover:underline">
                          {m.name}
                        </Link>
                      ))}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardTitle>Suggested volume</CardTitle>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ["Sets", exercise.recommendedSets],
                ["Reps", exercise.recommendedReps],
                ["Rest", exercise.restInterval],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-canvas px-2 py-3">
                  <dt className="text-xs text-navy-soft">{k}</dt>
                  <dd className="mt-1 break-words text-sm font-bold leading-tight text-navy">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-navy-soft">General guidance, not a prescription. Adjust to your experience and how you recover.</p>
          </Card>

          <Card>
            <CardTitle>Details</CardTitle>
            <dl className="mt-3 divide-y divide-line text-sm">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2">
                  <dt className="text-navy-soft">{k}</dt>
                  <dd className="text-right font-semibold text-navy">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {research.length > 0 ? (
            <Card>
              <CardTitle>Related research</CardTitle>
              <div className="mt-3">
                <ArticleLinks articles={research} />
              </div>
            </Card>
          ) : null}

          <Alert tone="neutral">
            <strong>No demonstration media yet.</strong> MuscleNova only shows images or video it has the rights to use, and none has been added for this exercise.
          </Alert>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-8" aria-labelledby="related">
          <h2 id="related" className="mb-3 text-lg font-bold text-navy">
            More exercises for {exercise.primaryMuscle?.name}
          </h2>
          <ExerciseGrid>
            {related.map((e) => (
              <ExerciseCard key={e.id} exercise={e} />
            ))}
          </ExerciseGrid>
        </section>
      ) : null}

      <p className="mt-8 text-xs text-navy-soft">
        Educational content only. If you have pain, an injury or a medical condition, speak to a qualified healthcare professional before training.
      </p>
    </>
  );
}
