import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { LIMITS, SPLIT_CHOICES, type SplitChoice } from "@/lib/training";
import type { Result } from "@/server/auth/service";
import { getDb, schema, type Db } from "@/server/db/client";
import { buildPlan, defaultDose, type GeneratorInput, type LibraryExercise } from "./generator";

const { workoutPlans: plans, workoutPlanDays: days, workoutPlanExercises: planExercises, exercises } = schema;

async function loadLibrary(db: Db): Promise<LibraryExercise[]> {
  const rows = await db
    .select({ id: exercises.id, slug: exercises.slug, name: exercises.name, categorySlug: exercises.categorySlug, equipmentSlug: exercises.equipmentSlug, difficulty: exercises.difficulty, mechanics: exercises.mechanics, movementPattern: exercises.movementPattern })
    .from(exercises)
    .where(eq(exercises.status, "published"))
    .orderBy(asc(exercises.name));
  return rows;
}

export async function listPlans(userId: string) {
  const db = await getDb();
  return db
    .select({
      id: plans.id,
      name: plans.name,
      split: plans.split,
      source: plans.source,
      isActive: plans.isActive,
      createdAt: plans.createdAt,
      dayCount: sql<number>`(select count(*)::int from workout_plan_days d where d.plan_id = "workout_plans"."id")`,
      exerciseCount: sql<number>`(select count(*)::int from workout_plan_exercises pe join workout_plan_days d on pe.day_id = d.id where d.plan_id = "workout_plans"."id")`,
    })
    .from(plans)
    .where(eq(plans.userId, userId))
    .orderBy(desc(plans.isActive), desc(plans.createdAt));
}

export async function getPlan(userId: string, planId: string) {
  if (!z.uuid().safeParse(planId).success) return null;
  const db = await getDb();
  const [plan] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.userId, userId)));
  if (!plan) return null;
  const dayRows = await db.select().from(days).where(eq(days.planId, plan.id)).orderBy(asc(days.position));
  const rows = dayRows.length
    ? await db
        .select({
          id: planExercises.id,
          dayId: planExercises.dayId,
          position: planExercises.position,
          sets: planExercises.sets,
          repsMin: planExercises.repsMin,
          repsMax: planExercises.repsMax,
          restSeconds: planExercises.restSeconds,
          exerciseId: exercises.id,
          slug: exercises.slug,
          name: exercises.name,
          categorySlug: exercises.categorySlug,
          equipmentSlug: exercises.equipmentSlug,
          mechanics: exercises.mechanics,
        })
        .from(planExercises)
        .innerJoin(exercises, eq(exercises.id, planExercises.exerciseId))
        .where(inArray(planExercises.dayId, dayRows.map((d) => d.id)))
        .orderBy(asc(planExercises.position))
    : [];
  return { ...plan, days: dayRows.map((d) => ({ ...d, exercises: rows.filter((r) => r.dayId === d.id) })) };
}
export type PlanDetail = NonNullable<Awaited<ReturnType<typeof getPlan>>>;

export async function getActivePlan(userId: string) {
  const db = await getDb();
  const [row] = await db.select({ id: plans.id }).from(plans).where(and(eq(plans.userId, userId), eq(plans.isActive, true)));
  return row ? getPlan(userId, row.id) : null;
}

async function planCount(db: Db, userId: string): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(plans).where(eq(plans.userId, userId));
  return row.n;
}

const overridesSchema = z.object({
  days: z.coerce.number().int().min(1).max(7).optional(),
  split: z.enum(SPLIT_CHOICES).optional(),
});

