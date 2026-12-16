import type { Metadata } from "next";
import Link from "next/link";
import { ArticleCard, SummaryNote, categoryLabel } from "@/components/research/parts";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Notices } from "@/components/ui/notices";
import { RESEARCH_CATEGORIES, RESEARCH_TYPES, RESEARCH_TYPE_INFO } from "@/lib/research";
import { requireUser } from "@/server/auth/session";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";
import { categoryCounts, cleanArticleFilters, listArticles, listBookmarks } from "@/server/research/service";

export const metadata: Metadata = { title: "Research library" };

const control = "h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15";
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Select({ name, label, value, children }: { name: string; label: string; value: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className="mb-1 block text-xs font-semibold text-navy-soft">
        {label}
      </label>
      <select id={`f-${name}`} name={name} defaultValue={value} className={control}>
        <option value="">Any</option>
        {children}
      </select>
    </div>
  );
}

export default async function ResearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const filters = cleanArticleFilters(sp);
  const saved = sp.saved === "1";
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const [results, counts] = await Promise.all([saved ? listBookmarks(user.id) : listArticles(filters, user.id), categoryCounts()]);
  const filtering = Boolean(filters.q || filters.category || filters.muscle || filters.type);
  const query = new URLSearchParams(Object.entries({ ...filters, saved: saved ? "1" : "" }).filter(([, v]) => v)).toString();
  const back = `/app/research${query ? `?${query}` : ""}`;
  const total = Object.keys(counts).length ? undefined : 0;

  return (
    <>
      <PageHeader
        title="Research library"
        description="Want to learn more and take a more science-based approach to your training? Explore summaries of published research, each linked to the original paper."
        action={
          <ButtonLink href={saved ? "/app/research" : "/app/research?saved=1"} variant="secondary" size="sm">
            {saved ? "Show all articles" : "My bookmarks"}
          </ButtonLink>
        }
      />
      <Notices notice={one("notice")} error={one("error")} />

      {saved ? null : (
        <>
          <form method="get" className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5" role="search" aria-label="Search research articles">
            <div className="flex gap-2">
              <label htmlFor="f-q" className="sr-only">
                Search articles
              </label>
              <input id="f-q" name="q" type="search" defaultValue={filters.q} maxLength={80} placeholder="Search by topic, title, author or journal" className={`${control} h-11 min-w-0 flex-1`} />
              <Button>Search</Button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Select name="category" label="Topic" value={filters.category}>
                {RESEARCH_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </Select>
              <Select name="muscle" label="Muscle group" value={filters.muscle}>
                {CATEGORY_SLUGS.map((c) => (
                  <option key={c} value={c}>
                    {cap(c)}
                  </option>
                ))}
              </Select>
              <Select name="type" label="Research type" value={filters.type}>
                {RESEARCH_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {RESEARCH_TYPE_INFO[t].label}
                  </option>
                ))}
              </Select>
            </div>
            {filtering ? (
              <p className="mt-3 text-sm">
                <Link href="/app/research" className="font-semibold text-electric hover:underline">
                  Clear search and filters
                </Link>
              </p>
            ) : null}
          </form>

          {filtering ? null : (
            <section aria-labelledby="topics" className="mt-6">
              <h2 id="topics" className="text-sm font-bold text-navy">
                Browse by topic
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {RESEARCH_CATEGORIES.filter((c) => counts[c]).map((c) => (
                  <li key={c}>
                    <Link href={`/app/research?category=${c}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold text-navy hover:border-electric hover:text-electric-deep">
                      {categoryLabel(c)}
                      <span className="text-xs font-medium text-navy-soft">{counts[c]}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/app/supplements" className="inline-flex items-center rounded-full border border-neon/50 bg-neon-tint px-3.5 py-1.5 text-sm font-semibold text-neon-ink hover:border-neon-ink">
                    Supplement guide
                  </Link>
                </li>
              </ul>
            </section>
          )}
        </>
      )}

      <section aria-labelledby="results" className="mt-6">
        <h2 id="results" className="mb-3 text-sm font-bold text-navy">
          {saved ? `Your bookmarks (${results.length})` : filtering ? `${results.length} ${results.length === 1 ? "article" : "articles"} found` : `All articles (${results.length})`}
        </h2>
        {results.length === 0 ? (
          <EmptyState title={saved ? "No bookmarks yet" : total === 0 ? "No articles published yet" : "No articles match"}>
            {saved ? "Use the bookmark button on any article to keep it here." : total === 0 ? "Articles will appear here once an administrator publishes them." : "Try a different word, or clear the filters."}
          </EmptyState>
        ) : (
          <ul className="grid gap-4">
            {results.map((a) => (
              <ArticleCard key={a.id} article={a} back={back} />
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 rounded-2xl border border-line bg-mist px-4 py-3 sm:px-5">
        <SummaryNote />
      </div>
    </>
  );
}
