import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { isoDate, weekStart } from "@/lib/training";
import type { Result } from "@/server/auth/service";
import { fieldErrors } from "@/server/auth/validation";
import { getDb, schema } from "@/server/db/client";

const { workoutSessions: sessions, workoutSessionExercises: sessionExercises, workoutSets: sets, bodyMeasurements: measurements, exercises } = schema;

const optional = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(String(v).replace(",", "."))),
    z.number({ error: `${label} must be a number.` }).min(min, `${label} must be at least ${min}.`).max(max, `${label} must be at most ${max}.`).nullable(),
  );

const measurementSchema = z
  .object({
    measuredOn: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.")
      .refine((v) => !Number.isNaN(new Date(v + "T00:00:00Z").getTime()) && v <= isoDate(new Date(Date.now() + 24 * 3600 * 1000)) && v >= "2000-01-01", "Choose a date that is not in the future."),
    weightKg: optional(25, 350, "Weight"),
    waistCm: optional(30, 250, "Waist"),
    chestCm: optional(40, 250, "Chest"),
    hipsCm: optional(40, 250, "Hips"),
    armCm: optional(10, 100, "Arm"),
    thighCm: optional(20, 150, "Thigh"),
  })
  .refine((d) => [d.weightKg, d.waistCm, d.chestCm, d.hipsCm, d.armCm, d.thighCm].some((v) => v !== null), { message: "Enter at least one measurement.", path: ["weightKg"] });

/** One entry per day: saving again for the same date updates the fields that were filled in and keeps the rest. */
export async function saveMeasurement(userId: string, input: unknown): Promise<Result> {
  const parsed = measurementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, fields: fieldErrors(parsed.error) };
  const db = await getDb();
  const { measuredOn, ...values } = parsed.data;
  await db.insert(measurements).values({ userId, measuredOn, ...values }).onConflictDoUpdate({ target: [measurements.userId, measurements.measuredOn], set: Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null)) });
  await syncProfileWeight(userId);
  return { ok: true };
}

/** Keeps the profile weight in step with the newest weigh-in, because the nutrition estimates use it. */
async function syncProfileWeight(userId: string): Promise<void> {
  const db = await getDb();
  const [latest] = await db.select({ weightKg: measurements.weightKg }).from(measurements).where(and(eq(measurements.userId, userId), isNotNull(measurements.weightKg))).orderBy(desc(measurements.measuredOn)).limit(1);
  if (!latest?.weightKg) return;
  const set = { weightKg: String(latest.weightKg), updatedAt: new Date() };
  await db.insert(schema.profiles).values({ userId, ...set }).onConflictDoUpdate({ target: schema.profiles.userId, set });
}

export async function deleteMeasurement(userId: string, id: string): Promise<Result> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "This entry no longer exists." };
  const db = await getDb();
  const removed = await db.delete(measurements).where(and(eq(measurements.id, id), eq(measurements.userId, userId))).returning({ id: measurements.id });
  if (!removed.length) return { ok: false, error: "This entry no longer exists." };
  // A mistyped weigh-in must not keep driving the nutrition targets after it is deleted.
  await syncProfileWeight(userId);
  return { ok: true };
}

export async function listMeasurements(userId: string, limit = 200) {
  const db = await getDb();
  return db.select().from(measurements).where(eq(measurements.userId, userId)).orderBy(desc(measurements.measuredOn)).limit(limit);
}

export type PeriodStat = { start: string; sessions: number; sets: number; volumeKg: number };

type SessionRow = { id: string; startedAt: Date; sets: number; volumeKg: number };