/** Builds a plan from the member's questionnaire answers and saves it. The newest generated plan becomes the active one. */
export async function generatePlan(userId: string, overrides: unknown = {}): Promise<Result<{ planId: string }>> {
  const o = overridesSchema.safeParse(overrides);
  if (!o.success) return { ok: false, error: "Choose between 1 and 7 training days and a valid split." };
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const [training] = await db.select().from(schema.trainingProfiles).where(eq(schema.trainingProfiles.userId, userId));
  if (!profile?.experience || !profile.goal || !profile.trainingDaysPerWeek || !training) return { ok: false, error: "Please answer the training questionnaire first." };
  if ((await planCount(db, userId)) >= LIMITS.plansPerUser) return { ok: false, error: `You can keep up to ${LIMITS.plansPerUser} plans. Delete one you no longer use first.` };

  const input: GeneratorInput = {
    experience: profile.experience,
    goal: profile.goal,
    days: o.data.days ?? profile.trainingDaysPerWeek,
    sessionMinutes: training.sessionMinutes,
    equipment: training.location === "home" && training.equipment.length === 0 ? ["bodyweight"] : training.equipment,
    avoided: training.avoidedExercises,
    preferred: training.preferredExercises,
    priorities: training.priorities,
    split: (o.data.split ?? training.preferredSplit) as SplitChoice,
    hasLimitations: training.limitations.trim().length > 0,
  };
  const draft = buildPlan(input, await loadLibrary(db));

  await db.update(plans).set({ isActive: false }).where(eq(plans.userId, userId));
  const [plan] = await db
    .insert(plans)
    .values({ userId, name: draft.name, split: draft.split, goal: profile.goal, source: draft.split === "custom" ? "custom" : "generated", explanation: draft.explanation, isActive: true })
    .returning({ id: plans.id });
  for (const [i, day] of draft.days.entries()) {
    const [row] = await db.insert(days).values({ planId: plan.id, position: i, name: day.name, weekday: day.weekday }).returning({ id: days.id });
    if (day.exercises.length)
      await db.insert(planExercises).values(day.exercises.map((e, position) => ({ dayId: row.id, exerciseId: e.exerciseId, position, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSeconds: e.restSeconds })));
  }
  return { ok: true, planId: plan.id };
}

async function ownedPlan(db: Db, userId: string, planId: string) {
  if (!z.uuid().safeParse(planId).success) return null;
  const [row] = await db.select().from(plans).where(and(eq(plans.id, planId), eq(plans.userId, userId)));
  return row ?? null;
}

async function ownedDay(db: Db, userId: string, dayId: string) {
  if (!z.uuid().safeParse(dayId).success) return null;
  const [row] = await db
    .select({ id: days.id, planId: days.planId, position: days.position, goal: plans.goal })
    .from(days)
    .innerJoin(plans, eq(plans.id, days.planId))
    .where(and(eq(days.id, dayId), eq(plans.userId, userId)));
  return row ?? null;
}

async function ownedPlanExercise(db: Db, userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [row] = await db
    .select({ id: planExercises.id, dayId: planExercises.dayId, position: planExercises.position, planId: days.planId })
    .from(planExercises)
    .innerJoin(days, eq(days.id, planExercises.dayId))
    .innerJoin(plans, eq(plans.id, days.planId))
    .where(and(eq(planExercises.id, id), eq(plans.userId, userId)));
  return row ?? null;
}

const gone: Result<{ planId: string }> = { ok: false, error: "This plan no longer exists." };
const touch = (db: Db, planId: string) => db.update(plans).set({ updatedAt: new Date() }).where(eq(plans.id, planId));
const nameSchema = z.string().trim().min(1, "Enter a name.").max(60, "Keep the name under 60 characters.");

export async function renamePlan(userId: string, planId: string, name: unknown): Promise<Result> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const db = await getDb();
  if (!(await ownedPlan(db, userId, planId))) return gone;
  await db.update(plans).set({ name: parsed.data, updatedAt: new Date() }).where(eq(plans.id, planId));
  return { ok: true };
}

export async function deletePlan(userId: string, planId: string): Promise<Result> {
  const db = await getDb();
  if (!(await ownedPlan(db, userId, planId))) return gone;
  await db.delete(plans).where(eq(plans.id, planId));
  return { ok: true };
}

export async function activatePlan(userId: string, planId: string): Promise<Result> {
  const db = await getDb();
  if (!(await ownedPlan(db, userId, planId))) return gone;
  await db.update(plans).set({ isActive: false }).where(eq(plans.userId, userId));
  await db.update(plans).set({ isActive: true }).where(eq(plans.id, planId));
  return { ok: true };
}

