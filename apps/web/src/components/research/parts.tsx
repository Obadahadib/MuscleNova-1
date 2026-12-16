import Link from "next/link";
import { toggleBookmarkAction } from "@/app/actions/research";
import { Badge } from "@/components/ui/feedback";
import { RESEARCH_CATEGORY_LABELS, RESEARCH_TYPE_INFO, authorLine, type ResearchCategory, type ResearchType } from "@/lib/research";
import type { ArticleCard as Card } from "@/server/research/service";

export const typeLabel = (type: string) => RESEARCH_TYPE_INFO[type as ResearchType]?.label ?? type;
export const categoryLabel = (slug: string) => RESEARCH_CATEGORY_LABELS[slug as ResearchCategory] ?? slug;

/** Systematic evidence in blue, single studies and opinion in grey: the badge never implies quality by colour alone. */
export function TypeBadge({ type }: { type: string }) {
  const pooled = type === "meta_analysis" || type === "systematic_review";
  return <Badge tone={pooled ? "info" : "neutral"}>{typeLabel(type)}</Badge>;
}

export function ReviewBadge({ status }: { status: string }) {
  return status === "expert_reviewed" ? <Badge tone="success">Expert-reviewed summary</Badge> : <Badge tone="warn">Summary not expert-reviewed</Badge>;
}

export function BookmarkButton({ articleId, bookmarked, title, back, withLabel = false }: { articleId: string; bookmarked: boolean; title: string; back: string; withLabel?: boolean }) {
  return (
    <form action={toggleBookmarkAction}>
      <input type="hidden" name="articleId" value={articleId} />
      <input type="hidden" name="back" value={back} />
      <button
        type="submit"
        aria-pressed={bookmarked}
        aria-label={bookmarked ? `Remove bookmark: ${title}` : `Bookmark: ${title}`}
        title={bookmarked ? "Remove bookmark" : "Bookmark"}
        className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border px-2.5 text-sm font-semibold transition-colors ${
          bookmarked ? "border-neon/50 bg-neon-tint text-neon-ink" : "border-line bg-surface text-navy-soft hover:bg-mist hover:text-navy"
        }`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill={bookmarked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 3.5h12v17l-6-4.2-6 4.2z" />
        </svg>
        {withLabel ? (bookmarked ? "Bookmarked" : "Bookmark") : null}
      </button>
    </form>
  );
}

export function ArticleCard({ article, back, showBookmark = true }: { article: Card; back?: string; showBookmark?: boolean }) {
  return (
    <li className="rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-electric/40 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap gap-1.5">
            <TypeBadge type={article.researchType} />
            {article.reviewStatus === "expert_reviewed" ? <ReviewBadge status={article.reviewStatus} /> : null}
          </div>
          <h3 className="text-base font-bold leading-snug text-navy">
            <Link href={`/app/research/${article.slug}`} className="hover:text-electric-deep hover:underline">
              {article.title}
            </Link>
          </h3>
          <p className="mt-1 text-xs text-navy-soft">
            {authorLine(article.authors)}
            {article.journal ? ` · ${article.journal}` : ""}
            {article.year ? ` · ${article.year}` : ""}
          </p>
        </div>
        {showBookmark && back ? <BookmarkButton articleId={article.id} bookmarked={article.bookmarked} title={article.title} back={back} /> : null}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-navy-soft">{article.summary}</p>
      <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-navy-soft">
        {article.categories.map((c) => (
          <Link key={c} href={`/app/research?category=${c}`} className="hover:text-electric-deep hover:underline">
            {categoryLabel(c)}
          </Link>
        ))}
      </p>
    </li>
  );
}

/** A short list of article links for muscle, exercise and supplement pages. */
export function ArticleLinks({ articles }: { articles: Pick<Card, "slug" | "title" | "journal" | "year" | "researchType">[] }) {
  return (
    <ul className="divide-y divide-line">
      {articles.map((a) => (
        <li key={a.slug} className="py-3 first:pt-0 last:pb-0">
          <Link href={`/app/research/${a.slug}`} className="text-sm font-semibold text-electric-deep hover:underline">
            {a.title}
          </Link>
          <p className="mt-0.5 text-xs text-navy-soft">
            {typeLabel(a.researchType)}
            {a.journal ? ` · ${a.journal}` : ""}
            {a.year ? ` · ${a.year}` : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Shown wherever summaries appear, so nobody mistakes them for expert-reviewed text. */
export function SummaryNote() {
  return (
    <p className="text-xs leading-relaxed text-navy-soft">
      Study details come from the publishers&apos; records. The summaries are MuscleNova&apos;s own, drafted with AI assistance from the published abstracts, and have not been reviewed by an expert unless marked. They are educational, not
      medical advice: read the original paper before relying on a finding.
    </p>
  );
}
