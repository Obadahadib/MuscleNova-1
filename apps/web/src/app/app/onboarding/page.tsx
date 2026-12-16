import type { Metadata } from "next";
import { OnboardingForm } from "@/components/forms/training-forms";
import { PageHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { getProfile } from "@/server/auth/service";
import { requireUser } from "@/server/auth/session";
import { listEquipment } from "@/server/library/service";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";
import { exerciseOptions } from "@/server/training/plans";
import { getTrainingProfile } from "@/server/training/profile";

export const metadata: Metadata = { title: "Training questionnaire" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const [profile, training, equipment, exercises] = await Promise.all([getProfile(user.id), getTrainingProfile(user.id), listEquipment(), exerciseOptions()]);
  return (
    <>
      <PageHeader title="Training questionnaire" description="Your answers shape the workout plans MuscleNova builds for you. You can change them at any time." />
      <div className="mb-5">
        <Alert tone="info">
          Plans are built by fixed rules from your answers and the exercise library, not by an AI model. They are a starting point, not a guarantee of results or medical advice.
        </Alert>
      </div>
      <OnboardingForm
        firstTime={!training}
        equipment={equipment.map((e) => ({ slug: e.slug, name: e.name }))}
        exerciseGroups={CATEGORY_SLUGS.map((category) => ({ category, exercises: exercises.filter((e) => e.categorySlug === category).map((e) => ({ slug: e.slug, name: e.name })) }))}
        values={{
          dateOfBirth: profile?.dateOfBirth ?? "",
          heightCm: profile?.heightCm ? String(Number(profile.heightCm)) : "",
          weightKg: profile?.weightKg ? String(Number(profile.weightKg)) : "",
          experience: profile?.experience ?? "",
          goal: profile?.goal ?? "",
          trainingDaysPerWeek: profile?.trainingDaysPerWeek ? String(profile.trainingDaysPerWeek) : "",
          sessionMinutes: String(training?.sessionMinutes ?? 60),
          location: training?.location ?? "gym",
          equipment: training?.equipment ?? [],
          preferredExercises: training?.preferredExercises ?? [],
          avoidedExercises: training?.avoidedExercises ?? [],
          limitations: training?.limitations ?? "",
          preferredSplit: training?.preferredSplit ?? "auto",
          priorities: training?.priorities ?? [],
        }}
      />
    </>
  );
}
