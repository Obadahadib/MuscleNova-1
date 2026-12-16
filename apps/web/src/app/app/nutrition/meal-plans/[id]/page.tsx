import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addMealItemAction, deleteMealPlanAction, removeMealItemAction, renameMealPlanAction, updateMealItemAction } from "@/app/actions/nutrition";
import { MacroLine } from "@/components/nutrition/parts";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Notices, checkbox, smallInput } from "@/components/ui/notices";
import { MEALS, MEAL_LABELS } from "@/lib/nutrition";
import { WEEKDAYS } from "@/lib/training";
import { requireUser } from "@/server/auth/session";
import { getMealPlan } from "@/server/nutrition/meal-plans";
import { getNutritionProfile } from "@/server/nutrition/profile";
import { listRecipes } from "@/server/nutrition/recipes";

export const metadata: Metadata = { title: "Meal plan" };

const SERVINGS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const servingText = (n: number) => `${n} ${n === 1 ? "serving" : "servings"}`;

export default async function MealPlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  const user = await requireUser();
  const [{ id }, sp, profile] = await Promise.all([params, searchParams, getNutritionProfile(user.id)]);
  const plan = await getMealPlan(user.id, id);
  if (!plan) notFound();
  // Only offer dishes that fit the member's diet and leave out their allergens, as plan creation does.
  const recipes = await listRecipes({ diet: profile?.diet ?? "none", excludeAllergens: profile?.allergens ?? [] });
  const dayName = (day: number) => (plan.days === 1 ? "The day" : WEEKDAYS[day]);
  const average = plan.dayList.reduce((n, d) => n + d.totals.kcal, 0) / plan.dayList.length;

  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/app/nutrition/meal-plans" className="font-semibold text-electric-deep hover:underline">
          Meal plans
        </Link>{" "}
        / Plan
      </p>
      <PageHeader title={plan.name} description={`${plan.targetKcal ? `Aimed at about ${plan.targetKcal.toLocaleString("en-GB")} kcal a day. ` : ""}As planned it averages ${Math.round(average).toLocaleString("en-GB")} kcal a day.`} />
      <Notices notice={sp.notice} error={sp.error} />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {plan.dayList.map((d) => (
            <Card key={d.day} id={`day-${d.day}`} className="scroll-mt-6">
              <CardTitle>{dayName(d.day)}</CardTitle>
              <MacroLine m={d.totals} />
              <ul className="mt-3 divide-y divide-line">
                {d.items.map((i) => (
                  <li key={i.id} className="py-3">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span>
                          <span className="text-xs font-bold uppercase tracking-wide text-navy-soft">{MEAL_LABELS[i.meal]}</span>
                          <span className="block font-semibold text-navy">{i.recipe.name}</span>
                        </span>
                        <span className="text-sm text-navy-soft">
                          {servingText(i.servings)} · {Math.round(i.macros.kcal)} kcal · {Math.round(i.macros.proteinG)} g protein · <span className="font-semibold text-electric-deep">Change</span>
                        </span>
                      </summary>
                      <div className="mt-3 rounded-xl bg-mist p-4">
                        <form action={updateMealItemAction} className="grid gap-3 sm:grid-cols-[1fr_9rem_auto]">
                          <input type="hidden" name="planId" value={plan.id} />
                          <input type="hidden" name="itemId" value={i.id} />
                          <input type="hidden" name="day" value={d.day} />
                          <select name="recipeId" defaultValue={i.recipeId} aria-label="Recipe" className={smallInput}>
                            {recipes.some((r) => r.id === i.recipeId) ? null : (
                              <option value={i.recipeId}>
                                {i.recipe.name} (current)
                              </option>
                            )}
                            {recipes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({Math.round(r.perServing.kcal)} kcal)
                              </option>
                            ))}
                          </select>
                          <select name="servings" defaultValue={String(i.servings)} aria-label="Servings" className={smallInput}>
                            {[...new Set([...SERVINGS, i.servings])].sort((a, b) => a - b).map((s) => (
                              <option key={s} value={s}>
                                {servingText(s)}
                              </option>
                            ))}
                          </select>
                          <Button size="sm">Save</Button>
                        </form>
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                          <Link href={`/app/nutrition/recipes/${i.recipe.slug}`} className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-navy hover:bg-mist">
                            View recipe
                          </Link>
                          <form action={removeMealItemAction}>
                            <input type="hidden" name="planId" value={plan.id} />
                            <input type="hidden" name="itemId" value={i.id} />
                            <input type="hidden" name="day" value={d.day} />
                            <Button size="sm" variant="secondary">
                              Remove from plan
                            </Button>
                          </form>
                        </div>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
              {d.items.length === 0 ? <p className="mt-3 text-sm text-navy-soft">Nothing planned for this day.</p> : null}
              <form action={addMealItemAction} className="mt-2 grid gap-2 border-t border-line pt-4 sm:grid-cols-[9rem_1fr_auto]">
                <input type="hidden" name="planId" value={plan.id} />
                <input type="hidden" name="day" value={d.day} />
                <select name="meal" defaultValue="snack" aria-label={`Meal to add on ${dayName(d.day)}`} className={smallInput}>
                  {MEALS.map((m) => (
                    <option key={m} value={m}>
                      {MEAL_LABELS[m]}
                    </option>
                  ))}
                </select>
                <select name="recipeId" defaultValue="" required aria-label={`Recipe to add on ${dayName(d.day)}`} className={smallInput}>
                  <option value="">Add a dish…</option>
                  {recipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <Button size="sm" variant="secondary">
                  Add
                </Button>
              </form>
            </Card>
          ))}
        </div>

        <div className="space-y-5">
          <Card>
            <CardTitle>Shopping list</CardTitle>
            <p className="mt-1 text-xs text-navy-soft">Everything the plan uses, added up and rounded to the nearest 5 g. Check what you already have.</p>
            {plan.shoppingList.length === 0 ? (
              <p className="mt-3 text-sm text-navy-soft">Add dishes to the plan to build the list.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {plan.shoppingList.map((s) => (
                  <li key={s.foodId}>
                    <label className="flex items-center gap-2.5 text-sm text-navy">
                      <input type="checkbox" className={checkbox} />
                      <span className="flex-1">{s.name}</span>
                      <span className="font-semibold">{s.grams >= 1000 ? `${(s.grams / 1000).toFixed(2).replace(/\.?0+$/, "")} kg` : `${s.grams} g`}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-navy-soft">Ticks are only for this visit and are not saved.</p>
          </Card>
          <Card>
            <CardTitle>Plan settings</CardTitle>
            <form action={renameMealPlanAction} className="mt-3 flex gap-2">
              <input type="hidden" name="planId" value={plan.id} />
              <input name="name" defaultValue={plan.name} maxLength={60} required aria-label="Plan name" className={smallInput} />
              <Button size="sm" variant="secondary">
                Rename
              </Button>
            </form>
            <form action={deleteMealPlanAction} className="mt-4 space-y-3 border-t border-line pt-4">
              <input type="hidden" name="planId" value={plan.id} />
              <label className="flex items-start gap-2.5 text-sm text-navy">
                <input type="checkbox" name="confirm" className={`${checkbox} mt-0.5`} />
                Delete this meal plan permanently.
              </label>
              <Button size="sm" variant="danger">
                Delete meal plan
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}