async function completedSessions(userId: string): Promise<SessionRow[]> {
  const db = await getDb();
  return db
    .select({
      id: sessions.id,
      startedAt: sessions.startedAt,
      sets: sql<number>`(select count(*)::int from workout_sets s join workout_session_exercises se on s.session_exercise_id = se.id where se.session_id = "workout_sessions"."id")`,
      volumeKg: sql<number>`(select coalesce(sum(s.weight_kg * s.reps), 0)::float from workout_sets s join workout_session_exercises se on s.session_exercise_id = se.id where se.session_id = "workout_sessions"."id")`,
    })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt)))
    .orderBy(asc(sessions.startedAt));
}

function bucket(rows: SessionRow[], starts: string[], keyOf: (d: Date) => string): PeriodStat[] {
  const map = new Map(starts.map((s) => [s, { start: s, sessions: 0, sets: 0, volumeKg: 0 }]));
  for (const r of rows) {
    const b = map.get(keyOf(r.startedAt));
    if (!b) continue;
    b.sessions += 1;
    b.sets += r.sets;
    b.volumeKg += r.volumeKg;
  }
  return [...map.values()].map((b) => ({ ...b, volumeKg: Math.round(b.volumeKg) }));
}

/** Consecutive weeks, ending this week or last week, with at least one completed workout. */
export function weekStreak(weekStarts: Set<string>, today: Date): number {
  let cursor = new Date(weekStart(today) + "T00:00:00Z");
  if (!weekStarts.has(isoDate(cursor))) cursor = new Date(cursor.getTime() - 7 * 24 * 3600 * 1000);
  let streak = 0;
  while (weekStarts.has(isoDate(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 7 * 24 * 3600 * 1000);
  }
  return streak;
}

export async function trainingSummary(userId: string, today = new Date()) {
  const rows = await completedSessions(userId);
  const thisMonday = new Date(weekStart(today) + "T00:00:00Z");
  const weekStarts = Array.from({ length: 12 }, (_, i) => isoDate(new Date(thisMonday.getTime() - (11 - i) * 7 * 24 * 3600 * 1000)));
  const monthStarts = Array.from({ length: 6 }, (_, i) => isoDate(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - (5 - i), 1))));
  const weeks = bucket(rows, weekStarts, (d) => weekStart(d));
  const months = bucket(rows, monthStarts, (d) => isoDate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))));
  return {
    totalSessions: rows.length,
    thisWeek: weeks[weeks.length - 1],
    lastWeek: weeks[weeks.length - 2],
    streakWeeks: weekStreak(new Set(rows.map((r) => weekStart(r.startedAt))), today),
    weeks,
    months,
  };
}

/** The heaviest set logged for each exercise, most recently trained first. */
export async function personalRecords(userId: string, limit = 12) {
  const db = await getDb();
  const rows = await db
    .select({ exerciseId: exercises.id, slug: exercises.slug, name: exercises.name, weightKg: sets.weightKg, reps: sets.reps, date: sessions.startedAt })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt)))
    .orderBy(asc(sessions.startedAt));
  const best = new Map<string, { exerciseId: string; slug: string; name: string; weightKg: number; reps: number; date: Date; lastTrained: Date }>();
  for (const r of rows) {
    const b = best.get(r.exerciseId);
    if (!b || r.weightKg > b.weightKg || (r.weightKg === b.weightKg && r.reps > b.reps)) best.set(r.exerciseId, { ...r, lastTrained: r.date });
    else b.lastTrained = r.date;
  }
  return [...best.values()].sort((a, b) => b.lastTrained.getTime() - a.lastTrained.getTime()).slice(0, limit);
}

