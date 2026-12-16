import type { Metadata } from "next";
import Link from "next/link";
import { generateMealPlanAction } from "@/app/actions/nutrition";
import { EstimateNote, NutritionTabs } from "@/components/nutrition/parts";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/feedback";
import { Notices } from "@/components/ui/notices";
import { requireUser } from "@/server/auth/session";
import { MEAL_PLAN_LIMIT, listMealPlans } from "@/server/nutrition/meal-plans";
import { getTargets } from "@/server/nutrition/profile";

export const metadata: Metadata = { title: "Meal plans" };

export default async function MealPlansPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string }> }) {
  const user = await requireUser();
  const [sp, plans, state] = await Promise.all([searchParams, listMealPlans(user.id), getTargets(user.id)]);
  return (
    <>
      <PageHeader title="Meal plans" description="A day or a week of meals built from the recipe collection, with a shopping list." />
      <NutritionTabs current="/app/nutrition/meal-plans" />
      <Notices notice={sp.notice} error={sp.error} />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardTitle>Your meal plans</CardTitle>
          {plans.length === 0 ? (
            <p className="mt-2 text-sm text-navy-soft">No meal plans yet. Create one on the right.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {plans.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <Link href={`/app/nutrition/meal-plans/${p.id}`} className="font-semibold text-navy hover:text-electric-deep">
                    {p.name}
                  </Link>
                  <span className="text-sm text-navy-soft">
                    {p.days === 1 ? "1 day" : `${p.days} days`}
                    {p.targetKcal ? ` · aimed at about ${p.targetKcal.toLocaleString("en-GB")} kcal a day` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-navy-soft">You can keep up to {MEAL_PLAN_LIMIT} meal plans.</p>
        </Card>
        <Card>
          <CardTitle>Create a meal plan</CardTitle>
          {state.ready ? (
            <>
              <p className="mt-1 text-sm text-navy-soft">
                Recipes are chosen by fixed rules, not by an AI model: they match your dietary preference, leave out your allergens, and portions are scaled towards about {state.targets.kcal.toLocaleString("en-GB")} kcal a day.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {[1, 7].map((days) => (
                  <form key={days} action={generateMealPlanAction}>
                    <input type="hidden" name="days" value={days} />
                    <Button variant={days === 7 ? "primary" : "secondary"}>{days === 1 ? "One day" : "A full week"}</Button>
                  </form>
                ))}
              </div>
              <div className="mt-4">
                <EstimateNote />
              </div>
            </>
          ) : (
            <div className="mt-3">
              <Alert tone="info">
                Meal plans are sized to your daily calorie estimate.{" "}
                <Link href="/app/nutrition/profile" className="font-semibold underline">
                  Set up your targets
                </Link>{" "}
                first.
              </Alert>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
