/**
 * Administration of the exercise library and anatomy content.
 * Every function re-checks that the actor is an active administrator.
 */
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { assertAdmin } from "../admin/service";
import type { Result, SafeUser } from "../auth/service";
import { fieldErrors } from "../auth/validation";
import { getDb, schema } from "../db/client";
import { CATEGORY_SLUGS, DIFFICULTIES, EQUIPMENT_KINDS, EXERCISE_TYPES, MECHANICS, MOVEMENT_PATTERNS, TRAINING_GOALS } from "./taxonomy";

const { exercises, muscles, equipment, exerciseMuscles, exerciseRelations } = schema;

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Turns a textarea (one item per line) or an array into a clean list. */
const lines = (max: number, maxLen = 400) =>
  z.preprocess(
    (v) =>
      (Array.isArray(v) ? v : String(v ?? "").split(/\r?\n/))
        .map((s) => String(s).trim())
        .filter(Boolean),
    z.array(z.string().max(maxLen, "A line is too long.")).max(max, `Use at most ${max} lines.`),
  );
const idList = z.preprocess((v) => (Array.isArray(v) ? v : v ? [v] : []), z.array(z.uuid()).max(30));
const text = (label: string, max: number, min = 1) => z.string().trim().min(min, `${label} is required.`).max(max, `${label} is too long.`);

const exerciseSchema = z.object({
  name: text("Name", 120, 3),
  slug: z.string().trim().max(80).optional(),
  description: text("Description", 600, 10),
  categorySlug: z.enum(CATEGORY_SLUGS, "Choose a muscle category."),
  primaryMuscleId: z.uuid("Choose the primary muscle."),
  secondaryMuscleIds: idList,
  equipmentSlug: text("Equipment", 80),
  difficulty: z.enum(DIFFICULTIES, "Choose a difficulty."),
  exerciseType: z.enum(EXERCISE_TYPES, "Choose an exercise type."),
  mechanics: z.enum(MECHANICS, "Choose compound or isolation."),
  movementPattern: z.enum(MOVEMENT_PATTERNS, "Choose a movement pattern."),
  goals: z.preprocess((v) => (Array.isArray(v) ? v : v ? [v] : []), z.array(z.enum(TRAINING_GOALS)).min(1, "Choose at least one training goal.")),
  startingPosition: text("Starting position", 600, 10),
  execution: lines(10).refine((v) => v.length >= 2, "Give at least two execution steps, one per line."),
  breathing: text("Breathing", 300, 5),
  recommendedSets: text("Sets", 40),
  recommendedReps: text("Repetitions", 40),
  restInterval: text("Rest", 40),
  commonMistakes: lines(10),
  safety: lines(10),
  easierIds: idList,
  harderIds: idList,
  alternativeIds: idList,
  status: z.enum(["draft", "published"]),
});
export type ExerciseInput = z.input<typeof exerciseSchema>;

