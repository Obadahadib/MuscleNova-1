import type { Metadata } from "next";
import Link from "next/link";
import { NutritionProfileForm } from "@/components/forms/nutrition-forms";
import { EstimateNote, NutritionTabs } from "@/components/nutrition/parts";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { requireUser } from "@/server/auth/session";
import { getNutritionProfile, getTargets } from "@/server/nutrition/profile";

export const metadata: Metadata = { title: "Nutrition targets" };

export default async function NutritionProfilePage() {
  const user = await requireUser();
  const [profile, state] = await Promise.all([getNutritionProfile(user.id), getTargets(user.id)]);
  const bodyMissing = state.ready ? [] : state.missing.filter((m) => m !== "nutrition profile");
  return (
    <>
      <PageHeader title="Nutrition targets" description="Your daily calorie, macronutrient and water estimates, and the details they are based on." />
      <NutritionTabs current="/app/nutrition/profile" />
      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardTitle>Nutrition profile</CardTitle>
          <p className="mb-4 mt-1 text-sm text-navy-soft">
            Age, height and weight come from{" "}
            <Link href="/app/profile" className="font-semibold text-electric-deep hover:underline">
              your profile
            </Link>
            .
          </p>
          <NutritionProfileForm values={{ sex: profile?.sex ?? "", activityLevel: profile?.activityLevel ?? "moderate", goal: profile?.goal ?? "maintain", diet: profile?.diet ?? "none", allergens: profile?.allergens ?? [] }} />
        </Card>
        <Card className="lg:col-span-2">
          <CardTitle>Your daily estimates</CardTitle>
          {state.ready ? (
            <>
              <dl className="mt-3 divide-y divide-line text-sm">
                {[
                  ["Calories", `${state.targets.kcal.toLocaleString("en-GB")} kcal`],
                  ["Protein", `${state.targets.proteinG} g`],
                  ["Carbohydrate", `${state.targets.carbsG} g`],
                  ["Fat", `${state.targets.fatG} g`],
                  ["Fibre", `${state.targets.fiberG} g`],
                  ["Water", `about ${state.targets.waterLitres} litres`],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2.5">
                    <dt className="text-navy-soft">{k}</dt>
                    <dd className="font-bold text-navy">{v}</dd>
                  </div>
                ))}
              </dl>
              <h3 className="mt-4 text-sm font-bold text-navy">How these were worked out</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-navy">
                <li>
                  Resting energy use: about {state.targets.restingKcal.toLocaleString("en-GB")} kcal a day, from the Mifflin-St Jeor equation using your age, height and weight.
                </li>
                <li>Maintenance: about {state.targets.maintenanceKcal.toLocaleString("en-GB")} kcal a day, after multiplying by a standard factor for your activity level.</li>
                {state.targets.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
                <li>Fibre is set at about 14 g per 1,000 kcal and water at about 35 ml per kg of body weight, both common general guidelines.</li>
              </ul>
              <div className="mt-4">
                <EstimateNote />
              </div>
            </>
          ) : (
            <div className="mt-3 space-y-3">
              <Alert tone="info">
                {bodyMissing.length ? (
                  <>
                    Add your {bodyMissing.join(", ")} on{" "}
                    <Link href="/app/profile" className="font-semibold underline">
                      your profile
                    </Link>
                    {state.missing.includes("nutrition profile") ? ", then save the form on this page." : "."}
                  </>
                ) : (
                  "Save the form on this page to see your estimates."
                )}
              </Alert>
              <EstimateNote />
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
