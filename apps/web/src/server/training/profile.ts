import { eq } from "drizzle-orm";
import { z } from "zod";
import { LOCATIONS, SESSION_MINUTES, SPLIT_CHOICES } from "@/lib/training";
import type { Result } from "@/server/auth/service";
import { fieldErrors } from "@/server/auth/validation";
import { getDb, schema } from "@/server/db/client";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";

const blankToNull = (v: unknown) => (v === "" || v === null || v === undefined ? null : v);
const list = (max: number) => z.preprocess((v) => (Array.isArray(v) ? [...new Set(v.map(String).filter(Boolean))] : []), z.array(z.string().max(80)).max(max, `Choose at most ${max}.`));

const onboardingSchema = z.object({
  dateOfBirth: z.preprocess(
    blankToNull,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
      .refine((v) => {
        const d = new Date(v + "T00:00:00Z");
        const age = (Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000);
        return !Number.isNaN(d.getTime()) && age >= 13 && age <= 110;
      }, "You must be between 13 and 110 years old.")
      .nullable(),
  ),
  heightCm: z.preprocess((v) => (blankToNull(v) === null ? null : Number(v)), z.number({ error: "Height must be a number." }).min(90, "Height must be at least 90.").max(250, "Height must be at most 250.").nullable()),
  weightKg: z.preprocess((v) => (blankToNull(v) === null ? null : Number(v)), z.number({ error: "Weight must be a number." }).min(25, "Weight must be at least 25.").max(350, "Weight must be at most 350.").nullable()),
  experience: z.enum(["beginner", "intermediate", "advanced"], { error: "Choose your training experience." }),
  goal: z.enum(["hypertrophy", "strength", "general_fitness", "maintenance", "consistency"], { error: "Choose your main goal." }),
  trainingDaysPerWeek: z.coerce.number({ error: "Choose how many days you can train." }).int().min(1, "Choose between 1 and 7 days.").max(7, "Choose between 1 and 7 days."),
  sessionMinutes: z.coerce.number().refine((v) => (SESSION_MINUTES as readonly number[]).includes(v), "Choose a session length."),
  location: z.enum(LOCATIONS, { error: "Choose where you train." }),
  equipment: list(20),
  preferredExercises: list(10),
  avoidedExercises: list(20),
  limitations: z.preprocess((v) => String(v ?? "").trim(), z.string().max(500, "Please keep this under 500 characters.")),
  preferredSplit: z.enum(SPLIT_CHOICES, { error: "Choose a training split." }),
  priorities: list(2),
});

export async function getTrainingProfile(userId: string) {
  const db = await getDb();
  const [row] = await db.select().from(schema.trainingProfiles).where(eq(schema.trainingProfiles.userId, userId));
  return row ?? null;
}

/** Saves the questionnaire. Body details go on the main profile; training preferences get their own row. */
export async function saveOnboarding(userId: string, input: unknown): Promise<Result> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted answers.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();

  const equipmentSlugs = new Set((await db.select({ slug: schema.equipment.slug }).from(schema.equipment)).map((e) => e.slug));
  const exerciseSlugs = new Set((await db.select({ slug: schema.exercises.slug }).from(schema.exercises).where(eq(schema.exercises.status, "published"))).map((e) => e.slug));
  const equipment = d.equipment.filter((s) => equipmentSlugs.has(s));
  const avoided = d.avoidedExercises.filter((s) => exerciseSlugs.has(s));
  const preferred = d.preferredExercises.filter((s) => exerciseSlugs.has(s) && !avoided.includes(s));
  const priorities = d.priorities.filter((s) => (CATEGORY_SLUGS as readonly string[]).includes(s));

  const body = {
    dateOfBirth: d.dateOfBirth,
    heightCm: d.heightCm === null ? null : String(d.heightCm),
    weightKg: d.weightKg === null ? null : String(d.weightKg),
    experience: d.experience,
    goal: d.goal,
    trainingDaysPerWeek: d.trainingDaysPerWeek,
    updatedAt: new Date(),
  };
  await db.insert(schema.profiles).values({ userId, ...body }).onConflictDoUpdate({ target: schema.profiles.userId, set: body });

  const training = {
    sessionMinutes: d.sessionMinutes,
    location: d.location,
    equipment,
    preferredExercises: preferred,
    avoidedExercises: avoided,
    limitations: d.limitations,
    preferredSplit: d.preferredSplit,
    priorities,
    updatedAt: new Date(),
  };
  await db
    .insert(schema.trainingProfiles)
    .values({ userId, ...training, onboardedAt: new Date() })
    .onConflictDoUpdate({ target: schema.trainingProfiles.userId, set: training });
  return { ok: true };
}
