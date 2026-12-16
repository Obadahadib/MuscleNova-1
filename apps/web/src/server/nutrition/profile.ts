import { eq } from "drizzle-orm";
import { z } from "zod";
import { ACTIVITY_LEVELS, ALLERGENS, DIETS, NUTRITION_GOALS, ageOn, estimateTargets, type ActivityLevel, type NutritionGoal, type Targets } from "@/lib/nutrition";
import type { Result } from "@/server/auth/service";
import { fieldErrors } from "@/server/auth/validation";
import { getDb, schema } from "@/server/db/client";

const profileSchema = z.object({
  sex: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.enum(["male", "female"]).nullable()),
  activityLevel: z.enum(ACTIVITY_LEVELS, { error: "Choose your activity level." }),
  goal: z.enum(NUTRITION_GOALS, { error: "Choose a goal." }),
  diet: z.enum(DIETS, { error: "Choose a dietary preference." }),
  allergens: z.preprocess((v) => (Array.isArray(v) ? [...new Set(v.map(String))] : []), z.array(z.enum(ALLERGENS))),
});

export async function getNutritionProfile(userId: string) {
  const db = await getDb();
  const [row] = await db.select().from(schema.nutritionProfiles).where(eq(schema.nutritionProfiles.userId, userId));
  return row ?? null;
}

export async function saveNutritionProfile(userId: string, input: unknown): Promise<Result> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const db = await getDb();
  const values = { ...parsed.data, updatedAt: new Date() };
  await db.insert(schema.nutritionProfiles).values({ userId, ...values }).onConflictDoUpdate({ target: schema.nutritionProfiles.userId, set: values });
  return { ok: true };
}

export type TargetState = { ready: true; targets: Targets } | { ready: false; missing: string[] };

/** Daily targets for a member, or the list of details still needed to estimate them. */
export async function getTargets(userId: string, today = new Date()): Promise<TargetState> {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const nutrition = await getNutritionProfile(userId);
  const missing: string[] = [];
  if (!profile?.dateOfBirth) missing.push("date of birth");
  if (!profile?.heightCm) missing.push("height");
  if (!profile?.weightKg) missing.push("weight");
  if (!nutrition) missing.push("nutrition profile");
  if (missing.length || !profile || !nutrition) return { ready: false, missing };
  return {
    ready: true,
    targets: estimateTargets({
      sex: nutrition.sex,
      age: ageOn(profile.dateOfBirth!, today),
      heightCm: Number(profile.heightCm),
      weightKg: Number(profile.weightKg),
      activity: nutrition.activityLevel as ActivityLevel,
      goal: nutrition.goal as NutritionGoal,
    }),
  };
}