export async function duplicatePlan(userId: string, planId: string): Promise<Result<{ planId: string }>> {
  const source = await getPlan(userId, planId);
  if (!source) return gone;
  const db = await getDb();
  if ((await planCount(db, userId)) >= LIMITS.plansPerUser) return { ok: false, error: `You can keep up to ${LIMITS.plansPerUser} plans. Delete one you no longer use first.` };
  const [copy] = await db
    .insert(plans)
    .values({ userId, name: `${source.name} (copy)`.slice(0, 60), split: source.split, goal: source.goal, source: "copy", explanation: source.explanation, isActive: false })
    .returning({ id: plans.id });
  for (const day of source.days) {
    const [row] = await db.insert(days).values({ planId: copy.id, position: day.position, name: day.name, weekday: day.weekday }).returning({ id: days.id });
    if (day.exercises.length)
      await db.insert(planExercises).values(day.exercises.map((e) => ({ dayId: row.id, exerciseId: e.exerciseId, position: e.position, sets: e.sets, repsMin: e.repsMin, repsMax: e.repsMax, restSeconds: e.restSeconds })));
  }
  return { ok: true, planId: copy.id };
}

/** An empty plan the member fills in by hand. */
export async function createEmptyPlan(userId: string, name: unknown): Promise<Result<{ planId: string }>> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const db = await getDb();
  if ((await planCount(db, userId)) >= LIMITS.plansPerUser) return { ok: false, error: `You can keep up to ${LIMITS.plansPerUser} plans. Delete one you no longer use first.` };
  const [profile] = await db.select({ goal: schema.profiles.goal }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const [plan] = await db.insert(plans).values({ userId, name: parsed.data, split: "custom", goal: profile?.goal ?? null, source: "custom", explanation: null, isActive: false }).returning({ id: plans.id });
  await db.insert(days).values({ planId: plan.id, position: 0, name: "Day 1", weekday: null });
  return { ok: true, planId: plan.id };
}

export async function addDay(userId: string, planId: string): Promise<Result> {
  const db = await getDb();
  if (!(await ownedPlan(db, userId, planId))) return gone;
  const existing = await db.select({ position: days.position }).from(days).where(eq(days.planId, planId));
  if (existing.length >= LIMITS.daysPerPlan) return { ok: false, error: `A plan can have up to ${LIMITS.daysPerPlan} days.` };
  const position = existing.reduce((m, d) => Math.max(m, d.position), -1) + 1;
  await db.insert(days).values({ planId, position, name: `Day ${existing.length + 1}`, weekday: null });
  await touch(db, planId);
  return { ok: true };
}

export async function updateDay(userId: string, dayId: string, input: { name: unknown; weekday: unknown }): Promise<Result<{ planId: string }>> {
  const name = nameSchema.safeParse(input.name);
  if (!name.success) return { ok: false, error: name.error.issues[0].message };
  const weekday = input.weekday === "" || input.weekday === null || input.weekday === undefined ? null : Number(input.weekday);
  if (weekday !== null && !(Number.isInteger(weekday) && weekday >= 0 && weekday <= 6)) return { ok: false, error: "Choose a valid weekday." };
  const db = await getDb();
  const day = await ownedDay(db, userId, dayId);
  if (!day) return gone;
  await db.update(days).set({ name: name.data, weekday }).where(eq(days.id, dayId));
  await touch(db, day.planId);
  return { ok: true, planId: day.planId };
}

export async function deleteDay(userId: string, dayId: string): Promise<Result<{ planId: string }>> {
  const db = await getDb();
  const day = await ownedDay(db, userId, dayId);
  if (!day) return gone;
  await db.delete(days).where(eq(days.id, dayId));
  await touch(db, day.planId);
  return { ok: true, planId: day.planId };
}

async function publishedExercise(db: Db, exerciseId: string) {
  if (!z.uuid().safeParse(exerciseId).success) return null;
  const [row] = await db.select({ id: exercises.id, mechanics: exercises.mechanics }).from(exercises).where(and(eq(exercises.id, exerciseId), eq(exercises.status, "published")));
  return row ?? null;
}