export async function saveExercise(actor: SafeUser, id: string | null, input: unknown): Promise<Result<{ slug: string; id: string }>> {
  assertAdmin(actor);
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const fail = (field: string, message: string): Result<{ slug: string; id: string }> => ({ ok: false, error: "Please fix the highlighted fields.", fields: { [field]: message } });

  const slug = slugify(d.slug || d.name);
  if (!slug) return fail("slug", "Enter a web address using letters or numbers.");
  const [clash] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(id ? and(eq(exercises.slug, slug), ne(exercises.id, id)) : eq(exercises.slug, slug));
  if (clash) return fail("slug", "Another exercise already uses this web address.");

  const [primary] = await db.select().from(muscles).where(eq(muscles.id, d.primaryMuscleId));
  if (!primary) return fail("primaryMuscleId", "Choose the primary muscle.");
  if (primary.categorySlug !== d.categorySlug) return fail("primaryMuscleId", "The primary muscle must belong to the chosen muscle category.");
  const [eq1] = await db.select().from(equipment).where(eq(equipment.slug, d.equipmentSlug));
  if (!eq1) return fail("equipmentSlug", "Choose equipment from the list.");

  const secondaryIds = [...new Set(d.secondaryMuscleIds)].filter((m) => m !== d.primaryMuscleId);
  if (secondaryIds.length) {
    const found = await db.select({ id: muscles.id }).from(muscles).where(inArray(muscles.id, secondaryIds));
    if (found.length !== secondaryIds.length) return fail("secondaryMuscleIds", "One of the secondary muscles no longer exists.");
  }

  const values = {
    slug,
    name: d.name,
    description: d.description,
    categorySlug: d.categorySlug,
    equipmentSlug: d.equipmentSlug,
    difficulty: d.difficulty,
    exerciseType: d.exerciseType,
    mechanics: d.mechanics,
    movementPattern: d.movementPattern,
    goals: d.goals,
    startingPosition: d.startingPosition,
    execution: d.execution,
    breathing: d.breathing,
    recommendedSets: d.recommendedSets,
    recommendedReps: d.recommendedReps,
    restInterval: d.restInterval,
    commonMistakes: d.commonMistakes,
    safety: d.safety,
    status: d.status,
    updatedAt: new Date(),
  };

  let exerciseId = id;
  if (id) {
    const updated = await db.update(exercises).set(values).where(eq(exercises.id, id)).returning({ id: exercises.id });
    if (updated.length === 0) return { ok: false, error: "This exercise no longer exists." };
  } else {
    const [row] = await db.insert(exercises).values(values).returning({ id: exercises.id });
    exerciseId = row.id;
  }
  const eid = exerciseId!;

  await db.delete(exerciseMuscles).where(eq(exerciseMuscles.exerciseId, eid));
  await db.insert(exerciseMuscles).values([
    { exerciseId: eid, muscleId: d.primaryMuscleId, role: "primary" as const },
    ...secondaryIds.map((muscleId) => ({ exerciseId: eid, muscleId, role: "secondary" as const })),
  ]);

  await db.delete(exerciseRelations).where(eq(exerciseRelations.exerciseId, eid));
  const relationRows = (
    [
      ["easier", d.easierIds],
      ["harder", d.harderIds],
      ["alternative", d.alternativeIds],
    ] as const
  ).flatMap(([kind, ids]) => [...new Set(ids)].filter((r) => r !== eid).map((relatedExerciseId) => ({ exerciseId: eid, relatedExerciseId, kind })));
  if (relationRows.length) {
    const wanted = [...new Set(relationRows.map((r) => r.relatedExerciseId))];
    const existing = new Set((await db.select({ id: exercises.id }).from(exercises).where(inArray(exercises.id, wanted))).map((r) => r.id));
    const valid = relationRows.filter((r) => existing.has(r.relatedExerciseId));
    if (valid.length) await db.insert(exerciseRelations).values(valid).onConflictDoNothing();
  }

  await db.insert(schema.auditLog).values({ actorId: actor.id, action: id ? "exercise.update" : "exercise.create", target: slug });
  return { ok: true, slug, id: eid };
}

export async function deleteExercise(actor: SafeUser, id: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const [logged] = await db.select({ id: schema.workoutSessionExercises.id }).from(schema.workoutSessionExercises).where(eq(schema.workoutSessionExercises.exerciseId, id)).limit(1);
  if (logged) return { ok: false, error: "Members have logged workouts with this exercise, so it cannot be deleted. Move it to drafts instead." };
  const removed = await db.delete(exercises).where(eq(exercises.id, id)).returning({ slug: exercises.slug });
  if (removed.length === 0) return { ok: false, error: "This exercise no longer exists." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "exercise.delete", target: removed[0].slug });
  return { ok: true };
}

export async function setExerciseStatus(actor: SafeUser, id: string, status: "draft" | "published"): Promise<Result> {
  assertAdmin(actor);
  if (status !== "draft" && status !== "published") return { ok: false, error: "Unknown status." };
  const db = await getDb();
  const updated = await db.update(exercises).set({ status, updatedAt: new Date() }).where(eq(exercises.id, id)).returning({ slug: exercises.slug });
  if (updated.length === 0) return { ok: false, error: "This exercise no longer exists." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: `exercise.${status === "published" ? "publish" : "unpublish"}`, target: updated[0].slug });
  return { ok: true };
}

