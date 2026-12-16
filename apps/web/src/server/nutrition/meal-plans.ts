import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { MEALS, ZERO, addMacros, scaleMacros, type Macros, type Meal } from "@/lib/nutrition";
import type { Result } from "@/server/auth/service";
import { getDb, schema, type Db } from "@/server/db/client";
import { getNutritionProfile, getTargets } from "./profile";
import { getRecipesByIds, listRecipes, type RecipeDetail } from "./recipes";

const { mealPlans: plans, mealPlanItems: items } = schema;

export const MEAL_PLAN_LIMIT = 10;
const ITEMS_PER_DAY = 8;

/** Share of the day's calories given to each meal when a plan is generated. */
const SHARE: Record<Meal, number> = { breakfast: 0.25, lunch: 0.3, dinner: 0.3, snack: 0.15 };

const halfSteps = (n: number) => Math.min(3, Math.max(0.5, Math.round(n * 2) / 2));

export type DraftItem = { day: number; meal: Meal; recipeId: string; servings: number };

/**
 * Chooses recipes for each meal by simple rotation and scales the servings (in halves)
 * towards the calorie target. A fixed rule, not an AI model: the same inputs give the same plan.
 */
export function buildMealPlan(recipes: Pick<RecipeDetail, "id" | "mealType" | "perServing">[], days: number, targetKcal: number): { items: DraftItem[]; missingMeals: Meal[] } {
  const out: DraftItem[] = [];
  const missingMeals: Meal[] = [];
  for (const meal of MEALS) {
    const options = recipes.filter((r) => r.mealType === meal);
    if (options.length === 0) {
      missingMeals.push(meal);
      continue;
    }
    for (let day = 0; day < days; day++) {
      const recipe = options[day % options.length];
      out.push({ day, meal, recipeId: recipe.id, servings: halfSteps((targetKcal * SHARE[meal]) / Math.max(1, recipe.perServing.kcal)) });
    }
  }
  return { items: out.sort((a, b) => a.day - b.day || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal)), missingMeals };
}

async function planCount(db: Db, userId: string): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(plans).where(eq(plans.userId, userId));
  return row.n;
}

export async function generateMealPlan(userId: string, input: { days: unknown }): Promise<Result<{ planId: string; missingMeals: Meal[] }>> {
  const days = Number(input.days);
  if (days !== 1 && days !== 7) return { ok: false, error: "Choose a daily or a weekly plan." };
  const state = await getTargets(userId);
  const profile = await getNutritionProfile(userId);
  if (!state.ready || !profile) return { ok: false, error: "Complete your nutrition profile first, so the plan can be sized for you." };
  const db = await getDb();
  if ((await planCount(db, userId)) >= MEAL_PLAN_LIMIT) return { ok: false, error: `You can keep up to ${MEAL_PLAN_LIMIT} meal plans. Delete one you no longer use first.` };
  const recipes = await listRecipes({ diet: profile.diet, excludeAllergens: profile.allergens });
  const draft = buildMealPlan(recipes, days, state.targets.kcal);
  if (draft.items.length === 0) return { ok: false, error: "No recipes match your dietary preference and allergies yet." };
  const [plan] = await db
    .insert(plans)
    .values({ userId, name: days === 1 ? "Daily meal plan" : "Weekly meal plan", days, targetKcal: state.targets.kcal })
    .returning({ id: plans.id });
  await db.insert(items).values(draft.items.map((i) => ({ planId: plan.id, ...i })));
  return { ok: true, planId: plan.id, missingMeals: draft.missingMeals };
}

export async function listMealPlans(userId: string) {
  const db = await getDb();
  return db.select().from(plans).where(eq(plans.userId, userId)).orderBy(desc(plans.createdAt));
}

export type ShoppingItem = { foodId: string; name: string; grams: number };

export async function getMealPlan(userId: string, planId: string) {
  if (!z.uuid().safeParse(planId).success) return null;
  const db = await getDb();
  const [plan] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.userId, userId)));
  if (!plan) return null;
  const rows = await db.select().from(items).where(eq(items.planId, plan.id)).orderBy(asc(items.day));
  const recipes = await getRecipesByIds(rows.map((r) => r.recipeId));
  const full = rows.flatMap((r) => {
    const recipe = recipes.get(r.recipeId);
    return recipe ? [{ ...r, meal: r.meal as Meal, recipe, macros: scaleMacros(recipe.perServing, r.servings) }] : [];
  });
  const days = Array.from({ length: plan.days }, (_, day) => {
    const dayItems = full.filter((i) => i.day === day).sort((a, b) => MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));
    return { day, items: dayItems, totals: dayItems.reduce<Macros>((sum, i) => addMacros(sum, i.macros), ZERO) };
  });
  const shopping = new Map<string, ShoppingItem>();
  for (const i of full) {
    for (const ing of i.recipe.ingredients) {
      const grams = (ing.grams / i.recipe.servings) * i.servings;
      const existing = shopping.get(ing.foodId);
      if (existing) existing.grams += grams;
      else shopping.set(ing.foodId, { foodId: ing.foodId, name: ing.label.split(",")[0].split(" (")[0], grams });
    }
  }
  return { ...plan, dayList: days, shoppingList: [...shopping.values()].map((s) => ({ ...s, grams: Math.max(5, Math.round(s.grams / 5) * 5) })).sort((a, b) => a.name.localeCompare(b.name)) };
}
export type MealPlanDetail = NonNullable<Awaited<ReturnType<typeof getMealPlan>>>;

