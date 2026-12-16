import type { Metadata } from "next";
import Link from "next/link";
import { ExerciseCard, ExerciseGrid } from "@/components/library/exercise-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";
import { cleanFilters, listEquipment, listExercises, listMuscleOptions, recentlyViewed } from "@/server/library/service";
import { CATEGORY_SLUGS, DIFFICULTIES, EQUIPMENT_KINDS, EXERCISE_TYPES, labels, MECHANICS, TRAINING_GOALS } from "@/server/library/taxonomy";

export const metadata: Metadata = { title: "Exercises" };

const selectClass = "h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15";

function Select({ name, label, value, children }: { name: string; label: string; value?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className="mb-1 block text-xs font-semibold text-navy-soft">
        {label}
      </label>
      <select id={`f-${name}`} name={name} defaultValue={value ?? ""} className={selectClass}>
        <option value="">Any</option>
        {children}
      </select>
    </div>
  );
}

export default async function ExercisesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const filters = cleanFilters(await searchParams);
  const [results, equipment, muscles, recent] = await Promise.all([listExercises(filters, user.id), listEquipment(), listMuscleOptions(), recentlyViewed(user.id, 3)]);
  const active = Object.entries(filters).filter(([, v]) => Boolean(v)).length;
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

  return (
    <>
      <PageHeader
        title="Exercise library"
        description="Search and filter exercises, save favorites, and tick two to four exercises to compare them side by side."
        action={
          <ButtonLink href={filters.favorites ? "/app/exercises" : "/app/exercises?favorites=1"} variant="secondary" size="sm">
            {filters.favorites ? "Show all exercises" : "My favorites"}
          </ButtonLink>
        }
      />

      <form method="get" className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5" role="search" aria-label="Filter exercises">
        {filters.favorites ? <input type="hidden" name="favorites" value="1" /> : null}
        <div className="flex gap-2">
          <label htmlFor="f-q" className="sr-only">
            Search exercises
          </label>
          <input id="f-q" name="q" type="search" defaultValue={filters.q ?? ""} placeholder="Search exercises by name" className={`${selectClass} h-11 min-w-0 flex-1`} />
          <Button>Search</Button>
        </div>
        <details className="mt-3" open={active > (filters.q ? 1 : 0)}>
          <summary className="cursor-pointer text-sm font-semibold text-electric">Filters</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select name="category" label="Muscle category" value={filters.category}>
              {CATEGORY_SLUGS.map((c) => (
                <option key={c} value={c}>
                  {cap(c)}
                </option>
              ))}
            </Select>
            <Select name="muscle" label="Specific muscle" value={filters.muscle}>
              {CATEGORY_SLUGS.map((c) => (
                <optgroup key={c} label={cap(c)}>
                  {muscles
                    .filter((m) => m.categorySlug === c)
                    .map((m) => (
                      <option key={m.id} value={m.slug}>
                        {m.parentId ? "– " : ""}
                        {m.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </Select>
            <Select name="equipment" label="Equipment" value={filters.equipment}>
              {equipment.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.name}
                </option>
              ))}
            </Select>
            <Select name="kind" label="Machine, free weights or bodyweight" value={filters.kind}>
              {EQUIPMENT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {labels.equipmentKind[k]}
                </option>
              ))}
            </Select>
            <Select name="difficulty" label="Difficulty" value={filters.difficulty}>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {labels.difficulty[d]}
                </option>
              ))}
            </Select>
            <Select name="mechanics" label="Compound or isolation" value={filters.mechanics}>
              {MECHANICS.map((m) => (
                <option key={m} value={m}>
                  {labels.mechanics[m]}
                </option>
              ))}
            </Select>
            <Select name="type" label="Exercise type" value={filters.type}>
              {EXERCISE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {labels.exerciseType[t]}
                </option>
              ))}
            </Select>
            <Select name="goal" label="Training goal" value={filters.goal}>
              {TRAINING_GOALS.map((g) => (
                <option key={g} value={g}>
                  {labels.goal[g]}
                </option>
              ))}
            </Select>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <Button size="sm">Apply filters</Button>
            {active > 0 ? (
              <Link href="/app/exercises" className="text-sm font-semibold text-navy-soft hover:text-navy">
                Clear all
              </Link>
            ) : null}
          </div>
        </details>
      </form>

      {recent.length > 0 && active === 0 ? (
        <section className="mt-8" aria-labelledby="recent">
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

      <section className="mt-8" aria-labelledby="results">
        <form id="compare" method="get" action="/app/exercises/compare" className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="results" className="text-lg font-bold text-navy">
            {filters.favorites ? "My favorites" : active ? "Results" : "All exercises"} <span className="text-sm font-medium text-navy-soft">({results.length})</span>
          </h2>
          {results.length > 1 ? (
            <Button variant="secondary" size="sm">
              Compare ticked exercises
            </Button>
          ) : null}
        </form>
        {results.length === 0 ? (
          <EmptyState title={filters.favorites && active === 1 ? "No favorites yet" : "No exercises match"}>
            {filters.favorites && active === 1 ? "Use the star on any exercise to save it here." : "Try removing a filter or searching for a different word."}
          </EmptyState>
        ) : (
          <ExerciseGrid>
            {results.map((e) => (
              <ExerciseCard key={e.id} exercise={e} compareForm="compare" />
            ))}
          </ExerciseGrid>
        )}
      </section>
    </>
  );
}
