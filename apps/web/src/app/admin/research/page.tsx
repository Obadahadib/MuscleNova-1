import type { Metadata } from "next";
import Link from "next/link";
import { setArticleStatusAction } from "@/app/actions/research";
import { typeLabel } from "@/components/research/parts";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { Notices } from "@/components/ui/notices";
import { requireAdmin } from "@/server/auth/session";
import { listAllArticles, researchOverview } from "@/server/research/admin";

export const metadata: Metadata = { title: "Research library" };

export default async function AdminResearchPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const [sp, articles, overview] = await Promise.all([searchParams, listAllArticles(admin), researchOverview(admin)]);
  const stats = [
    { label: "Published", value: overview.published },
    { label: "Drafts", value: overview.drafts },
    { label: "Expert-reviewed", value: overview.reviewed },
    { label: "Member bookmarks", value: overview.bookmarks },
  ];
  return (
    <>
      <PageHeader
        title="Research library"
        description="Add, edit, publish and remove research articles. Every scientific publication needs a DOI or a link to the original, so members can check it."
        action={
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/admin/research/supplements" variant="secondary" size="sm">
              Supplements
            </ButtonLink>
            <ButtonLink href="/admin/research/new" size="sm">
              New article
            </ButtonLink>
          </div>
        }
      />
      <Notices notice={sp.notice} error={sp.error} />

      <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-surface px-4 py-3 shadow-card">
            <dt className="text-xs font-semibold text-navy-soft">{s.label}</dt>
            <dd className="mt-0.5 text-2xl font-bold text-navy">{s.value}</dd>
          </div>
        ))}
      </dl>

      {articles.length === 0 ? (
        <EmptyState title="No articles yet">Create the first article with the “New article” button.</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <ul className="divide-y divide-line">
            {articles.map((a) => {
              const published = a.status === "published";
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                  <div className="min-w-0 flex-1 basis-64">
                    <Link href={`/admin/research/${a.slug}`} className="text-sm font-semibold text-navy hover:text-electric-deep hover:underline">
                      {a.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-navy-soft">
                      {[typeLabel(a.researchType), a.journal, a.year].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {a.reviewStatus === "expert_reviewed" ? <Badge tone="info">Expert-reviewed</Badge> : null}
                    <Badge tone={published ? "success" : "warn"}>{published ? "Published" : "Draft"}</Badge>
                    <form action={setArticleStatusAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="status" value={published ? "draft" : "published"} />
                      <button className="text-xs font-semibold text-electric hover:underline" aria-label={`${published ? "Unpublish" : "Publish"}: ${a.title}`}>
                        {published ? "Unpublish" : "Publish"}
                      </button>
                    </form>
                    <Link href={`/admin/research/${a.slug}`} className="text-xs font-semibold text-electric hover:underline" aria-label={`Edit: ${a.title}`}>
                      Edit
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </>
  );
}
