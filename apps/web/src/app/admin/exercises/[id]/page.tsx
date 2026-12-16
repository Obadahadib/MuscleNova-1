import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteExerciseAction } from "@/app/actions/library";
import { ExerciseForm } from "@/components/forms/library-forms";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { requireAdmin } from "@/server/auth/session";
import { exerciseFormData } from "@/server/library/admin-form";

export const metadata: Metadata = { title: "Edit exercise" };

export default async function EditExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const data = await exerciseFormData(admin, (await params).id);
  if (!data) notFound();
  const { values } = data;
  return (
    <>
      <PageHeader
        title={`Edit: ${values.name}`}
        action={
          <div className="flex gap-2">
            {values.status === "published" ? (
              <ButtonLink href={`/app/exercises/${values.slug}`} variant="secondary" size="sm">
                View page
              </ButtonLink>
            ) : null}
            <ButtonLink href="/admin/exercises" variant="secondary" size="sm">
              Back to list
            </ButtonLink>
          </div>
        }
      />
      <ExerciseForm {...data} />

      <Card className="mt-8 border-danger/30">
        <CardTitle className="text-danger">Delete exercise</CardTitle>
        <p className="mb-4 mt-1 text-sm text-navy-soft">This permanently removes the exercise, along with members&apos; favorites and viewing history for it, its place in any saved workout plan, and its links to research articles. It cannot be undone.</p>
        <form action={deleteExerciseAction} className="flex flex-wrap items-center gap-4">
          <input type="hidden" name="id" value={values.id!} />
          <label className="flex items-center gap-2 text-sm text-navy">
            <input type="checkbox" name="confirm" required className="size-4 accent-danger" />
            Yes, permanently delete “{values.name}”
          </label>
          <Button variant="danger" size="sm">
            Delete exercise
          </Button>
        </form>
      </Card>
    </>
  );
}
