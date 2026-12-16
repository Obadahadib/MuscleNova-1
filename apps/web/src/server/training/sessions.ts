import { and, asc, desc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { LIMITS } from "@/lib/training";
import type { Result } from "@/server/auth/service";
import { getDb, schema, type Db } from "@/server/db/client";
import { defaultDose } from "./generator";

const { workoutSessions: sessions, workoutSessionExercises: sessionExercises, workoutSets: sets, workoutPlanDays: days, workoutPlanExercises: planExercises, workoutPlans: plans, exercises } = schema;

const isUuid = (v: string) => z.uuid().safeParse(v).success;

/**
 * Starts a workout from a plan day, or an empty one when `dayId` is null.
 * An unfinished session for the same day is continued instead of starting a second one.
 */
export async function startSession(userId: string, dayId: string | null): Promise<Result<{ sessionId: string }>> {
  const db = await getDb();
  if (!dayId) {
    const [open] = await db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, userId), isNull(sessions.completedAt), isNull(sessions.planDayId)));
    if (open) return { ok: true, sessionId: open.id };
    const [row] = await db.insert(sessions).values({ userId, name: "Free workout" }).returning({ id: sessions.id });
    return { ok: true, sessionId: row.id };
  }
  if (!isUuid(dayId)) return { ok: false, error: "This workout day no longer exists." };
  const [day] = await db
    .select({ id: days.id, name: days.name, planId: days.planId })
    .from(days)
    .innerJoin(plans, eq(plans.id, days.planId))
    .where(and(eq(days.id, dayId), eq(plans.userId, userId)));
  if (!day) return { ok: false, error: "This workout day no longer exists." };
  const [open] = await db.select({ id: sessions.id }).from(sessions).where(and(eq(sessions.userId, userId), eq(sessions.planDayId, dayId), isNull(sessions.completedAt)));
  if (open) return { ok: true, sessionId: open.id };
  const planned = await db.select().from(planExercises).where(eq(planExercises.dayId, dayId)).orderBy(asc(planExercises.position));
  if (planned.length === 0) return { ok: false, error: "This day has no exercises yet. Add some before starting the workout." };
  const [row] = await db.insert(sessions).values({ userId, planId: day.planId, planDayId: day.id, name: day.name }).returning({ id: sessions.id });
  await db.insert(sessionExercises).values(planned.map((p) => ({ sessionId: row.id, exerciseId: p.exerciseId, position: p.position, targetSets: p.sets, repsMin: p.repsMin, repsMax: p.repsMax, restSeconds: p.restSeconds })));
  return { ok: true, sessionId: row.id };
}

async function ownedSession(db: Db, userId: string, sessionId: string) {
  if (!isUuid(sessionId)) return null;
  const [row] = await db.select().from(sessions).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
  return row ?? null;
}

async function ownedSessionExercise(db: Db, userId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ id: sessionExercises.id, sessionId: sessionExercises.sessionId, exerciseId: sessionExercises.exerciseId })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .where(and(eq(sessionExercises.id, id), eq(sessions.userId, userId)));
  return row ?? null;
}

export type LoggedSet = { setNumber: number; weightKg: number; reps: number };

/** The most recent earlier completed session in which this member logged sets for the exercise. */
async function previousPerformance(db: Db, userId: string, exerciseId: string, before: Date): Promise<{ date: Date; sets: LoggedSet[] } | null> {
  const [last] = await db
    .select({ id: sessionExercises.id, date: sessions.startedAt })
    .from(sessionExercises)
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .where(
      and(
        eq(sessions.userId, userId),
        eq(sessionExercises.exerciseId, exerciseId),
        isNotNull(sessions.completedAt),
        lt(sessions.startedAt, before),
        sql`exists (select 1 from workout_sets s where s.session_exercise_id = "workout_session_exercises"."id")`,
      ),
    )
    .orderBy(desc(sessions.startedAt))
    .limit(1);
  if (!last) return null;
  const rows = await db.select({ setNumber: sets.setNumber, weightKg: sets.weightKg, reps: sets.reps }).from(sets).where(eq(sets.sessionExerciseId, last.id)).orderBy(asc(sets.setNumber));
  return { date: last.date, sets: rows };
}

