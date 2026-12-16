import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { ALLERGENS, MEALS } from "@/lib/nutrition";
import { assertAdmin } from "@/server/admin/service";
import type { Result, SafeUser } from "@/server/auth/service";
import { fieldErrors } from "@/server/auth/validation";
import { getDb, schema } from "@/server/db/client";
import { foodSchema, foodValues } from "./foods";

const { foods, recipes, recipeIngredients } = schema;

const audit = async (actor: SafeUser, action: string, target: string) => {
  const db = await getDb();
  await db.insert(schema.auditLog).values({ actorId: actor.id, action, target });
};

export async function listSharedFoods(actor: SafeUser, query: string, limit = 60) {
  assertAdmin(actor);
  const db = await getDb();
  const words = query.toLowerCase().replace(/[%_\\]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
  return db
    .select()
    .from(foods)
    .where(and(isNull(foods.ownerId), ...words.map((w) => sql`lower(${foods.name}) like ${"%" + w + "%"}`)))
    .orderBy(asc(foods.name))
    .limit(limit);
}

export async function nutritionOverview(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  const [f] = await db.select({ usda: sql<number>`count(*) filter (where ${foods.source} = 'usda')::int`, admin: sql<number>`count(*) filter (where ${foods.source} = 'admin')::int`, custom: sql<number>`count(*) filter (where ${foods.source} = 'custom')::int` }).from(foods);
  const [r] = await db.select({ published: sql<number>`count(*) filter (where ${recipes.status} = 'published')::int`, drafts: sql<number>`count(*) filter (where ${recipes.status} = 'draft')::int` }).from(recipes);
  return { foods: f, recipes: r };
}

/** Adds or edits a food in the shared database. USDA records keep their source label; an edit is recorded in the audit log. */
export async function saveSharedFood(actor: SafeUser, id: string | null, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = foodSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const db = await getDb();
  const values = foodValues(parsed.data);
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "This food no longer exists." };
    const updated = await db.update(foods).set(values).where(and(eq(foods.id, id), isNull(foods.ownerId))).returning({ name: foods.name });
    if (!updated.length) return { ok: false, error: "This food no longer exists." };
    await audit(actor, "food.update", updated[0].name);
    return { ok: true };
  }
  await db.insert(foods).values({ ...values, source: "admin" });
  await audit(actor, "food.create", values.name);
  return { ok: true };
}

export async function deleteSharedFood(actor: SafeUser, id: string): Promise<Result> {
  assertAdmin(actor);
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "This food no longer exists." };
  const db = await getDb();
  const [used] = await db.select({ id: recipeIngredients.id }).from(recipeIngredients).where(eq(recipeIngredients.foodId, id)).limit(1);
  if (used) return { ok: false, error: "A recipe uses this food. Remove it from the recipe first." };
  const removed = await db.delete(foods).where(and(eq(foods.id, id), isNull(foods.ownerId))).returning({ name: foods.name });
  if (!removed.length) return { ok: false, error: "This food no longer exists." };
  await audit(actor, "food.delete", removed[0].name);
  return { ok: true };
}

const lines = z.preprocess((v) => String(v ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean), z.array(z.string().max(400)).min(1, "Write at least one step.").max(15, "Use at most 15 steps."));

const recipeSchema = z.object({
  name: z.string().trim().min(3, "Enter a name of at least 3 characters.").max(80, "Keep the name under 80 characters."),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.").max(80),
  description: z.string().trim().min(10, "Write a short description.").max(300, "Keep the description under 300 characters."),
  mealType: z.enum(MEALS, { error: "Choose a meal." }),
  servings: z.coerce.number({ error: "Servings must be a number." }).int().min(1, "Use at least 1 serving.").max(12, "Use at most 12 servings."),
  prepMinutes: z.coerce.number({ error: "Time must be a number." }).int().min(1, "Use at least 1 minute.").max(600, "Use at most 600 minutes."),
  instructions: lines,
  diets: z.preprocess((v) => (Array.isArray(v) ? v.map(String) : []), z.array(z.enum(["vegan", "vegetarian", "pescatarian"]))),
  allergens: z.preprocess((v) => (Array.isArray(v) ? v.map(String) : []), z.array(z.enum(ALLERGENS))),
});

