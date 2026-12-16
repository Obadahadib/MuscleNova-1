import type { Metadata } from "next";
import { ExerciseForm } from "@/components/forms/library-forms";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { requireAdmin } from "@/server/auth/session";
import { exerciseFormData } from "@/server/library/admin-form";

export const metadata: Metadata = { title: "New exercise" };

export default async function NewExercisePage() {
  const admin = await requireAdmin();
  const data = (await exerciseFormData(admin, null))!;
  return (
    <>
      <PageHeader
        title="New exercise"
        description="New exercises start as drafts. Only describe technique you can stand behind; do not add demonstrations you do not have the rights to."
        action={
          <ButtonLink href="/admin/exercises" variant="secondary" size="sm">
            Back to list
          </ButtonLink>
        }
      />
      <ExerciseForm {...data} />
    </>
  );
}
