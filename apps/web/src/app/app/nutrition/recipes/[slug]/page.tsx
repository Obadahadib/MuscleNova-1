import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { logRecipeAction } from "@/app/actions/nutrition";
import { MacroTiles } from "@/components/nutrition/parts";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, PageHeader } from "@/components/ui/card";
import { Alert, Badge } from "@/components/ui/feedback";
import { Notices, smallInput } from "@/components/ui/notices";
import { ALLERGEN_LABELS, MEALS, MEAL_LABELS, type Allergen, type Meal } from "@/lib/nutrition";
import { isoDate } from "@/lib/training";
import { requireUser } from "@/server/auth/session";
import { getRecipe } from "@/server/nutrition/recipes";

export const metadata: Metadata = { title: "Recipe" };

const grams = (g: number) => `${Math.round(g)} g`;

export default async function RecipePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ notice?: string; error?: string }> }) {
  await requireUser();
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const recipe = await getRecipe(slug);
  if (!recipe) notFound();
  return (
    <>
      <p className="mb-2 text-sm text-navy-soft">
        <Link href="/app/nutrition/recipes" className="font-semibold text-electric-deep hover:underline">
          Recipes
        </Link>{" "}
        / {recipe.name}
      </p>
      <PageHeader title={recipe.name} description={recipe.description} />
      <Notices notice={sp.notice} error={sp.error} />
      <div className="mb-5 flex flex-wrap gap-2">
        <Badge tone="info">{MEAL_LABELS[recipe.mealType as Meal]}</Badge>
        <Badge>{recipe.prepMinutes} minutes</Badge>
        <Badge>
          Makes {recipe.servings} {recipe.servings === 1 ? "serving" : "servings"}
        </Badge>
        {recipe.diets.includes("vegan") ? <Badge tone="success">Vegan</Badge> : recipe.diets.includes("vegetarian") ? <Badge tone="success">Vegetarian</Badge> : recipe.diets.includes("pescatarian") ? <Badge tone="success">Pescatarian</Badge> : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <MacroTiles m={recipe.perServing} per={`Nutrition per serving (about ${grams(recipe.servingGrams)} of ingredients)`} />
            <p className="mt-3 text-xs text-navy-soft">Calculated from the ingredient weights below using USDA FoodData Central values. Cooking changes weight and can change some nutrients, so treat these as estimates.</p>
          </Card>
          <Card>
            <CardTitle>Ingredients{recipe.servings > 1 ? ` for ${recipe.servings} servings` : ""}</CardTitle>
            <ul className="mt-3 divide-y divide-line">
              {recipe.ingredients.map((i) => (
                <li key={i.foodId} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                  <span className="text-navy">{i.label}</span>
                  <span className="shrink-0 font-semibold text-navy">{grams(i.grams)}</span>
                </li>
              ))}
            </ul>
            <details className="mt-3">
              <summary className="cursor-pointer text-xs font-semibold text-electric-deep">Data source for each ingredient</summary>
              <ul className="mt-2 space-y-1 text-xs text-navy-soft">
                {recipe.ingredients.map((i) => (
                  <li key={i.foodId}>
                    {i.label}: “{i.foodName}”{i.fdcId ? `, USDA record ${i.fdcId}` : ""} · {Math.round(i.macros.kcal)} kcal
                  </li>
                ))}
              </ul>
            </details>
          </Card>
          <Card>
            <CardTitle>Preparation</CardTitle>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-navy">
              {recipe.instructions.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <CardTitle>Add to your diary</CardTitle>
            <form action={logRecipeAction} className="mt-3 space-y-3">
              <input type="hidden" name="slug" value={recipe.slug} />
              <label className="block text-xs font-semibold text-navy-soft">
                Date
                <input type="date" name="date" defaultValue={isoDate(new Date())} max={isoDate(new Date())} className={`${smallInput} mt-1`} />
              </label>
              <label className="block text-xs font-semibold text-navy-soft">
                Meal
                <select name="meal" defaultValue={recipe.mealType} className={`${smallInput} mt-1`}>
                  {MEALS.map((m) => (
                    <option key={m} value={m}>
                      {MEAL_LABELS[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-navy-soft">
                Servings eaten
                <input name="servings" type="text" inputMode="decimal" defaultValue="1" className={`${smallInput} mt-1`} />
              </label>
              <Button className="w-full">Add to diary</Button>
            </form>
          </Card>
          <Card>
            <CardTitle>Allergens</CardTitle>
            {recipe.allergens.length ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {recipe.allergens.map((a) => (
                  <Badge key={a} tone="warn">
                    {ALLERGEN_LABELS[a as Allergen] ?? a}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-navy-soft">None of the nine common allergens MuscleNova tracks.</p>
            )}
            <div className="mt-3">
              <Alert tone="warn">Packaged ingredients vary. Always check the labels of what you buy if you have an allergy.</Alert>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