export async function saveRecipe(actor: SafeUser, id: string | null, input: unknown): Promise<Result<{ slug: string }>> {
  assertAdmin(actor);
  const parsed = recipeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const db = await getDb();
  const [clash] = await db.select({ id: recipes.id }).from(recipes).where(eq(recipes.slug, parsed.data.slug));
  if (clash && clash.id !== id) return { ok: false, error: "Please fix the highlighted fields.", fields: { slug: "Another recipe already uses this address." } };
  if (id) {
    const updated = await db.update(recipes).set({ ...parsed.data, updatedAt: new Date() }).where(eq(recipes.id, id)).returning({ id: recipes.id });
    if (!updated.length) return { ok: false, error: "This recipe no longer exists." };
    await audit(actor, "recipe.update", parsed.data.slug);
  } else {
    // A new recipe starts as a draft: it has no ingredients yet, so it has no nutrition figures to show.
    await db.insert(recipes).values({ ...parsed.data, status: "draft" });
    await audit(actor, "recipe.create", parsed.data.slug);
  }
  return { ok: true, slug: parsed.data.slug };
}

export async function setRecipeStatus(actor: SafeUser, id: string, status: string): Promise<Result> {
  assertAdmin(actor);
  if (status !== "draft" && status !== "published") return { ok: false, error: "Unknown status." };
  const db = await getDb();
  if (status === "published") {
    const [has] = await db.select({ id: recipeIngredients.id }).from(recipeIngredients).where(eq(recipeIngredients.recipeId, id)).limit(1);
    if (!has) return { ok: false, error: "Add at least one ingredient before publishing." };
  }
  const updated = await db.update(recipes).set({ status, updatedAt: new Date() }).where(eq(recipes.id, id)).returning({ slug: recipes.slug });
  if (!updated.length) return { ok: false, error: "This recipe no longer exists." };
  await audit(actor, status === "published" ? "recipe.publish" : "recipe.unpublish", updated[0].slug);
  return { ok: true };
}

export async function deleteRecipe(actor: SafeUser, id: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const removed = await db.delete(recipes).where(eq(recipes.id, id)).returning({ slug: recipes.slug });
  if (!removed.length) return { ok: false, error: "This recipe no longer exists." };
  await audit(actor, "recipe.delete", removed[0].slug);
  return { ok: true };
}

const ingredientSchema = z.object({
  foodId: z.uuid("Choose a food."),
  grams: z.preprocess((v) => Number(String(v ?? "").replace(",", ".")), z.number({ error: "Enter the amount in grams." }).min(1, "Enter at least 1 g.").max(5000, "Enter at most 5000 g.")),
  label: z.string().trim().min(2, "Enter a kitchen name, such as “Rolled oats”.").max(80, "Keep the name under 80 characters."),
});

export async function addIngredient(actor: SafeUser, recipeId: string, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = ingredientSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const db = await getDb();
  const [recipe] = await db.select({ slug: recipes.slug }).from(recipes).where(eq(recipes.id, recipeId));
  const [food] = await db.select({ id: foods.id }).from(foods).where(and(eq(foods.id, parsed.data.foodId), isNull(foods.ownerId)));
  if (!recipe) return { ok: false, error: "This recipe no longer exists." };
  if (!food) return { ok: false, error: "Choose a food from the shared database." };
  const existing = await db.select({ position: recipeIngredients.position }).from(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId));
  if (existing.length >= 30) return { ok: false, error: "A recipe can have up to 30 ingredients." };
  await db.insert(recipeIngredients).values({ recipeId, ...parsed.data, position: existing.reduce((m, e) => Math.max(m, e.position), -1) + 1 });
  await audit(actor, "recipe.ingredient.add", recipe.slug);
  return { ok: true };
}

export async function removeIngredient(actor: SafeUser, recipeId: string, foodId: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const removed = await db.delete(recipeIngredients).where(and(eq(recipeIngredients.recipeId, recipeId), eq(recipeIngredients.foodId, foodId))).returning({ id: recipeIngredients.id });
  if (!removed.length) return { ok: false, error: "This ingredient no longer exists." };
  const left = await db.select({ id: recipeIngredients.id }).from(recipeIngredients).where(eq(recipeIngredients.recipeId, recipeId)).limit(1);
  if (!left.length) await db.update(recipes).set({ status: "draft" }).where(eq(recipes.id, recipeId));
  return { ok: true };
}
