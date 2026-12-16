import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleLinks, BookmarkButton, ReviewBadge, SummaryNote, TypeBadge, categoryLabel, typeLabel } from "@/components/research/parts";
import { buttonClass } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Notices } from "@/components/ui/notices";
import { RESEARCH_TYPE_INFO, doiUrl, type ResearchType } from "@/lib/research";
import { listCoaches } from "@/server/ai/service";
import { requireUser } from "@/server/auth/session";
import { getArticle } from "@/server/research/service";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug, null);
  return { title: article ? article.title : "Article not found" };
}

function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-navy marker:text-electric">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export default async function ArticlePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const user = await requireUser();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const article = await getArticle(slug, user.id);
  if (!article) notFound();
  const coaches = (await listCoaches(user.id)).filter((c) => c.enabled && article.muscleCategories.includes(c.slug));
  const info = RESEARCH_TYPE_INFO[article.researchType as ResearchType];
  const isPublication = article.researchType !== "expert_article";
  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

  return (
    <>
      <p className="mb-3 text-sm text-navy-soft">
        <Link href="/app/research" className="font-semibold text-electric-deep hover:underline">
          Research library
        </Link>{" "}
        / {typeLabel(article.researchType)}
      </p>
      <Notices notice={sp.notice} error={sp.error} />

      <header className="mb-6">
        <div className="mb-3 flex flex-wrap gap-1.5">
          <TypeBadge type={article.researchType} />
          <ReviewBadge status={article.reviewStatus} />
        </div>
        <h1 className="max-w-4xl text-2xl font-bold leading-tight text-navy sm:text-3xl">{article.title}</h1>
        {article.authors.length ? <p className="mt-3 max-w-4xl text-sm text-navy">{article.authors.join(", ")}</p> : null}
        <p className="mt-1 text-sm text-navy-soft">
          {[article.journal, article.year].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {article.sourceUrl ? (
            <a href={article.sourceUrl} {...external} className={buttonClass({ size: "sm" })}>
              Read the original publication<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
          {article.fullTextUrl ? (
            <a href={article.fullTextUrl} {...external} className={buttonClass({ variant: "secondary", size: "sm" })}>
              Free full text<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null}
          <BookmarkButton articleId={article.id} bookmarked={article.bookmarked} title={article.title} back={`/app/research/${article.slug}`} withLabel />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardTitle>Summary</CardTitle>
            <p className="mt-3 text-sm leading-relaxed text-navy">{article.summary}</p>
            <div className="mt-4 border-t border-line pt-3">
              <SummaryNote />
            </div>
          </Card>
          {article.keyFindings.length ? (
            <Card>
              <CardTitle>Key findings</CardTitle>
              <Points items={article.keyFindings} />
            </Card>
          ) : null}
          {article.limitations.length ? (
            <Card>
              <CardTitle>Limitations</CardTitle>
              <p className="mt-1 text-xs text-navy-soft">What this publication cannot tell us.</p>
              <Points items={article.limitations} />
            </Card>
          ) : null}
          {article.practicalImplications.length ? (
            <Card>
              <CardTitle>What it means in practice</CardTitle>
              <p className="mt-1 text-xs text-navy-soft">MuscleNova&apos;s reading of the findings. General guidance, not a personal prescription.</p>
              <Points items={article.practicalImplications} />
            </Card>
          ) : null}
          <Card id="references" className="scroll-mt-6">
            <CardTitle>References</CardTitle>
            {isPublication ? (
              <p className="mt-3 break-words text-sm leading-relaxed text-navy">
                {article.authors.length ? `${article.authors.join(", ")}. ` : ""}
                {article.title}. <em>{article.journal}</em>
                {article.year ? `. ${article.year}` : ""}.
                {article.doi ? (
                  <>
                    {" "}
                    <a href={doiUrl(article.doi)} {...external} className="font-semibold text-electric-deep hover:underline">
                      doi:{article.doi}
                    </a>
                  </>
                ) : null}
              </p>
            ) : null}
            {article.references.length ? (
              <ol className="mt-4 list-decimal space-y-2.5 border-t border-line pt-4 pl-5 text-sm leading-relaxed text-navy">
                {article.references.map((r) => (
                  <li key={r.id} className="break-words">
                    {r.citation}
                    {r.doi ? (
                      <>
                        {" "}
                        <a href={doiUrl(r.doi)} {...external} className="font-semibold text-electric-deep hover:underline">
                          doi:{r.doi}
                        </a>
                      </>
                    ) : r.url ? (
                      <>
                        {" "}
                        <a href={r.url} {...external} className="font-semibold text-electric-deep hover:underline">
                          Link
                        </a>
                      </>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : isPublication ? (
              <p className="mt-3 text-xs text-navy-soft">The studies this paper cites are listed in the original publication.</p>
            ) : (
              <p className="mt-3 text-sm text-navy-soft">No references have been added to this article.</p>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          {info ? (
            <div className="rounded-2xl border border-electric/25 bg-electric-tint p-5 sm:p-6">
              <CardTitle>How strong is this kind of evidence?</CardTitle>
              <p className="mt-2 text-sm font-semibold text-navy">{info.label}</p>
              <p className="mt-1 text-sm leading-relaxed text-navy">{info.strength}</p>
            </div>
          ) : null}
          <Card>
            <CardTitle>Details</CardTitle>
            <dl className="mt-3 space-y-3 text-sm">
              {article.doi ? (
                <div>
                  <dt className="text-xs font-semibold text-navy-soft">DOI</dt>
                  <dd className="break-all">
                    <a href={doiUrl(article.doi)} {...external} className="font-semibold text-electric-deep hover:underline">
                      {article.doi}
                    </a>
                  </dd>
                </div>
              ) : null}
              {article.pmid ? (
                <div>
                  <dt className="text-xs font-semibold text-navy-soft">PubMed</dt>
                  <dd>
                    <a href={`https://pubmed.ncbi.nlm.nih.gov/${article.pmid}/`} {...external} className="font-semibold text-electric-deep hover:underline">
                      PMID {article.pmid}
                    </a>
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs font-semibold text-navy-soft">Topics</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {article.categories.map((c) => (
                    <Link key={c} href={`/app/research?category=${c}`} className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold text-navy hover:border-electric">
                      {categoryLabel(c)}
                    </Link>
                  ))}
                </dd>
              </div>
              {article.muscleCategories.length ? (
                <div>
                  <dt className="text-xs font-semibold text-navy-soft">Muscle groups</dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {article.muscleCategories.map((m) => (
                      <Link key={m} href={`/app/research?muscle=${m}`} className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold text-navy hover:border-electric">
                        {cap(m)}
                      </Link>
                    ))}
                  </dd>
                </div>
              ) : null}
              {article.tags.length ? (
                <div>
                  <dt className="text-xs font-semibold text-navy-soft">Tags</dt>
                  <dd className="text-navy-soft">{article.tags.join(", ")}</dd>
                </div>
              ) : null}
            </dl>
          </Card>
          {article.exercises.length ? (
            <Card>
              <CardTitle>Related exercises</CardTitle>
              <ul className="mt-3 space-y-2 text-sm">
                {article.exercises.map((e) => (
                  <li key={e.id}>
                    <Link href={`/app/exercises/${e.slug}`} className="font-semibold text-electric-deep hover:underline">
                      {e.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card>
            <CardTitle>Ask a coach</CardTitle>
            {coaches.length ? (
              <ul className="mt-3 space-y-2 text-sm">
                {coaches.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/app/coaches/${c.slug}`} className="font-semibold text-electric-deep hover:underline">
                      {c.name}
                    </Link>
                    <span className="block text-xs text-navy-soft">{c.tagline}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-navy-soft">
                This article applies to training in general.{" "}
                <Link href="/app/coaches" className="font-semibold text-electric-deep hover:underline">
                  Choose a coach
                </Link>{" "}
                for the muscle group you are working on.
              </p>
            )}
          </Card>
          {article.related.length ? (
            <Card>
              <CardTitle>Related studies</CardTitle>
              <div className="mt-3">
                <ArticleLinks articles={article.related} />
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
