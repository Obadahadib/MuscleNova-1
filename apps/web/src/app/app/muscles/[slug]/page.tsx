import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseCard, ExerciseGrid } from "@/components/library/exercise-card";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";
import { ArticleLinks } from "@/components/research/parts";
import { getMuscle } from "@/server/library/service";
import { articlesForMuscleCategory, listArticles } from "@/server/research/service";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const muscle = await getMuscle((await params).slug, null);
  return { title: muscle?.name ?? "Muscle not found" };
}

export default async function MusclePage({ params }: Props) {
  const user = await requireUser();
  const muscle = await getMuscle((await params).slug, user.id);
  if (!muscle) notFound();
  const tagged = await articlesForMuscleCategory(muscle.category.slug, 4);
  // When no study concerns this muscle group in particular, show pooled research on building muscle in general.
  const research = tagged.length ? tagged : (await listArticles({ category: "hypertrophy", type: "meta_analysis" }, null, 3));

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-navy-soft">
        <Link href="/app/muscles" className="font-semibold text-electric hover:underline">
          Anatomy
        </Link>{" "}
        /{" "}
        <Link href={`/app/muscles#${muscle.category.slug}`} className="font-semibold text-electric hover:underline">
          {muscle.category.name}
        </Link>
        {muscle.parent ? (
          <>
            {" "}
            /{" "}
            <Link href={`/app/muscles/${muscle.parent.slug}`} className="font-semibold text-electric hover:underline">
              {muscle.parent.name}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">{muscle.name}</h1>
        <Badge tone="info">{muscle.category.name}</Badge>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardTitle>Location</CardTitle>
            <p className="mt-2 text-sm leading-relaxed text-navy">{muscle.location}</p>
            <h2 className="mt-5 text-base font-bold text-navy">Function</h2>
            <p className="mt-2 text-sm leading-relaxed text-navy">{muscle.function}</p>
            {muscle.origin || muscle.insertion ? (
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                {muscle.origin ? (
                  <div className="rounded-xl bg-canvas p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-navy-soft">Origin</dt>
                    <dd className="mt-1 text-sm text-navy">{muscle.origin}</dd>
                  </div>
                ) : null}
                {muscle.insertion ? (
                  <div className="rounded-xl bg-canvas p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-navy-soft">Insertion</dt>
                    <dd className="mt-1 text-sm text-navy">{muscle.insertion}</dd>
                  </div>
                ) : null}
              </dl>
            ) : null}
          </Card>

          {muscle.children.length > 0 ? (
            <Card>
              <CardTitle>Anatomical subdivisions</CardTitle>
              <ul className="mt-3 divide-y divide-line">
                {muscle.children.map((c) => (
                  <li key={c.id} className="py-3">
                    <Link href={`/app/muscles/${c.slug}`} className="font-semibold text-electric hover:underline">
                      {c.name}
                    </Link>
                    <p className="mt-0.5 text-sm text-navy-soft">{c.function}</p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {muscle.trainingNotes ? (
            <Card>
              <CardTitle>Training this muscle</CardTitle>
              <p className="mt-2 text-sm leading-relaxed text-navy">{muscle.trainingNotes}</p>
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          <Card>
            <CardTitle>Main movements</CardTitle>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {muscle.movements.map((m) => (
                <li key={m}>
                  <Badge>{m}</Badge>
                </li>
              ))}
            </ul>
          </Card>
          {muscle.commonMistakes.length > 0 ? (
            <Card>
              <CardTitle>Common training mistakes</CardTitle>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-navy marker:text-electric">
                {muscle.commonMistakes.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card>
            <CardTitle>Ask the {muscle.category.name} Coach</CardTitle>
            <p className="mt-2 text-sm text-navy-soft">Questions about training this muscle go to the {muscle.category.name} Coach.</p>
            <ButtonLink href={`/app/coaches/${muscle.category.slug}`} variant="secondary" size="sm" className="mt-3">
              Open the {muscle.category.name} Coach
            </ButtonLink>
          </Card>
          <Card>
            <CardTitle>Related research</CardTitle>
            <p className="mt-1 text-xs text-navy-soft">{tagged.length ? `Studies in the library that concern the ${muscle.category.name.toLowerCase()}.` : "No study in the library concerns this muscle group in particular. These cover muscle growth in general."}</p>
            {research.length ? (
              <div className="mt-3">
                <ArticleLinks articles={research} />
              </div>
            ) : (
              <p className="mt-3 text-sm text-navy-soft">No articles published yet.</p>
            )}
            <p className="mt-3 text-sm">
              <Link href={tagged.length ? `/app/research?muscle=${muscle.category.slug}` : "/app/research"} className="font-semibold text-electric hover:underline">
                Browse the research library
              </Link>
            </p>
          </Card>
        </div>
      </div>

      <section className="mt-8" aria-labelledby="primary">
        <h2 id="primary" className="mb-3 text-lg font-bold text-navy">
          Exercises that target {muscle.name}
        </h2>
        {muscle.primaryExercises.length === 0 ? (
          <EmptyState title="No exercise lists this as its primary muscle yet">Exercises that train it as a secondary muscle are shown below when available.</EmptyState>
        ) : (
          <ExerciseGrid>
            {muscle.primaryExercises.map((e) => (
              <ExerciseCard key={e.id} exercise={e} />
            ))}
          </ExerciseGrid>
        )}
      </section>

      {muscle.secondaryExercises.length > 0 ? (
        <section className="mt-8" aria-labelledby="secondary">
          <h2 id="secondary" className="mb-3 text-lg font-bold text-navy">
            Exercises that also work it
          </h2>
          <ExerciseGrid>
            {muscle.secondaryExercises.map((e) => (
              <ExerciseCard key={e.id} exercise={e} />
            ))}
          </ExerciseGrid>
        </section>
      ) : null}
    </>
  );
}
