import type { Metadata } from "next";
import Link from "next/link";
import { updateCategoryAction } from "@/app/actions/library";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { requireAdmin } from "@/server/auth/session";
import { getAnatomy } from "@/server/library/service";

export const metadata: Metadata = { title: "Anatomy" };

export default async function AdminMusclesPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireAdmin();
  const [{ notice, error }, anatomy] = await Promise.all([searchParams, getAnatomy()]);
  return (
    <>
      <PageHeader
        title="Anatomy"
        description="Edit category descriptions and each muscle's educational text. The five primary categories and each muscle's place in them are fixed."
      />
      <div className="mb-5 space-y-3">
        {notice ? <Alert tone="success">{notice}</Alert> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
      </div>
      <div className="space-y-5">
        {anatomy.map((c) => (
          <section key={c.slug} className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6" aria-labelledby={`c-${c.slug}`}>
            <h2 id={`c-${c.slug}`} className="text-lg font-bold text-navy">
              {c.name}
            </h2>
            <form action={updateCategoryAction} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
              <input type="hidden" name="slug" value={c.slug} />
              <div className="min-w-0 flex-1">
                <label htmlFor={`d-${c.slug}`} className="mb-1 block text-xs font-semibold text-navy-soft">
                  Category description
                </label>
                <textarea
                  id={`d-${c.slug}`}
                  name="description"
                  defaultValue={c.description}
                  rows={2}
                  required
                  minLength={10}
                  maxLength={600}
                  className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-navy focus:border-electric focus:outline-none focus:ring-4 focus:ring-electric/15"
                />
              </div>
              <Button variant="secondary" size="sm">
                Save description
              </Button>
            </form>
            <ul className="mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-2">
              {c.muscles.map((m) => (
                <li key={m.id} className="py-1 text-sm">
                  <Link href={`/admin/muscles/${m.id}`} className="font-semibold text-electric hover:underline">
                    {m.name}
                  </Link>
                  {m.children.length > 0 ? (
                    <ul className="ml-4 mt-1 space-y-1 border-l border-line pl-3">
                      {m.children.map((child) => (
                        <li key={child.id}>
                          <Link href={`/admin/muscles/${child.id}`} className="text-navy-soft hover:text-electric hover:underline">
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
