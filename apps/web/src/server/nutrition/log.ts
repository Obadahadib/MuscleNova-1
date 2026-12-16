import { and, asc, desc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { MEALS, ZERO, addMacros, macrosFor, type Macros, type Meal } from "@/lib/nutrition";
import { isoDate } from "@/lib/training";
import type { Result } from "@/server/auth/service";
import { getDb, schema } from "@/server/db/client";
import { getFood } from "./foods";

const { foodLogEntries: entries, foods } = schema;

export const ENTRIES_PER_DAY = 60;

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => !Number.isNaN(new Date(v + "T00:00:00Z").getTime()) && v >= "2000-01-01" && v <= isoDate(new Date(Date.now() + 2 * 24 * 3600 * 1000)));

/** A valid diary date, or today when the value is missing or malformed. */
export function cleanDate(value: unknown, today = new Date()): string {
  const parsed = dateSchema.safeParse(value);
  return parsed.success ? parsed.data : isoDate(today);
}

const gramsSchema = z.preprocess((v) => Number(String(v ?? "").replace(",", ".")), z.number({ error: "Enter the amount in grams." }).min(1, "Enter at least 1 g.").max(5000, "Enter at most 5000 g."));

const r1 = (n: number) => Math.round(n * 10) / 10;
const stored = (m: Macros) => ({ kcal: r1(m.kcal), proteinG: r1(m.proteinG), carbsG: r1(m.carbsG), fatG: r1(m.fatG), fiberG: r1(m.fiberG) });

async function dayIsFull(userId: string, date: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(entries).where(and(eq(entries.userId, userId), eq(entries.loggedOn, date)));
  return row.n >= ENTRIES_PER_DAY;
}

export async function logFood(userId: string, input: { date: unknown; meal: unknown; foodId: unknown; grams: unknown }): Promise<Result<{ date: string }>> {
  const date = dateSchema.safeParse(input.date);
  const meal = z.enum(MEALS).safeParse(input.meal);
  const grams = gramsSchema.safeParse(input.grams);
  if (!date.success) return { ok: false, error: "Choose a valid date." };
  if (!meal.success) return { ok: false, error: "Choose a meal." };
  if (!grams.success) return { ok: false, error: grams.error.issues[0].message };
  const food = await getFood(userId, String(input.foodId ?? ""));
  if (!food) return { ok: false, error: "Choose a food from the list." };
  if (await dayIsFull(userId, date.data)) return { ok: false, error: `You can log up to ${ENTRIES_PER_DAY} items per day.` };
  const db = await getDb();
  await db.insert(entries).values({ userId, loggedOn: date.data, meal: meal.data, foodId: food.id, foodName: food.name, grams: grams.data, ...stored(macrosFor(food, grams.data)) });
  return { ok: true, date: date.data };
}

/** Logs an item that is not a database food, such as one serving of a recipe. */
export async function logCustomEntry(userId: string, input: { date: string; meal: Meal; name: string; grams: number; macros: Macros }): Promise<Result<{ date: string }>> {
  if (!dateSchema.safeParse(input.date).success) return { ok: false, error: "Choose a valid date." };
  if (await dayIsFull(userId, input.date)) return { ok: false, error: `You can log up to ${ENTRIES_PER_DAY} items per day.` };
  const db = await getDb();
  await db.insert(entries).values({ userId, loggedOn: input.date, meal: input.meal, foodId: null, foodName: input.name.slice(0, 120), grams: Math.round(input.grams), ...stored(input.macros) });
  return { ok: true, date: input.date };
}

/** Changes the portion of a logged item; the nutrients scale with it. */
export async function updateEntryGrams(userId: string, id: string, gramsInput: unknown): Promise<Result<{ date: string }>> {
  const grams = gramsSchema.safeParse(gramsInput);
  if (!grams.success) return { ok: false, error: grams.error.issues[0].message };
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "This entry no longer exists." };
  const db = await getDb();
  const [entry] = await db.select().from(entries).where(and(eq(entries.id, id), eq(entries.userId, userId)));
  if (!entry) return { ok: false, error: "This entry no longer exists." };
  const f = grams.data / entry.grams;
  await db
    .update(entries)
    .set({ grams: grams.data, ...stored({ kcal: entry.kcal * f, proteinG: entry.proteinG * f, carbsG: entry.carbsG * f, fatG: entry.fatG * f, fiberG: entry.fiberG * f }) })
    .where(eq(entries.id, id));
  return { ok: true, date: entry.loggedOn };
}

