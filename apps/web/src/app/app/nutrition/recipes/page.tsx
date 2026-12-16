import type { Metadata } from "next";
import Link from "next/link";
import { MacroLine, NutritionTabs } from "@/components/nutrition/parts";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { smallBox } from "@/components/ui/notices";
import { DIETS, DIET_LABELS, MEALS, MEAL_LABELS, type Meal } from "@/lib/nutrition";
import { requireUser } from "@/server/auth/session";
import { listRecipes } from "@/server/nutrition/recipes";

export const metadata: Metadata = { title: "Recipes" };

export default async function RecipesPage({ searchParams }: { searchParams: Promise<{ meal?: string; diet?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const meal = (MEALS as readonly string[]).includes(sp.meal ?? "") ? sp.meal : undefined;
  const diet = (DIETS as readonly string[]).includes(sp.diet ?? "") ? sp.diet : "none";
  const recipes = await listRecipes({ meal, diet });
  return (
    <>
      <PageHeader title="Recipes" description="Simple meals with nutrition calculated from their ingredients." />
      <NutritionTabs current="/app/nutrition/recipes" />
      <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-xs font-semibold text-navy-soft">
          Meal
          <select name="meal" defaultValue={meal ?? ""} className={`${smallBox} mt-1 w-40`}>
            <option value="">All meals</option>
            {MEALS.map((m) => (
              <option key={m} value={m}>
                {MEAL_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-xs font-semibold text-navy-soft">
          Diet
          <select name="diet" defaultValue={diet} className={`${smallBox} mt-1 w-40`}>
            {DIETS.map((d) => (
              <option key={d} value={d}>
                {d === "none" ? "Any" : DIET_LABELS[d]}
              </option>
            ))}
          </select>
        </label>
        <Button size="sm" variant="secondary">
          Filter
        </Button>
      </form>
      {recipes.length === 0 ? (
        <EmptyState title="No recipes match these filters">Try a different meal or diet.</EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link href={`/app/nutrition/recipes/${r.slug}`} className="block h-full rounded-2xl border border-line bg-surface p-5 shadow-card transition-colors hover:border-electric">
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone="info">{MEAL_LABELS[r.mealType as Meal]}</Badge>
                  {r.diets.includes("vegan") ? <Badge tone="success">Vegan</Badge> : r.diets.includes("vegetarian") ? <Badge tone="success">Vegetarian</Badge> : null}
                </div>
                <h2 className="mt-2 font-bold text-navy">{r.name}</h2>
                <p className="mt-1 text-sm text-navy-soft">{r.description}</p>
                <p className="mt-3">
                  <MacroLine m={r.perServing} />
                </p>
                <p className="mt-1 text-xs text-navy-soft">
                  Per serving · {r.prepMinutes} minutes · makes {r.servings}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
