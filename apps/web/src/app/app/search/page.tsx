import type { Metadata } from "next";
import Link from "next/link";
import { ExerciseCard, ExerciseGrid } from "@/components/library/exercise-card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { ArticleCard } from "@/components/research/parts";
import { requireUser } from "@/server/auth/session";
import { searchLibrary } from "@/server/library/service";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const results = await searchLibrary(q, user.id);
  const total = results.exercises.length + results.muscles.length + results.articles.length;

  return (
    <>
      <PageHeader title="Search" description="Search across muscles, exercises and research articles. Foods and recipes have their own search on the Nutrition pages." />
      <form method="get" role="search" className="flex max-w-2xl gap-2">
        <label htmlFor="q" className="sr-only">
          Search MuscleNova
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          autoFocus={!q}
          placeholder="Try “squat”, “deltoid” or “protein”"
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15"
        />
        <Button>Search</Button>
      </form>

      <div className="mt-8">
        {q.length < 2 ? (
          <EmptyState title="Type at least two characters">Results appear here.</EmptyState>
        ) : total === 0 ? (
          <EmptyState title={`Nothing found for “${q}”`}>Check the spelling or try a more general word.</EmptyState>
        ) : (
          <div className="space-y-8">
            {results.muscles.length > 0 ? (
              <section aria-labelledby="s-muscles">
                <h2 id="s-muscles" className="mb-3 text-lg font-bold text-navy">
                  Muscles <span className="text-sm font-medium text-navy-soft">({results.muscles.length})</span>
                </h2>
                <ul className="grid gap-3 md:grid-cols-2">
                  {results.muscles.map((m) => (
                    <li key={m.slug} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/app/muscles/${m.slug}`} className="font-semibold text-navy hover:text-electric">
                          {m.name}
                        </Link>
                        <Badge tone="info">{m.categorySlug[0].toUpperCase() + m.categorySlug.slice(1)}</Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm text-navy-soft">{m.location}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {results.exercises.length > 0 ? (
              <section aria-labelledby="s-exercises">
                <h2 id="s-exercises" className="mb-3 text-lg font-bold text-navy">
                  Exercises <span className="text-sm font-medium text-navy-soft">({results.exercises.length})</span>
                </h2>
                <ExerciseGrid>
                  {results.exercises.map((e) => (
                    <ExerciseCard key={e.id} exercise={e} />
                  ))}
                </ExerciseGrid>
              </section>
            ) : null}
            {results.articles.length > 0 ? (
              <section aria-labelledby="s-research">
                <h2 id="s-research" className="mb-3 text-lg font-bold text-navy">
                  Research <span className="text-sm font-medium text-navy-soft">({results.articles.length})</span>
                </h2>
                <ul className="grid gap-4">
                  {results.articles.map((a) => (
                    <ArticleCard key={a.id} article={a} showBookmark={false} />
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </>
  );
}