export async function getSession(userId: string, sessionId: string) {
  const db = await getDb();
  const session = await ownedSession(db, userId, sessionId);
  if (!session) return null;
  const rows = await db
    .select({
      id: sessionExercises.id,
      exerciseId: sessionExercises.exerciseId,
      position: sessionExercises.position,
      targetSets: sessionExercises.targetSets,
      repsMin: sessionExercises.repsMin,
      repsMax: sessionExercises.repsMax,
      restSeconds: sessionExercises.restSeconds,
      slug: exercises.slug,
      name: exercises.name,
      equipmentSlug: exercises.equipmentSlug,
    })
    .from(sessionExercises)
    .innerJoin(exercises, eq(exercises.id, sessionExercises.exerciseId))
    .where(eq(sessionExercises.sessionId, session.id))
    .orderBy(asc(sessionExercises.position));
  const logged = rows.length
    ? await db.select({ sessionExerciseId: sets.sessionExerciseId, setNumber: sets.setNumber, weightKg: sets.weightKg, reps: sets.reps }).from(sets).where(inArray(sets.sessionExerciseId, rows.map((r) => r.id))).orderBy(asc(sets.setNumber))
    : [];
  const items = [];
  for (const r of rows) {
    items.push({ ...r, sets: logged.filter((l) => l.sessionExerciseId === r.id).map(({ setNumber, weightKg, reps }) => ({ setNumber, weightKg, reps })), previous: await previousPerformance(db, userId, r.exerciseId, session.startedAt) });
  }
  return { ...session, exercises: items };
}
export type SessionDetail = NonNullable<Awaited<ReturnType<typeof getSession>>>;

const setSchema = z.object({
  weightKg: z.coerce.number({ error: "Weight must be a number." }).min(0, "Weight cannot be negative.").max(1000, "Weight must be at most 1000 kg."),
  reps: z.coerce.number({ error: "Repetitions must be a number." }).int("Repetitions must be a whole number.").min(1, "Enter at least 1 repetition.").max(500, "Repetitions must be at most 500."),
});

/**
 * Replaces the logged sets of one exercise with the rows given. Rows where both
 * fields are blank are skipped, so a member can leave unused rows empty.
 */
export async function saveSets(userId: string, sessionExerciseId: string, rows: { weightKg: string; reps: string }[]): Promise<Result<{ sessionId: string; saved: number }>> {
  const db = await getDb();
  const owned = await ownedSessionExercise(db, userId, sessionExerciseId);
  if (!owned) return { ok: false, error: "This workout no longer exists." };
  const filled = rows.filter((r) => r.weightKg.trim() !== "" || r.reps.trim() !== "");
  if (filled.length > LIMITS.setsPerExercise) return { ok: false, error: `You can log up to ${LIMITS.setsPerExercise} sets per exercise.` };
  const parsed: { weightKg: number; reps: number }[] = [];
  for (const [i, r] of filled.entries()) {
    const p = setSchema.safeParse({ weightKg: r.weightKg.trim() === "" ? 0 : r.weightKg.replace(",", "."), reps: r.reps });
    if (!p.success) return { ok: false, error: `Set ${i + 1}: ${p.error.issues[0].message}` };
    parsed.push(p.data);
  }
  await db.delete(sets).where(eq(sets.sessionExerciseId, sessionExerciseId));
  if (parsed.length) await db.insert(sets).values(parsed.map((p, i) => ({ sessionExerciseId, setNumber: i + 1, weightKg: Math.round(p.weightKg * 100) / 100, reps: p.reps })));
  return { ok: true, sessionId: owned.sessionId, saved: parsed.length };
}

