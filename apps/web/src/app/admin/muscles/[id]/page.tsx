import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { MuscleForm } from "@/components/forms/library-forms";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { requireAdmin } from "@/server/auth/session";
import { getDb, schema } from "@/server/db/client";

export const metadata: Metadata = { title: "Edit muscle" };

export default async function EditMusclePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await getDb();
  const [m] = await db.select().from(schema.muscles).where(eq(schema.muscles.id, id));
  if (!m) notFound();
  return (
    <>
      <PageHeader
        title={`Edit: ${m.name}`}
        description={`Category: ${m.categorySlug[0].toUpperCase() + m.categorySlug.slice(1)}. Exercises are linked to this muscle from each exercise's own page.`}
        action={
          <div className="flex gap-2">
            <ButtonLink href={`/app/muscles/${m.slug}`} variant="secondary" size="sm">
              View page
            </ButtonLink>
            <ButtonLink href="/admin/muscles" variant="secondary" size="sm">
              Back to anatomy
            </ButtonLink>
          </div>
        }
      />
      <Card>
        <MuscleForm
          values={{
            id: m.id,
            name: m.name,
            location: m.location,
            function: m.function,
            origin: m.origin ?? "",
            insertion: m.insertion ?? "",
            movements: m.movements.join("\n"),
            trainingNotes: m.trainingNotes,
            commonMistakes: m.commonMistakes.join("\n"),
          }}
        />
      </Card>
    </>
  );
}
