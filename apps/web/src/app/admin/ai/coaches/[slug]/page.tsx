import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoachForm } from "@/components/forms/coach-forms";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { listCoachesForAdmin } from "@/server/ai/admin";
import { LIVE_MODELS, LIVE_PROVIDERS } from "@/server/ai/catalog";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Edit coach" };

export default async function EditCoachPage({ params }: { params: Promise<{ slug: string }> }) {
  const admin = await requireAdmin();
  const { slug } = await params;
  const coach = (await listCoachesForAdmin(admin)).find((c) => c.slug === slug);
  if (!coach) notFound();
  return (
    <>
      <PageHeader
        title={`Edit: ${coach.name}`}
        description={`This coach is tied to the ${coach.slug} category. Coaches cannot be added or removed: there are always exactly five.`}
        action={
          <div className="flex gap-2">
            <ButtonLink href={`/app/coaches/${coach.slug}`} variant="secondary" size="sm">
              View coach
            </ButtonLink>
            <ButtonLink href="/admin/ai" variant="secondary" size="sm">
              Back to AI coaches
            </ButtonLink>
          </div>
        }
      />
      <Card>
        <CoachForm
          values={{
            slug: coach.slug,
            name: coach.name,
            tagline: coach.tagline,
            description: coach.description,
            specialties: coach.specialties.join("\n"),
            systemPrompt: coach.systemPrompt,
            responseRules: coach.responseRules,
            provider: coach.provider,
            model: coach.model,
            defaultAvatar: coach.defaultAvatar,
            maxExercises: coach.retrieval.maxExercises,
            maxMuscles: coach.retrieval.maxMuscles,
            maxNotes: coach.retrieval.maxNotes,
            enabled: coach.enabled,
          }}
          providers={LIVE_PROVIDERS.map((p) => ({ id: p.id, label: p.label }))}
          models={LIVE_MODELS.map((m) => ({ id: m.id, label: `${m.label} — $${m.inputPerMTok} in / $${m.outputPerMTok} out per million tokens` }))}
        />
      </Card>
    </>
  );
}