/** Per-session history of one exercise: best set and total volume. */
export async function exerciseHistory(userId: string, exerciseId: string) {
  if (!z.uuid().safeParse(exerciseId).success) return [];
  const db = await getDb();
  const rows = await db
    .select({ sessionId: sessions.id, date: sessions.startedAt, weightKg: sets.weightKg, reps: sets.reps })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt), eq(sessionExercises.exerciseId, exerciseId)))
    .orderBy(asc(sessions.startedAt), asc(sets.setNumber));
  const bySession = new Map<string, { sessionId: string; date: Date; topWeightKg: number; topReps: number; sets: number; volumeKg: number }>();
  for (const r of rows) {
    const s = bySession.get(r.sessionId) ?? { sessionId: r.sessionId, date: r.date, topWeightKg: -1, topReps: 0, sets: 0, volumeKg: 0 };
    if (r.weightKg > s.topWeightKg || (r.weightKg === s.topWeightKg && r.reps > s.topReps)) {
      s.topWeightKg = r.weightKg;
      s.topReps = r.reps;
    }
    s.sets += 1;
    s.volumeKg += r.weightKg * r.reps;
    bySession.set(r.sessionId, s);
  }
  return [...bySession.values()].map((s) => ({ ...s, volumeKg: Math.round(s.volumeKg) }));
}

/** Exercises this member has logged at least once, for the exercise picker on the progress page. */
export async function trainedExercises(userId: string) {
  const db = await getDb();
  return db
    .selectDistinct({ id: exercises.id, name: exercises.name })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt), sql`exists (select 1 from workout_sets s where s.session_exercise_id = "workout_session_exercises"."id")`))
    .orderBy(asc(exercises.name));
}

/** Removes every workout, plan and measurement of one member. The account itself is kept. */
export async function deleteTrainingData(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(schema.workoutPlans).where(eq(schema.workoutPlans.userId, userId));
  await db.delete(measurements).where(eq(measurements.userId, userId));
}

/** The member's own training records, for the "Download my data" control. */
export async function exportTrainingData(userId: string) {
  const db = await getDb();
  const [questionnaire] = await db.select().from(schema.trainingProfiles).where(eq(schema.trainingProfiles.userId, userId));
  const plans = await db.select().from(schema.workoutPlans).where(eq(schema.workoutPlans.userId, userId)).orderBy(asc(schema.workoutPlans.createdAt));
  const planExercises = await db
    .select({ planId: schema.workoutPlanDays.planId, day: schema.workoutPlanDays.name, weekday: schema.workoutPlanDays.weekday, dayPosition: schema.workoutPlanDays.position, position: schema.workoutPlanExercises.position, exercise: exercises.name, sets: schema.workoutPlanExercises.sets, repsMin: schema.workoutPlanExercises.repsMin, repsMax: schema.workoutPlanExercises.repsMax, restSeconds: schema.workoutPlanExercises.restSeconds })
    .from(schema.workoutPlanExercises)
    .innerJoin(schema.workoutPlanDays, eq(schema.workoutPlanDays.id, schema.workoutPlanExercises.dayId))
    .innerJoin(schema.workoutPlans, eq(schema.workoutPlans.id, schema.workoutPlanDays.planId))
    .innerJoin(exercises, eq(exercises.id, schema.workoutPlanExercises.exerciseId))
    .where(eq(schema.workoutPlans.userId, userId))
    .orderBy(asc(schema.workoutPlanDays.position), asc(schema.workoutPlanExercises.position));
  const workouts = await db.select().from(sessions).where(eq(sessions.userId, userId)).orderBy(asc(sessions.startedAt));
  const loggedSets = await db
    .select({ sessionId: sessionExercises.sessionId, exercise: exercises.name, setNumber: sets.setNumber, weightKg: sets.weightKg, reps: sets.reps })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(eq(sessions.userId, userId))
    .orderBy(asc(sessionExercises.position), asc(sets.setNumber));
  return {
    questionnaire: questionnaire ?? null,
    plans: plans.map((p) => ({ ...p, exercises: planExercises.filter((e) => e.planId === p.id).map((row) => ({ ...row, planId: undefined })) })),
    workouts: workouts.map((w) => ({ ...w, sets: loggedSets.filter((s) => s.sessionId === w.id).map((row) => ({ ...row, sessionId: undefined })) })),
    measurements: await db.select().from(measurements).where(eq(measurements.userId, userId)).orderBy(asc(measurements.measuredOn)),
  };
}
