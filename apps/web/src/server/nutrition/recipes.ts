import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { MEALS, ZERO, addMacros, macrosFor, scaleMacros, type Diet, type Macros, type Meal } from "@/lib/nutrition";
import type { Result } from "@/server/auth/service";
import { getDb, schema } from "@/server/db/client";
import type { Recipe } from "@/server/db/schema";
import { cleanDate, logCustomEntry } from "./log";

const { recipes, recipeIngredients, foods } = schema;

export type RecipeIngredient = { foodId: string; foodName: string; fdcId: number | null; label: string; grams: number; macros: Macros };
export type RecipeDetail = Recipe & { ingredients: RecipeIngredient[]; total: Macros; perServing: Macros; servingGrams: number };

/** Whether a recipe suits a dietary preference. */
export function suitsDiet(recipe: Pick<Recipe, "diets">, diet: string): boolean {
  return diet === "none" || recipe.diets.includes(diet as Exclude<Diet, "none">);
}

async function withNutrition(rows: Recipe[]): Promise<RecipeDetail[]> {
  if (rows.length === 0) return [];
  const db = await getDb();
  const items = await db
    .select({ recipeId: recipeIngredients.recipeId, foodId: foods.id, foodName: foods.name, fdcId: foods.fdcId, label: recipeIngredients.label, grams: recipeIngredients.grams, kcal: foods.kcal, proteinG: foods.proteinG, carbsG: foods.carbsG, fatG: foods.fatG, fiberG: foods.fiberG })
    .from(recipeIngredients)
    .innerJoin(foods, eq(foods.id, recipeIngredients.foodId))
    .where(inArray(recipeIngredients.recipeId, rows.map((r) => r.id)))
    .orderBy(asc(recipeIngredients.position));
  return rows.map((r) => {
    const ingredients = items.filter((i) => i.recipeId === r.id).map((i) => ({ foodId: i.foodId, foodName: i.foodName, fdcId: i.fdcId, label: i.label, grams: i.grams, macros: macrosFor(i, i.grams) }));
    const total = ingredients.reduce<Macros>((sum, i) => addMacros(sum, i.macros), ZERO);
    return { ...r, ingredients, total, perServing: scaleMacros(total, 1 / r.servings), servingGrams: ingredients.reduce((g, i) => g + i.grams, 0) / r.servings };
  });
}

export async function listRecipes(filters: { meal?: string; diet?: string; excludeAllergens?: string[] } = {}, opts: { includeDrafts?: boolean } = {}): Promise<RecipeDetail[]> {
  const db = await getDb();
  const rows = await db.select().from(recipes).where(opts.includeDrafts ? undefined : eq(recipes.status, "published")).orderBy(asc(recipes.name));
  const order = (m: string) => MEALS.indexOf(m as Meal);
  const filtered = rows
    .filter((r) => !filters.meal || r.mealType === filters.meal)
    .filter((r) => suitsDiet(r, filters.diet ?? "none"))
    .filter((r) => !(filters.excludeAllergens ?? []).some((a) => r.allergens.includes(a)))
    .sort((a, b) => order(a.mealType) - order(b.mealType) || a.name.localeCompare(b.name));
  return withNutrition(filtered);
}

export async function getRecipe(slug: string, opts: { includeDrafts?: boolean } = {}): Promise<RecipeDetail | null> {
  const db = await getDb();
  const [row] = await db.select().from(recipes).where(opts.includeDrafts ? eq(recipes.slug, slug) : and(eq(recipes.slug, slug), eq(recipes.status, "published")));
  return row ? (await withNutrition([row]))[0] : null;
}

export async function getRecipesByIds(ids: string[]): Promise<Map<string, RecipeDetail>> {
  if (ids.length === 0) return new Map();
  const db = await getDb();
  const rows = await db.select().from(recipes).where(inArray(recipes.id, [...new Set(ids)]));
  return new Map((await withNutrition(rows)).map((r) => [r.id, r]));
}

const servingsSchema = z.preprocess((v) => Number(String(v ?? "").replace(",", ".")), z.number({ error: "Enter the number of servings." }).min(0.25, "Enter at least a quarter of a serving.").max(10, "Enter at most 10 servings."));

/** Adds servings of a recipe to the food diary as one entry. */
export async function logRecipe(userId: string, input: { slug: unknown; date: unknown; meal: unknown; servings: unknown }): Promise<Result<{ date: string }>> {
  const meal = z.enum(MEALS).safeParse(input.meal);
  const servings = servingsSchema.safeParse(input.servings);
  if (!meal.success) return { ok: false, error: "Choose a meal." };
  if (!servings.success) return { ok: false, error: servings.error.issues[0].message };
  const recipe = await getRecipe(String(input.slug ?? ""));
  if (!recipe) return { ok: false, error: "This recipe no longer exists." };
  const label = servings.data === 1 ? recipe.name : `${recipe.name} (${servings.data} servings)`;
  return logCustomEntry(userId, { date: cleanDate(input.date), meal: meal.data, name: label, grams: recipe.servingGrams * servings.data, macros: scaleMacros(recipe.perServing, servings.data) });
}