export async function addSessionExercise(userId: string, sessionId: string, exerciseId: string): Promise<Result> {
  const db = await getDb();
  const session = await ownedSession(db, userId, sessionId);
  if (!session) return { ok: false, error: "This workout no longer exists." };
  if (!isUuid(exerciseId)) return { ok: false, error: "Choose an exercise from the list." };
  const [exercise] = await db.select({ id: exercises.id, mechanics: exercises.mechanics }).from(exercises).where(and(eq(exercises.id, exerciseId), eq(exercises.status, "published")));
  if (!exercise) return { ok: false, error: "Choose an exercise from the list." };
  const existing = await db.select({ position: sessionExercises.position, exerciseId: sessionExercises.exerciseId }).from(sessionExercises).where(eq(sessionExercises.sessionId, sessionId));
  if (existing.some((e) => e.exerciseId === exerciseId)) return { ok: false, error: "That exercise is already in this workout." };
  if (existing.length >= LIMITS.exercisesPerDay) return { ok: false, error: `A workout can have up to ${LIMITS.exercisesPerDay} exercises.` };
  const [profile] = await db.select({ goal: schema.profiles.goal, experience: schema.profiles.experience }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const dose = defaultDose(profile?.goal ?? null, profile?.experience ?? null, exercise.mechanics);
  await db.insert(sessionExercises).values({ sessionId, exerciseId, position: existing.reduce((m, e) => Math.max(m, e.position), -1) + 1, targetSets: dose.sets, repsMin: dose.repsMin, repsMax: dose.repsMax, restSeconds: dose.restSeconds });
  return { ok: true };
}

export async function removeSessionExercise(userId: string, sessionExerciseId: string): Promise<Result<{ sessionId: string }>> {
  const db = await getDb();
  const owned = await ownedSessionExercise(db, userId, sessionExerciseId);
  if (!owned) return { ok: false, error: "This workout no longer exists." };
  await db.delete(sessionExercises).where(eq(sessionExercises.id, sessionExerciseId));
  return { ok: true, sessionId: owned.sessionId };
}

export async function completeSession(userId: string, sessionId: string, notes: unknown): Promise<Result> {
  const text = String(notes ?? "").trim();
  if (text.length > 500) return { ok: false, error: "Please keep your notes under 500 characters." };
  const db = await getDb();
  const session = await ownedSession(db, userId, sessionId);
  if (!session) return { ok: false, error: "This workout no longer exists." };
  const [count] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .where(eq(sessionExercises.sessionId, sessionId));
  if (count.n === 0) return { ok: false, error: "Log at least one set before finishing, or delete the workout instead." };
  await db.update(sessions).set({ completedAt: session.completedAt ?? new Date(), notes: text }).where(eq(sessions.id, sessionId));
  return { ok: true };
}

export async function deleteSession(userId: string, sessionId: string): Promise<Result> {
  const db = await getDb();
  if (!(await ownedSession(db, userId, sessionId))) return { ok: false, error: "This workout no longer exists." };
  await db.delete(sessions).where(eq(sessions.id, sessionId));
  return { ok: true };
}

export async function listSessions(userId: string, limit = 30) {
  const db = await getDb();
  return db
    .select({
      id: sessions.id,
      name: sessions.name,
      startedAt: sessions.startedAt,
      completedAt: sessions.completedAt,
      setCount: sql<number>`(select count(*)::int from workout_sets s join workout_session_exercises se on s.session_exercise_id = se.id where se.session_id = "workout_sessions"."id")`,
      volumeKg: sql<number>`(select coalesce(sum(s.weight_kg * s.reps), 0)::float from workout_sets s join workout_session_exercises se on s.session_exercise_id = se.id where se.session_id = "workout_sessions"."id")`,
    })
    .from(sessions)
    .where(eq(sessions.userId, userId))
    .orderBy(desc(sessions.startedAt))
    .limit(limit);
}

export async function openSessions(userId: string) {
  const db = await getDb();
  return db.select({ id: sessions.id, name: sessions.name, startedAt: sessions.startedAt, planDayId: sessions.planDayId }).from(sessions).where(and(eq(sessions.userId, userId), isNull(sessions.completedAt))).orderBy(desc(sessions.startedAt));
}

/** Distinct plan days completed since Monday (across every plan), used to tick off the weekly schedule. */
export async function completedDayIdsThisWeek(userId: string, monday: string): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .select({ planDayId: sessions.planDayId })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNotNull(sessions.completedAt), isNotNull(sessions.planDayId), sql`${sessions.startedAt} >= ${monday}::date`));
  return [...new Set(rows.map((r) => r.planDayId!).filter(Boolean))];
}
