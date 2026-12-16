import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addReferenceAction, deleteArticleAction, linkExerciseAction, removeReferenceAction, setArticleStatusAction, unlinkExerciseAction } from "@/app/actions/research";
import { ArticleForm } from "@/components/forms/research-forms";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/feedback";
import { Notices, checkbox, smallInput } from "@/components/ui/notices";
import { requireAdmin } from "@/server/auth/session";
import { exerciseChoices } from "@/server/research/admin";
import { getArticle } from "@/server/research/service";

export const metadata: Metadata = { title: "Edit research article" };

export default async function AdminArticlePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const [{ slug }, sp, exercises] = await Promise.all([params, searchParams, exerciseChoices(admin)]);
  const article = await getArticle(slug, null, { includeDrafts: true });
  if (!article) notFound();
  const published = article.status === "published";
  const linked = article.exercises.map((e) => e.id);
  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/admin/research" className="font-semibold text-electric-deep hover:underline">
          Research library
        </Link>{" "}
        / Edit article
      </p>
      <PageHeader
        title={article.title}
        description={published ? "Published: members can see this article." : "Draft: only administrators can see this article."}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={published ? "success" : "warn"}>{published ? "Published" : "Draft"}</Badge>
            {published ? (
              <Link href={`/app/research/${article.slug}`} className="text-sm font-semibold text-electric hover:underline">
                View as member
              </Link>
            ) : null}
            <form action={setArticleStatusAction}>
              <input type="hidden" name="id" value={article.id} />
              <input type="hidden" name="slug" value={article.slug} />
              <input type="hidden" name="back" value="article" />
              <input type="hidden" name="status" value={published ? "draft" : "published"} />
              <Button size="sm">{published ? "Unpublish" : "Publish"}</Button>
            </form>
          </div>
        }
      />
      <Notices notice={sp.notice} error={sp.error} />

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardTitle>Article</CardTitle>
          <div className="mt-4">
            <ArticleForm
              values={{
                id: article.id,
                title: article.title,
                slug: article.slug,
                authors: article.authors.join("\n"),
                journal: article.journal,
                year: article.year ? String(article.year) : "",
                researchType: article.researchType,
                summary: article.summary,
                keyFindings: article.keyFindings.join("\n"),
                limitations: article.limitations.join("\n"),
                practicalImplications: article.practicalImplications.join("\n"),
                doi: article.doi ?? "",
                sourceUrl: article.sourceUrl,
                fullTextUrl: article.fullTextUrl ?? "",
                pmid: article.pmid ?? "",
                categories: article.categories,
                tags: article.tags.join(", "),
                muscleCategories: article.muscleCategories,
                reviewStatus: article.reviewStatus,
              }}
            />
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card id="references" className="scroll-mt-6">
            <CardTitle>References</CardTitle>
            <p className="mt-1 text-xs text-navy-soft">Other publications this article cites. Add only references you have checked.</p>
            {article.references.length === 0 ? <p className="mt-3 text-sm text-navy-soft">No references added.</p> : null}
            <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm text-navy">
              {article.references.map((r) => (
                <li key={r.id} className="break-words">
                  {r.citation}
                  {r.doi ? <span className="block text-xs text-navy-soft">doi:{r.doi}</span> : r.url ? <span className="block break-all text-xs text-navy-soft">{r.url}</span> : null}
                  <form action={removeReferenceAction} className="mt-1">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="slug" value={article.slug} />
                    <button className="text-xs font-semibold text-danger hover:underline" aria-label={`Remove reference: ${r.citation.slice(0, 60)}`}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ol>
            <form action={addReferenceAction} className="mt-3 space-y-2 border-t border-line pt-4">
              <input type="hidden" name="articleId" value={article.id} />
              <input type="hidden" name="slug" value={article.slug} />
              <label className="block text-xs font-semibold text-navy-soft">
                Full reference
                <textarea name="citation" required maxLength={600} rows={3} className={`${smallInput} mt-1 h-auto py-2`} placeholder="Authors. Title. Journal. Year." />
              </label>
              <label className="block text-xs font-semibold text-navy-soft">
                DOI (optional)
                <input name="doi" maxLength={200} className={`${smallInput} mt-1`} />
              </label>
              <label className="block text-xs font-semibold text-navy-soft">
                Link (optional, if there is no DOI)
                <input name="url" type="url" maxLength={500} placeholder="https://" className={`${smallInput} mt-1`} />
              </label>
              <Button size="sm" variant="secondary">
                Add reference
              </Button>
            </form>
          </Card>

          <Card id="exercises" className="scroll-mt-6">
            <CardTitle>Related exercises</CardTitle>
            <p className="mt-1 text-xs text-navy-soft">Shown on the article and on each exercise&apos;s page.</p>
            {article.exercises.length === 0 ? <p className="mt-3 text-sm text-navy-soft">No exercises linked.</p> : null}
            <ul className="mt-3 divide-y divide-line">
              {article.exercises.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 font-semibold text-navy">
                    {e.name}
                    {e.status !== "published" ? <span className="ml-2 text-xs font-medium text-warn-ink">Draft exercise</span> : null}
                  </span>
                  <form action={unlinkExerciseAction}>
                    <input type="hidden" name="articleId" value={article.id} />
                    <input type="hidden" name="slug" value={article.slug} />
                    <input type="hidden" name="exerciseId" value={e.id} />
                    <button className="text-xs font-semibold text-danger hover:underline" aria-label={`Remove link to ${e.name}`}>
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
            <form action={linkExerciseAction} className="mt-3 flex items-end gap-2 border-t border-line pt-4">
              <input type="hidden" name="articleId" value={article.id} />
              <input type="hidden" name="slug" value={article.slug} />
              <label className="block min-w-0 flex-1 text-xs font-semibold text-navy-soft">
                Exercise
                <select name="exerciseId" defaultValue="" required className={`${smallInput} mt-1`}>
                  <option value="">Choose an exercise…</option>
                  {exercises
                    .filter((e) => !linked.includes(e.id))
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                </select>
              </label>
              <Button size="sm" variant="secondary">
                Link
              </Button>
            </form>
          </Card>

          <Card id="delete" className="scroll-mt-6">
            <CardTitle>Delete article</CardTitle>
            <p className="mt-1 text-sm text-navy-soft">Removes the article, its references, its exercise links and members&apos; bookmarks of it. This cannot be undone. To hide it instead, unpublish it.</p>
            <form action={deleteArticleAction} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={article.id} />
              <input type="hidden" name="slug" value={article.slug} />
              <label className="flex items-center gap-2.5 text-sm text-navy">
                <input type="checkbox" name="confirm" className={checkbox} />
                I understand this cannot be undone
              </label>
              <Button size="sm" variant="danger">
                Delete article
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