export async function addExercise(userId: string, dayId: string, exerciseId: string): Promise<Result<{ planId: string }>> {
  const db = await getDb();
  const day = await ownedDay(db, userId, dayId);
  if (!day) return gone;
  const exercise = await publishedExercise(db, exerciseId);
  if (!exercise) return { ok: false, error: "Choose an exercise from the list." };
  const existing = await db.select({ position: planExercises.position, exerciseId: planExercises.exerciseId }).from(planExercises).where(eq(planExercises.dayId, dayId));
  if (existing.length >= LIMITS.exercisesPerDay) return { ok: false, error: `A day can have up to ${LIMITS.exercisesPerDay} exercises.` };
  if (existing.some((e) => e.exerciseId === exerciseId)) return { ok: false, error: "That exercise is already in this day." };
  const [profile] = await db.select({ experience: schema.profiles.experience }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const dose = defaultDose(day.goal, profile?.experience ?? null, exercise.mechanics);
  await db.insert(planExercises).values({ dayId, exerciseId, position: existing.reduce((m, e) => Math.max(m, e.position), -1) + 1, ...dose });
  await touch(db, day.planId);
  return { ok: true, planId: day.planId };
}

const doseSchema = z
  .object({
    sets: z.coerce.number({ error: "Sets must be a number." }).int().min(1, "Use at least 1 set.").max(LIMITS.setsPerExercise, `Use at most ${LIMITS.setsPerExercise} sets.`),
    repsMin: z.coerce.number({ error: "Repetitions must be a number." }).int().min(1, "Use at least 1 repetition.").max(100, "Use at most 100 repetitions."),
    repsMax: z.coerce.number({ error: "Repetitions must be a number." }).int().min(1, "Use at least 1 repetition.").max(100, "Use at most 100 repetitions."),
    restSeconds: z.coerce.number({ error: "Rest must be a number." }).int().min(0, "Rest cannot be negative.").max(600, "Use at most 600 seconds of rest."),
  })
  .refine((d) => d.repsMax >= d.repsMin, "The higher repetition number must not be below the lower one.");

export async function updateExercise(userId: string, id: string, input: unknown): Promise<Result<{ planId: string }>> {
  const parsed = doseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const db = await getDb();
  const row = await ownedPlanExercise(db, userId, id);
  if (!row) return gone;
  await db.update(planExercises).set(parsed.data).where(eq(planExercises.id, id));
  await touch(db, row.planId);
  return { ok: true, planId: row.planId };
}

export async function replaceExercise(userId: string, id: string, exerciseId: string): Promise<Result<{ planId: string }>> {
  const db = await getDb();
  const row = await ownedPlanExercise(db, userId, id);
  if (!row) return gone;
  if (!(await publishedExercise(db, exerciseId))) return { ok: false, error: "Choose an exercise from the list." };
  const [duplicate] = await db.select({ id: planExercises.id }).from(planExercises).where(and(eq(planExercises.dayId, row.dayId), eq(planExercises.exerciseId, exerciseId)));
  if (duplicate && duplicate.id !== id) return { ok: false, error: "That exercise is already in this day." };
  await db.update(planExercises).set({ exerciseId }).where(eq(planExercises.id, id));
  await touch(db, row.planId);
  return { ok: true, planId: row.planId };
}

export async function removeExercise(userId: string, id: string): Promise<Result<{ planId: string }>> {
  const db = await getDb();
  const row = await ownedPlanExercise(db, userId, id);
  if (!row) return gone;
  await db.delete(planExercises).where(eq(planExercises.id, id));
  await touch(db, row.planId);
  return { ok: true, planId: row.planId };
}

/** Moves an exercise one place earlier or later within its day. */
export async function moveExercise(userId: string, id: string, direction: "up" | "down"): Promise<Result<{ planId: string }>> {
  const db = await getDb();
  const row = await ownedPlanExercise(db, userId, id);
  if (!row) return gone;
  const siblings = await db.select({ id: planExercises.id, position: planExercises.position }).from(planExercises).where(eq(planExercises.dayId, row.dayId)).orderBy(asc(planExercises.position));
  const index = siblings.findIndex((s) => s.id === id);
  const other = siblings[direction === "up" ? index - 1 : index + 1];
  if (other) {
    siblings[index] = other;
    siblings[direction === "up" ? index - 1 : index + 1] = { id, position: row.position };
    for (const [position, s] of siblings.entries()) await db.update(planExercises).set({ position }).where(eq(planExercises.id, s.id));
    await touch(db, row.planId);
  }
  return { ok: true, planId: row.planId };
}

/** Exercises a member can pick from, grouped for the "add" and "replace" menus. */
export async function exerciseOptions() {
  const db = await getDb();
  return db
    .select({ id: exercises.id, slug: exercises.slug, name: exercises.name, categorySlug: exercises.categorySlug, movementPattern: exercises.movementPattern })
    .from(exercises)
    .where(eq(exercises.status, "published"))
    .orderBy(asc(exercises.categorySlug), asc(exercises.name));
}
