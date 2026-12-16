/**
 * Adds the food database and starter recipes. Add-only: existing rows are never
 * overwritten, so administrator edits survive a re-seed.
 */
import { eq, isNotNull } from "drizzle-orm";
import { schema, type Db } from "@/server/db/client";
import type { FoodMicros } from "@/server/db/schema";
import usda from "./usda-foods.json";
import { seedRecipes } from "./recipes";

/** [fdcId, name, kcal, protein, carbohydrate, fat, fibre, micronutrients, dataset] — all per 100 g. */
type UsdaRow = [number, string, number, number | null, number | null, number | null, number | null, FoodMicros, string];

export async function foodsAreEmpty(db: Db): Promise<boolean> {
  const [row] = await db.select({ id: schema.foods.id }).from(schema.foods).where(isNotNull(schema.foods.fdcId)).limit(1);
  return !row;
}

export async function seedNutrition(db: Db): Promise<{ foods: number; recipes: number }> {
  const rows = usda as unknown as UsdaRow[];
  const existing = new Set((await db.select({ fdcId: schema.foods.fdcId }).from(schema.foods).where(isNotNull(schema.foods.fdcId))).map((f) => f.fdcId));
  const fresh = rows.filter((r) => !existing.has(r[0]));
  for (let i = 0; i < fresh.length; i += 100) {
    await db.insert(schema.foods).values(
      fresh.slice(i, i + 100).map(([fdcId, name, kcal, proteinG, carbsG, fatG, fiberG, micros, dataset]) => ({ name, source: "usda", dataset, fdcId, kcal, proteinG, carbsG, fatG, fiberG, micros })),
    );
  }

  const foodIds = new Map<number, string>();
  for (const f of await db.select({ id: schema.foods.id, fdcId: schema.foods.fdcId }).from(schema.foods).where(isNotNull(schema.foods.fdcId))) foodIds.set(f.fdcId!, f.id);
  let added = 0;
  for (const r of seedRecipes) {
    const [present] = await db.select({ id: schema.recipes.id }).from(schema.recipes).where(eq(schema.recipes.slug, r.slug));
    if (present) continue;
    const [row] = await db
      .insert(schema.recipes)
      .values({ slug: r.slug, name: r.name, description: r.description, mealType: r.mealType, servings: r.servings, prepMinutes: r.prepMinutes, instructions: r.instructions, diets: r.diets, allergens: r.allergens })
      .returning({ id: schema.recipes.id });
    await db.insert(schema.recipeIngredients).values(
      r.ingredients.map(([fdcId, grams, label], position) => {
        const foodId = foodIds.get(fdcId);
        if (!foodId) throw new Error(`Recipe ${r.slug} uses food ${fdcId}, which is not in the food database.`);
        return { recipeId: row.id, foodId, position, grams, label };
      }),
    );
    added += 1;
  }
  return { foods: fresh.length, recipes: added };
}