/** All exercises including drafts, for the admin list. */
export async function listAllExercises(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  return db
    .select({
      id: exercises.id,
      slug: exercises.slug,
      name: exercises.name,
      categorySlug: exercises.categorySlug,
      difficulty: exercises.difficulty,
      status: exercises.status,
      equipmentName: equipment.name,
      updatedAt: exercises.updatedAt,
    })
    .from(exercises)
    .innerJoin(equipment, eq(equipment.slug, exercises.equipmentSlug))
    .orderBy(asc(exercises.name));
}

export async function libraryStats(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  const [[e], [m], [q]] = await Promise.all([
    db.select({ total: sql<number>`count(*)::int`, drafts: sql<number>`count(*) filter (where ${exercises.status} = 'draft')::int` }).from(exercises),
    db.select({ total: sql<number>`count(*)::int` }).from(muscles),
    db.select({ total: sql<number>`count(*)::int` }).from(equipment),
  ]);
  return { exercises: e.total, drafts: e.drafts, muscles: m.total, equipment: q.total };
}

/* ---------- Anatomy ---------- */

const muscleSchema = z.object({
  name: text("Name", 120, 2),
  location: text("Location", 600, 10),
  function: text("Function", 800, 10),
  origin: z.string().trim().max(400, "Origin is too long."),
  insertion: z.string().trim().max(400, "Insertion is too long."),
  movements: lines(10, 120),
  trainingNotes: z.string().trim().max(800, "Training notes are too long."),
  commonMistakes: lines(10),
});

/** Edits a muscle's educational text. Its category and place in the hierarchy are fixed. */
export async function updateMuscle(actor: SafeUser, id: string, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = muscleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const updated = await db
    .update(muscles)
    .set({ ...d, origin: d.origin || null, insertion: d.insertion || null, updatedAt: new Date() })
    .where(eq(muscles.id, id))
    .returning({ slug: muscles.slug });
  if (updated.length === 0) return { ok: false, error: "This muscle no longer exists." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "muscle.update", target: updated[0].slug });
  return { ok: true };
}

export async function updateCategoryDescription(actor: SafeUser, slug: string, description: string): Promise<Result> {
  assertAdmin(actor);
  const value = description.trim();
  if (value.length < 10 || value.length > 600) return { ok: false, error: "Use between 10 and 600 characters." };
  const db = await getDb();
  const updated = await db.update(schema.muscleCategories).set({ description: value }).where(eq(schema.muscleCategories.slug, slug)).returning({ slug: schema.muscleCategories.slug });
  if (updated.length === 0) return { ok: false, error: "Unknown category." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "category.update", target: slug });
  return { ok: true };
}

/* ---------- Equipment ---------- */

const equipmentSchema = z.object({ name: text("Name", 80, 2), kind: z.enum(EQUIPMENT_KINDS, "Choose a kind.") });

export async function addEquipment(actor: SafeUser, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = equipmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: Object.values(fieldErrors(parsed.error))[0] };
  const slug = slugify(parsed.data.name);
  if (!slug) return { ok: false, error: "Enter a name using letters or numbers." };
  const db = await getDb();
  const inserted = await db.insert(equipment).values({ slug, ...parsed.data }).onConflictDoNothing().returning({ slug: equipment.slug });
  if (inserted.length === 0) return { ok: false, error: "Equipment with this name already exists." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "equipment.create", target: slug });
  return { ok: true };
}

export async function deleteEquipment(actor: SafeUser, slug: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const [used] = await db.select({ n: sql<number>`count(*)::int` }).from(exercises).where(eq(exercises.equipmentSlug, slug));
  if (used.n > 0) return { ok: false, error: `This equipment is used by ${used.n} exercise(s). Change those exercises first.` };
  const removed = await db.delete(equipment).where(eq(equipment.slug, slug)).returning({ slug: equipment.slug });
  if (removed.length === 0) return { ok: false, error: "This equipment no longer exists." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "equipment.delete", target: slug });
  return { ok: true };
}