export async function deleteEntry(userId: string, id: string): Promise<Result<{ date: string }>> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "This entry no longer exists." };
  const db = await getDb();
  const removed = await db.delete(entries).where(and(eq(entries.id, id), eq(entries.userId, userId))).returning({ date: entries.loggedOn });
  return removed.length ? { ok: true, date: removed[0].date } : { ok: false, error: "This entry no longer exists." };
}

export async function getDay(userId: string, date: string) {
  const db = await getDb();
  const rows = await db.select().from(entries).where(and(eq(entries.userId, userId), eq(entries.loggedOn, date))).orderBy(asc(entries.createdAt));
  const meals = MEALS.map((meal) => {
    const items = rows.filter((r) => r.meal === meal);
    return { meal, items, totals: items.reduce<Macros>((sum, i) => addMacros(sum, i), ZERO) };
  });
  return { date, meals, totals: rows.reduce<Macros>((sum, i) => addMacros(sum, i), ZERO), count: rows.length };
}

/** Daily totals for the last `days` days, oldest first, including days with nothing logged. */
export async function history(userId: string, days = 14, today = new Date()) {
  const end = isoDate(today);
  const start = isoDate(new Date(today.getTime() - (days - 1) * 24 * 3600 * 1000));
  const db = await getDb();
  const rows = await db
    .select({ date: entries.loggedOn, kcal: sql<number>`sum(${entries.kcal})::float`, proteinG: sql<number>`sum(${entries.proteinG})::float`, carbsG: sql<number>`sum(${entries.carbsG})::float`, fatG: sql<number>`sum(${entries.fatG})::float`, fiberG: sql<number>`sum(${entries.fiberG})::float`, items: sql<number>`count(*)::int` })
    .from(entries)
    .where(and(eq(entries.userId, userId), gte(entries.loggedOn, start), lte(entries.loggedOn, end)))
    .groupBy(entries.loggedOn);
  const byDate = new Map(rows.map((r) => [r.date, r]));
  return Array.from({ length: days }, (_, i) => {
    const date = isoDate(new Date(today.getTime() - (days - 1 - i) * 24 * 3600 * 1000));
    return byDate.get(date) ?? { date, ...ZERO, items: 0 };
  });
}

/** Foods the member logged most recently, for one-tap logging. */
export async function recentFoods(userId: string, limit = 8) {
  const db = await getDb();
  const rows = await db
    .select({ id: foods.id, name: foods.name, grams: entries.grams, kcal: foods.kcal, at: entries.createdAt })
    .from(entries)
    .innerJoin(foods, eq(foods.id, entries.foodId))
    .where(and(eq(entries.userId, userId), isNotNull(entries.foodId)))
    .orderBy(desc(entries.createdAt))
    .limit(60);
  const seen = new Set<string>();
  return rows.filter((r) => !seen.has(r.id) && seen.add(r.id)).slice(0, limit);
}

export async function deleteNutritionData(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete(entries).where(eq(entries.userId, userId));
  await db.delete(schema.mealPlans).where(eq(schema.mealPlans.userId, userId));
  await db.delete(foods).where(eq(foods.ownerId, userId));
}

/** The member's own nutrition records, for the "Download my data" control. */
export async function exportNutritionData(userId: string) {
  const db = await getDb();
  const [profile] = await db.select().from(schema.nutritionProfiles).where(eq(schema.nutritionProfiles.userId, userId));
  const plans = await db.select().from(schema.mealPlans).where(eq(schema.mealPlans.userId, userId));
  const planItems = await db
    .select({ planId: schema.mealPlanItems.planId, day: schema.mealPlanItems.day, meal: schema.mealPlanItems.meal, recipe: schema.recipes.name, servings: schema.mealPlanItems.servings })
    .from(schema.mealPlanItems)
    .innerJoin(schema.mealPlans, eq(schema.mealPlans.id, schema.mealPlanItems.planId))
    .innerJoin(schema.recipes, eq(schema.recipes.id, schema.mealPlanItems.recipeId))
    .where(eq(schema.mealPlans.userId, userId));
  return {
    profile: profile ?? null,
    diary: await db.select().from(entries).where(eq(entries.userId, userId)).orderBy(asc(entries.loggedOn)),
    customFoods: await db.select().from(foods).where(eq(foods.ownerId, userId)),
    mealPlans: plans.map((p) => ({ ...p, items: planItems.filter((i) => i.planId === p.id).map((row) => ({ ...row, planId: undefined })) })),
  };
}
