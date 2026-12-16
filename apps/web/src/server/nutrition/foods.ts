import { and, asc, desc, eq, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Result } from "@/server/auth/service";
import { fieldErrors } from "@/server/auth/validation";
import { getDb, schema } from "@/server/db/client";

const { foods } = schema;

export const CUSTOM_FOOD_LIMIT = 200;

/** A member sees the shared database plus their own custom foods, never another member's. */
const visibleTo = (userId: string) => or(isNull(foods.ownerId), eq(foods.ownerId, userId));

export async function searchFoods(userId: string, query: string, limit = 25) {
  const words = query.toLowerCase().replace(/[%_\\]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
  if (words.length === 0) return [];
  const db = await getDb();
  const first = words[0];
  return db
    .select()
    .from(foods)
    .where(and(visibleTo(userId), ...words.map((w) => sql`lower(${foods.name}) like ${"%" + w + "%"}`)))
    .orderBy(desc(sql`${foods.ownerId} is not null`), desc(sql`lower(${foods.name}) like ${first + "%"}`), asc(sql`length(${foods.name})`), asc(foods.name))
    .limit(limit);
}

export async function getFood(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const db = await getDb();
  const [row] = await db.select().from(foods).where(and(eq(foods.id, id), visibleTo(userId)));
  return row ?? null;
}

export async function listCustomFoods(userId: string) {
  const db = await getDb();
  return db.select().from(foods).where(eq(foods.ownerId, userId)).orderBy(asc(foods.name));
}

export async function foodDatabaseSize(): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(foods).where(isNull(foods.ownerId));
  return row.n;
}

const num = (min: number, max: number, label: string) =>
  z.preprocess((v) => Number(String(v ?? "").replace(",", ".")), z.number({ error: `${label} must be a number.` }).min(min, `${label} must be at least ${min}.`).max(max, `${label} must be at most ${max}.`));
const optionalNum = (max: number, label: string) =>
  z.preprocess((v) => (v === "" || v === null || v === undefined ? null : Number(String(v).replace(",", "."))), z.number({ error: `${label} must be a number.` }).min(0, `${label} cannot be negative.`).max(max, `${label} must be at most ${max}.`).nullable());

export const foodSchema = z
  .object({
    name: z.string().trim().min(2, "Enter a name of at least 2 characters.").max(120, "Keep the name under 120 characters."),
    servingGrams: num(1, 2000, "Serving size"),
    servingLabel: z.preprocess((v) => String(v ?? "").trim(), z.string().max(40, "Keep the serving description under 40 characters.")),
    kcal: num(0, 900, "Calories"),
    proteinG: num(0, 100, "Protein"),
    carbsG: num(0, 100, "Carbohydrate"),
    fatG: num(0, 100, "Fat"),
    fiberG: optionalNum(100, "Fibre"),
  })
  .refine((d) => d.proteinG + d.carbsG + d.fatG <= 100.5, { message: "Protein, carbohydrate and fat cannot add up to more than 100 g per 100 g.", path: ["proteinG"] });

export function foodValues(d: z.infer<typeof foodSchema>) {
  return { ...d, servingLabel: d.servingLabel || `${d.servingGrams} g` };
}

/** Creates or updates a member's own food. Values are per 100 g, as on most food labels. */
export async function saveCustomFood(userId: string, id: string | null, input: unknown): Promise<Result<{ foodId: string }>> {
  const parsed = foodSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const db = await getDb();
  const values = foodValues(parsed.data);
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, error: "This food no longer exists." };
    const updated = await db.update(foods).set(values).where(and(eq(foods.id, id), eq(foods.ownerId, userId))).returning({ id: foods.id });
    return updated.length ? { ok: true, foodId: id } : { ok: false, error: "This food no longer exists." };
  }
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(foods).where(eq(foods.ownerId, userId));
  if (count.n >= CUSTOM_FOOD_LIMIT) return { ok: false, error: `You can keep up to ${CUSTOM_FOOD_LIMIT} custom foods.` };
  const [row] = await db.insert(foods).values({ ...values, source: "custom", ownerId: userId }).returning({ id: foods.id });
  return { ok: true, foodId: row.id };
}

export async function deleteCustomFood(userId: string, id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "This food no longer exists." };
  const db = await getDb();
  const removed = await db.delete(foods).where(and(eq(foods.id, id), eq(foods.ownerId, userId))).returning({ id: foods.id });
  return removed.length ? { ok: true } : { ok: false, error: "This food no longer exists." };
}
