import type { Metadata } from "next";
import Link from "next/link";
import { setExerciseStatusAction } from "@/app/actions/library";
import { Button, ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { requireAdmin } from "@/server/auth/session";
import { listAllExercises } from "@/server/library/admin";
import { labels } from "@/server/library/taxonomy";

export const metadata: Metadata = { title: "Exercises" };

export default async function AdminExercisesPage({ searchParams }: { searchParams: Promise<{ q?: string; notice?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const { q = "", notice, error } = await searchParams;
  const all = await listAllExercises(admin);
  const needle = q.trim().toLowerCase();
  const rows = needle ? all.filter((e) => e.name.toLowerCase().includes(needle) || e.categorySlug.includes(needle)) : all;

  return (
    <>
      <PageHeader
        title="Exercises"
        description={`${all.length} exercises, ${all.filter((e) => e.status === "draft").length} in draft. Drafts are hidden from users.`}
        action={<ButtonLink href="/admin/exercises/new">New exercise</ButtonLink>}
      />
      <form className="mb-5 flex max-w-xl gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Search exercises
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search by name or category"
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-sm focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15"
        />
        <Button variant="secondary">Search</Button>
      </form>
      <div className="mb-5 space-y-3">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No exercises found">{q ? `Nothing matches “${q}”.` : "Create the first exercise."}</EmptyState>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {rows.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/exercises/${e.id}`} className="font-semibold text-navy hover:text-electric">
                    {e.name}
                  </Link>
                  {e.status === "draft" ? <Badge tone="warn">Draft</Badge> : <Badge tone="success">Published</Badge>}
                </p>
                <p className="text-xs text-navy-soft">
                  {e.categorySlug[0].toUpperCase() + e.categorySlug.slice(1)} · {labels.difficulty[e.difficulty]} · {e.equipmentName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <form action={setExerciseStatusAction}>
                  <input type="hidden" name="id" value={e.id} />
                  <input type="hidden" name="status" value={e.status === "draft" ? "published" : "draft"} />
                  <Button variant="ghost" size="sm">
                    {e.status === "draft" ? "Publish" : "Unpublish"}
                  </Button>
                </form>
                <ButtonLink href={`/admin/exercises/${e.id}`} variant="secondary" size="sm">
                  Edit
                </ButtonLink>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