async function ownedPlan(db: Db, userId: string, planId: string) {
  if (!z.uuid().safeParse(planId).success) return null;
  const [row] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.userId, userId)));
  return row ?? null;
}

async function ownedItem(db: Db, userId: string, itemId: string) {
  if (!z.uuid().safeParse(itemId).success) return null;
  const [row] = await db
    .select({ id: items.id, planId: items.planId })
    .from(items)
    .innerJoin(plans, eq(plans.id, items.planId))
    .where(and(eq(items.id, itemId), eq(plans.userId, userId)));
  return row ?? null;
}

const gone: Result<{ planId: string }> = { ok: false, error: "This meal plan no longer exists." };
const servingsSchema = z.preprocess((v) => Number(String(v ?? "").replace(",", ".")), z.number({ error: "Enter the number of servings." }).min(0.25, "Enter at least a quarter of a serving.").max(10, "Enter at most 10 servings."));

async function publishedRecipe(db: Db, recipeId: string) {
  if (!z.uuid().safeParse(recipeId).success) return null;
  const [row] = await db.select({ id: schema.recipes.id }).from(schema.recipes).where(and(eq(schema.recipes.id, recipeId), eq(schema.recipes.status, "published")));
  return row ?? null;
}

export async function renameMealPlan(userId: string, planId: string, name: unknown): Promise<Result> {
  const parsed = z.string().trim().min(1, "Enter a name.").max(60, "Keep the name under 60 characters.").safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const db = await getDb();
  if (!(await ownedPlan(db, userId, planId))) return gone;
  await db.update(plans).set({ name: parsed.data }).where(eq(plans.id, planId));
  return { ok: true };
}

export async function deleteMealPlan(userId: string, planId: string): Promise<Result> {
  const db = await getDb();
  if (!(await ownedPlan(db, userId, planId))) return gone;
  await db.delete(plans).where(eq(plans.id, planId));
  return { ok: true };
}

export async function updateItem(userId: string, itemId: string, input: { recipeId: unknown; servings: unknown }): Promise<Result<{ planId: string }>> {
  const servings = servingsSchema.safeParse(input.servings);
  if (!servings.success) return { ok: false, error: servings.error.issues[0].message };
  const db = await getDb();
  const item = await ownedItem(db, userId, itemId);
  if (!item) return gone;
  if (!(await publishedRecipe(db, String(input.recipeId ?? "")))) return { ok: false, error: "Choose a recipe from the list." };
  await db.update(items).set({ recipeId: String(input.recipeId), servings: servings.data }).where(eq(items.id, itemId));
  return { ok: true, planId: item.planId };
}

export async function removeItem(userId: string, itemId: string): Promise<Result<{ planId: string }>> {
  const db = await getDb();
  const item = await ownedItem(db, userId, itemId);
  if (!item) return gone;
  await db.delete(items).where(eq(items.id, itemId));
  return { ok: true, planId: item.planId };
}

export async function addItem(userId: string, planId: string, input: { day: unknown; meal: unknown; recipeId: unknown }): Promise<Result<{ planId: string }>> {
  const db = await getDb();
  const plan = await ownedPlan(db, userId, planId);
  if (!plan) return gone;
  const day = Number(input.day);
  const meal = z.enum(MEALS).safeParse(input.meal);
  if (!Number.isInteger(day) || day < 0 || day >= plan.days) return { ok: false, error: "Choose a day of this plan." };
  if (!meal.success) return { ok: false, error: "Choose a meal." };
  if (!(await publishedRecipe(db, String(input.recipeId ?? "")))) return { ok: false, error: "Choose a recipe from the list." };
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(items).where(and(eq(items.planId, planId), eq(items.day, day)));
  if (count.n >= ITEMS_PER_DAY) return { ok: false, error: `A day can have up to ${ITEMS_PER_DAY} dishes.` };
  await db.insert(items).values({ planId, day, meal: meal.data, recipeId: String(input.recipeId), servings: 1 });
  return { ok: true, planId };
}
