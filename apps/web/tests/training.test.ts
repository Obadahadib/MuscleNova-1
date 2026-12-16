import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { freshDatabase, makeUser } from "./helpers";
import { getDb, schema } from "@/server/db/client";
import { seedLibrary } from "@/server/library/seed";
import { buildPlan, chooseSplit, exercisesPerSession, type GeneratorInput, type LibraryExercise } from "@/server/training/generator";
import { activatePlan, addDay, addExercise, createEmptyPlan, deleteDay, deletePlan, duplicatePlan, generatePlan, getActivePlan, getPlan, listPlans, moveExercise, removeExercise, renamePlan, replaceExercise, updateDay, updateExercise } from "@/server/training/plans";
import { getTrainingProfile, saveOnboarding } from "@/server/training/profile";
import { deleteMeasurement, deleteTrainingData, exerciseHistory, listMeasurements, personalRecords, saveMeasurement, trainedExercises, trainingSummary, weekStreak } from "@/server/training/progress";
import { addSessionExercise, completeSession, deleteSession, getSession, listSessions, openSessions, removeSessionExercise, saveSets, startSession } from "@/server/training/sessions";
import { deleteExercise } from "@/server/library/admin";
import { getProfile } from "@/server/auth/service";

const answers = {
  dateOfBirth: "1995-04-02",
  heightCm: "180",
  weightKg: "80",
  experience: "intermediate",
  goal: "hypertrophy",
  trainingDaysPerWeek: "4",
  sessionMinutes: "60",
  location: "gym",
  equipment: [],
  preferredExercises: [],
  avoidedExercises: [],
  limitations: "",
  preferredSplit: "auto",
  priorities: [],
};

async function library(): Promise<LibraryExercise[]> {
  const db = await getDb();
  return db
    .select({ id: schema.exercises.id, slug: schema.exercises.slug, name: schema.exercises.name, categorySlug: schema.exercises.categorySlug, equipmentSlug: schema.exercises.equipmentSlug, difficulty: schema.exercises.difficulty, mechanics: schema.exercises.mechanics, movementPattern: schema.exercises.movementPattern })
    .from(schema.exercises);
}

const base: GeneratorInput = { experience: "intermediate", goal: "hypertrophy", days: 4, sessionMinutes: 60, equipment: [], avoided: [], preferred: [], priorities: [], split: "auto", hasLimitations: false };

beforeEach(async () => {
  freshDatabase();
  await seedLibrary(await getDb());
});

describe("onboarding", () => {
  it("saves answers to the profile and training profile", async () => {
    const ada = await makeUser("ada@example.com");
    expect(await getTrainingProfile(ada.id)).toBeNull();
    const res = await saveOnboarding(ada.id, { ...answers, equipment: ["dumbbells", "not-real"], priorities: ["legs", "wings"], avoidedExercises: ["pull-up"], preferredExercises: ["pull-up", "goblet-squat"], limitations: "  Tight hips  " });
    expect(res.ok).toBe(true);
    const t = await getTrainingProfile(ada.id);
    expect(t?.equipment).toEqual(["dumbbells"]);
    expect(t?.priorities).toEqual(["legs"]);
    expect(t?.avoidedExercises).toEqual(["pull-up"]);
    expect(t?.preferredExercises).toEqual(["goblet-squat"]);
    expect(t?.limitations).toBe("Tight hips");
    expect(t?.onboardedAt).toBeInstanceOf(Date);
    const p = await getProfile(ada.id);
    expect(p?.goal).toBe("hypertrophy");
    expect(p?.trainingDaysPerWeek).toBe(4);
  });

  it("rejects missing and invalid answers", async () => {
    const ada = await makeUser("ada@example.com");
    const res = await saveOnboarding(ada.id, { ...answers, experience: "", trainingDaysPerWeek: "9", sessionMinutes: "50" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(Object.keys(res.fields ?? {}).sort()).toEqual(["experience", "sessionMinutes", "trainingDaysPerWeek"]);
    expect(await getTrainingProfile(ada.id)).toBeNull();
  });
});

describe("generator rules", () => {
  it("chooses a split from the number of days", () => {
    expect(chooseSplit({ days: 2, experience: "beginner", split: "auto" }).split).toBe("full_body");
    expect(chooseSplit({ days: 3, experience: "advanced", split: "auto" }).split).toBe("full_body");
    expect(chooseSplit({ days: 4, experience: "beginner", split: "auto" }).split).toBe("upper_lower");
    expect(chooseSplit({ days: 5, experience: "intermediate", split: "auto" }).split).toBe("upper_lower");
    expect(chooseSplit({ days: 5, experience: "advanced", split: "auto" }).split).toBe("body_part");
    expect(chooseSplit({ days: 6, experience: "intermediate", split: "auto" }).split).toBe("push_pull_legs");
    expect(chooseSplit({ days: 3, experience: "beginner", split: "push_pull_legs" }).split).toBe("push_pull_legs");
    const tooFew = chooseSplit({ days: 2, experience: "beginner", split: "body_part" });
    expect(tooFew.split).toBe("full_body");
    expect(tooFew.warning).toBeTruthy();
  });

  it("fits more exercises into longer sessions", () => {
    expect(exercisesPerSession(30, "hypertrophy")).toBe(4);
    expect(exercisesPerSession(90, "hypertrophy")).toBe(8);
    expect(exercisesPerSession(60, "consistency")).toBe(5);
  });

  it("builds a four-day upper/lower plan that covers all five categories", async () => {
    const plan = buildPlan(base, await library());
    expect(plan.split).toBe("upper_lower");
    expect(plan.days.map((d) => d.name)).toEqual(["Upper A", "Lower A", "Upper B", "Lower B"]);
    expect(plan.days.map((d) => d.weekday)).toEqual([0, 1, 3, 4]);
    for (const day of plan.days) {
      expect(day.exercises.length).toBeGreaterThanOrEqual(4);
      expect(day.exercises.length).toBeLessThanOrEqual(6);
      expect(new Set(day.exercises.map((e) => e.exerciseId)).size).toBe(day.exercises.length);
    }
    expect(Object.keys(plan.explanation.weeklySets).sort()).toEqual(["arms", "back", "chest", "legs", "shoulders"]);
    expect(plan.explanation.reasons.length).toBeGreaterThanOrEqual(4);
    expect(plan.explanation.progression.join(" ")).toContain("not a guarantee");
  });

  it("is deterministic", async () => {
    const lib = await library();
    expect(buildPlan(base, lib)).toEqual(buildPlan(base, [...lib].reverse()));
  });

  it("gives beginners only beginner exercises", async () => {
    const lib = await library();
    const plan = buildPlan({ ...base, experience: "beginner", days: 3 }, lib);
    const level = new Map(lib.map((e) => [e.id, e.difficulty]));
    for (const day of plan.days) for (const e of day.exercises) expect(level.get(e.exerciseId)).toBe("beginner");
  });

  it("gives a member with no equipment a usable plan on every day", async () => {
    const lib = await library();
    for (const experience of ["beginner", "intermediate"] as const) {
      for (const days of [3, 4]) {
        const plan = buildPlan({ ...base, experience, days, equipment: ["bodyweight"] }, lib);
        for (const day of plan.days) expect(day.exercises.length, `${experience} ${days} ${day.name}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("gives beginners a hip exercise in a full gym", async () => {
    const lib = await library();
    const plan = buildPlan({ ...base, experience: "beginner", days: 3 }, lib);
    expect(plan.explanation.warnings.join(" ")).not.toContain("hip hinge");
  });

  it("says so when a session cannot fit the time asked for", async () => {
    const lib = await library();
    const plan = buildPlan({ ...base, experience: "advanced", goal: "strength", sessionMinutes: 30 }, lib);
    expect(plan.explanation.warnings.join(" ")).toContain("more than the 30 minutes");
    expect(buildPlan(base, lib).explanation.warnings.join(" ")).not.toContain("more than the");
  });

  it("respects equipment, avoided and preferred exercises", async () => {
    const lib = await library();
    const equipmentOf = new Map(lib.map((e) => [e.id, e.equipmentSlug]));
    const home = buildPlan({ ...base, days: 3, equipment: ["dumbbells"] }, lib);
    for (const day of home.days) for (const e of day.exercises) expect(["dumbbells", "bodyweight"]).toContain(equipmentOf.get(e.exerciseId));
    expect(home.explanation.warnings.join(" ")).toContain("no suitable exercise");

    const slugs = (p: ReturnType<typeof buildPlan>) => p.days.flatMap((d) => d.exercises.map((e) => e.slug));
    const normal = slugs(buildPlan(base, lib));
    expect(normal).toContain("barbell-bench-press");
    const avoiding = slugs(buildPlan({ ...base, avoided: ["barbell-bench-press"] }, lib));
    expect(avoiding).not.toContain("barbell-bench-press");
    expect(normal).not.toContain("machine-chest-press");
    expect(slugs(buildPlan({ ...base, preferred: ["machine-chest-press"] }, lib))).toContain("machine-chest-press");
  });

  it("uses strength repetitions for a strength goal and adds sets for priorities", async () => {
    const lib = await library();
    const strength = buildPlan({ ...base, goal: "strength" }, lib);
    const first = strength.days[0].exercises[0];
    expect([first.repsMin, first.repsMax, first.restSeconds]).toEqual([4, 6, 180]);
    const plain = buildPlan(base, lib).explanation.weeklySets;
    const prioritised = buildPlan({ ...base, priorities: ["shoulders"] }, lib).explanation;
    expect(prioritised.weeklySets.shoulders).toBeGreaterThan(plain.shoulders);
    expect(prioritised.reasons.join(" ")).toContain("prioritised shoulders");
  });

  it("warns about limitations without changing the plan", async () => {
    const lib = await library();
    const plan = buildPlan({ ...base, hasLimitations: true }, lib);
    expect(plan.explanation.warnings.join(" ")).toContain("qualified healthcare professional");
    expect(plan.days).toEqual(buildPlan(base, lib).days);
  });

  it("creates empty days for a custom split", async () => {
    const plan = buildPlan({ ...base, split: "custom", days: 3 }, await library());
    expect(plan.days.map((d) => d.exercises.length)).toEqual([0, 0, 0]);
  });
});

describe("plans", () => {
  it("requires the questionnaire before generating", async () => {
    const ada = await makeUser("ada@example.com");
    const res = await generatePlan(ada.id);
    expect(res.ok).toBe(false);
  });

  it("generates, saves and activates a plan", async () => {
    const ada = await makeUser("ada@example.com");
    await saveOnboarding(ada.id, answers);
    const first = await generatePlan(ada.id);
    expect(first.ok).toBe(true);
    const second = await generatePlan(ada.id, { days: 3, split: "full_body" });
    if (!first.ok || !second.ok) throw new Error("generate failed");
    const list = await listPlans(ada.id);
    expect(list.length).toBe(2);
    expect(list[0].id).toBe(second.planId);
    expect(list[0].isActive).toBe(true);
    expect(list[1].isActive).toBe(false);
    expect(list[0].dayCount).toBe(3);
    expect(list[0].exerciseCount).toBeGreaterThan(9);
    expect((await getActivePlan(ada.id))?.split).toBe("full_body");
    await activatePlan(ada.id, first.planId);
    expect((await getActivePlan(ada.id))?.id).toBe(first.planId);
  });

  it("lets the owner edit a plan", async () => {
    const ada = await makeUser("ada@example.com");
    await saveOnboarding(ada.id, answers);
    const gen = await generatePlan(ada.id);
    if (!gen.ok) throw new Error("generate failed");
    let plan = (await getPlan(ada.id, gen.planId))!;
    const day = plan.days[0];
    const [a, b] = day.exercises;

    expect((await renamePlan(ada.id, plan.id, "  My plan ")).ok).toBe(true);
    expect((await updateExercise(ada.id, a.id, { sets: "5", repsMin: "3", repsMax: "5", restSeconds: "200" })).ok).toBe(true);
    expect((await updateExercise(ada.id, a.id, { sets: "5", repsMin: "8", repsMax: "5", restSeconds: "200" })).ok).toBe(false);
    expect((await updateExercise(ada.id, a.id, { sets: "50", repsMin: "8", repsMax: "9", restSeconds: "60" })).ok).toBe(false);
    expect((await moveExercise(ada.id, b.id, "up")).ok).toBe(true);

    const lib = await library();
    const unused = lib.find((e) => !day.exercises.some((x) => x.exerciseId === e.id))!;
    expect((await replaceExercise(ada.id, b.id, unused.id)).ok).toBe(true);
    expect((await replaceExercise(ada.id, a.id, unused.id)).ok).toBe(false);
    expect((await removeExercise(ada.id, day.exercises[2].id)).ok).toBe(true);
    expect((await addExercise(ada.id, day.id, unused.id)).ok).toBe(false);
    const another = lib.find((e) => e.id !== unused.id && !day.exercises.some((x) => x.exerciseId === e.id))!;
    expect((await addExercise(ada.id, day.id, another.id)).ok).toBe(true);
    expect((await updateDay(ada.id, day.id, { name: "Heavy upper", weekday: "5" })).ok).toBe(true);
    expect((await updateDay(ada.id, day.id, { name: "x", weekday: "9" })).ok).toBe(false);
    expect((await addDay(ada.id, plan.id)).ok).toBe(true);

    plan = (await getPlan(ada.id, gen.planId))!;
    expect(plan.name).toBe("My plan");
    expect(plan.days.length).toBe(5);
    const edited = plan.days[0];
    expect([edited.name, edited.weekday]).toEqual(["Heavy upper", 5]);
    expect(edited.exercises[0].exerciseId).toBe(unused.id);
    expect(edited.exercises[1].id).toBe(a.id);
    expect([edited.exercises[1].sets, edited.exercises[1].repsMin, edited.exercises[1].restSeconds]).toEqual([5, 3, 200]);
    expect(edited.exercises.length).toBe(day.exercises.length);
    expect(edited.exercises.at(-1)!.exerciseId).toBe(another.id);

    expect((await deleteDay(ada.id, plan.days[4].id)).ok).toBe(true);
    const copy = await duplicatePlan(ada.id, plan.id);
    if (!copy.ok) throw new Error("copy failed");
    const copied = (await getPlan(ada.id, copy.planId))!;
    expect(copied.name).toBe("My plan (copy)");
    expect(copied.isActive).toBe(false);
    expect(copied.days.map((d) => d.exercises.map((e) => e.exerciseId))).toEqual((await getPlan(ada.id, plan.id))!.days.map((d) => d.exercises.map((e) => e.exerciseId)));
    expect((await deletePlan(ada.id, plan.id)).ok).toBe(true);
    expect((await listPlans(ada.id)).map((p) => p.id)).toEqual([copy.planId]);
  });

  it("keeps plans private to their owner", async () => {
    const ada = await makeUser("ada@example.com");
    const bob = await makeUser("bob@example.com");
    await saveOnboarding(ada.id, answers);
    const gen = await generatePlan(ada.id);
    if (!gen.ok) throw new Error("generate failed");
    const plan = (await getPlan(ada.id, gen.planId))!;
    const item = plan.days[0].exercises[0];
    expect(await getPlan(bob.id, plan.id)).toBeNull();
    expect((await renamePlan(bob.id, plan.id, "Stolen")).ok).toBe(false);
    expect((await deletePlan(bob.id, plan.id)).ok).toBe(false);
    expect((await duplicatePlan(bob.id, plan.id)).ok).toBe(false);
    expect((await activatePlan(bob.id, plan.id)).ok).toBe(false);
    expect((await addDay(bob.id, plan.id)).ok).toBe(false);
    expect((await updateDay(bob.id, plan.days[0].id, { name: "X", weekday: "" })).ok).toBe(false);
    expect((await deleteDay(bob.id, plan.days[0].id)).ok).toBe(false);
    expect((await addExercise(bob.id, plan.days[0].id, item.exerciseId)).ok).toBe(false);
    expect((await updateExercise(bob.id, item.id, { sets: 1, repsMin: 1, repsMax: 1, restSeconds: 0 })).ok).toBe(false);
    expect((await removeExercise(bob.id, item.id)).ok).toBe(false);
    expect((await moveExercise(bob.id, item.id, "down")).ok).toBe(false);
    expect((await startSession(bob.id, plan.days[0].id)).ok).toBe(false);
    expect((await getPlan(ada.id, plan.id))!.days[0].exercises.length).toBe(plan.days[0].exercises.length);
  });

  it("creates an empty plan to build by hand", async () => {
    const ada = await makeUser("ada@example.com");
    const res = await createEmptyPlan(ada.id, "Home plan");
    if (!res.ok) throw new Error("create failed");
    const plan = (await getPlan(ada.id, res.planId))!;
    expect([plan.source, plan.days.length, plan.days[0].exercises.length]).toEqual(["custom", 1, 0]);
    expect((await startSession(ada.id, plan.days[0].id)).ok).toBe(false);
    expect((await createEmptyPlan(ada.id, "")).ok).toBe(false);
  });
});

describe("workout sessions", () => {
  async function setup() {
    const ada = await makeUser("ada@example.com");
    await saveOnboarding(ada.id, answers);
    const gen = await generatePlan(ada.id);
    if (!gen.ok) throw new Error("generate failed");
    const plan = (await getPlan(ada.id, gen.planId))!;
    return { ada, plan };
  }

  it("logs sets, completes the workout and shows the previous performance next time", async () => {
    const { ada, plan } = await setup();
    const start = await startSession(ada.id, plan.days[0].id);
    if (!start.ok) throw new Error("start failed");
    expect((await startSession(ada.id, plan.days[0].id)).ok && (await openSessions(ada.id)).length).toBe(1);
    let session = (await getSession(ada.id, start.sessionId))!;
    expect(session.exercises.length).toBe(plan.days[0].exercises.length);
    expect(session.exercises[0].previous).toBeNull();
    expect((await completeSession(ada.id, session.id, "")).ok).toBe(false);

    const first = session.exercises[0];
    expect((await saveSets(ada.id, first.id, [{ weightKg: "60", reps: "10" }, { weightKg: "62,5", reps: "8" }, { weightKg: "", reps: "" }])).ok).toBe(true);
    expect((await saveSets(ada.id, first.id, [{ weightKg: "60", reps: "0" }])).ok).toBe(false);
    expect((await saveSets(ada.id, first.id, [{ weightKg: "-5", reps: "5" }])).ok).toBe(false);
    expect((await saveSets(ada.id, session.exercises[1].id, [{ weightKg: "", reps: "12" }])).ok).toBe(true);
    session = (await getSession(ada.id, session.id))!;
    expect(session.exercises[0].sets).toEqual([{ setNumber: 1, weightKg: 60, reps: 10 }, { setNumber: 2, weightKg: 62.5, reps: 8 }]);
    expect(session.exercises[1].sets).toEqual([{ setNumber: 1, weightKg: 0, reps: 12 }]);
    expect((await completeSession(ada.id, session.id, "Felt strong")).ok).toBe(true);
    expect(await openSessions(ada.id)).toEqual([]);

    const history = await listSessions(ada.id);
    expect([history[0].setCount, history[0].volumeKg]).toEqual([3, 60 * 10 + 62.5 * 8]);

    const db = await getDb();
    await db.update(schema.workoutSessions).set({ startedAt: new Date(Date.now() - 3 * 24 * 3600 * 1000) }).where(eq(schema.workoutSessions.id, session.id));
    const again = await startSession(ada.id, plan.days[0].id);
    if (!again.ok) throw new Error("restart failed");
    expect(again.sessionId).not.toBe(session.id);
    const next = (await getSession(ada.id, again.sessionId))!;
    expect(next.exercises[0].previous?.sets).toEqual([{ setNumber: 1, weightKg: 60, reps: 10 }, { setNumber: 2, weightKg: 62.5, reps: 8 }]);
    expect(next.exercises[2].previous).toBeNull();
  });

  it("supports a free workout with exercises added by hand", async () => {
    const ada = await makeUser("ada@example.com");
    const lib = await library();
    const start = await startSession(ada.id, null);
    if (!start.ok) throw new Error("start failed");
    expect((await addSessionExercise(ada.id, start.sessionId, lib[0].id)).ok).toBe(true);
    expect((await addSessionExercise(ada.id, start.sessionId, lib[0].id)).ok).toBe(false);
    expect((await addSessionExercise(ada.id, start.sessionId, lib[1].id)).ok).toBe(true);
    let session = (await getSession(ada.id, start.sessionId))!;
    expect((await removeSessionExercise(ada.id, session.exercises[1].id)).ok).toBe(true);
    session = (await getSession(ada.id, start.sessionId))!;
    expect(session.exercises.map((e) => e.exerciseId)).toEqual([lib[0].id]);
    expect((await deleteSession(ada.id, session.id)).ok).toBe(true);
    expect(await listSessions(ada.id)).toEqual([]);
  });

  it("keeps workouts private and keeps history when the plan changes", async () => {
    const { ada, plan } = await setup();
    const bob = await makeUser("bob@example.com", "admin");
    const start = await startSession(ada.id, plan.days[0].id);
    if (!start.ok) throw new Error("start failed");
    const session = (await getSession(ada.id, start.sessionId))!;
    expect(await getSession(bob.id, session.id)).toBeNull();
    expect((await saveSets(bob.id, session.exercises[0].id, [{ weightKg: "1", reps: "1" }])).ok).toBe(false);
    expect((await addSessionExercise(bob.id, session.id, session.exercises[0].exerciseId)).ok).toBe(false);
    expect((await removeSessionExercise(bob.id, session.exercises[0].id)).ok).toBe(false);
    expect((await completeSession(bob.id, session.id, "")).ok).toBe(false);
    expect((await deleteSession(bob.id, session.id)).ok).toBe(false);

    await saveSets(ada.id, session.exercises[0].id, [{ weightKg: "50", reps: "5" }]);
    await completeSession(ada.id, session.id, "");
    expect((await deleteExercise(bob, session.exercises[0].exerciseId)).ok).toBe(false);
    await deletePlan(ada.id, plan.id);
    const kept = (await getSession(ada.id, session.id))!;
    expect([kept.planId, kept.exercises.length, kept.exercises[0].sets.length]).toEqual([null, session.exercises.length, 1]);
  });
});

describe("progress", () => {
  it("counts a streak of consecutive weeks", () => {
    const today = new Date("2026-12-16T12:00:00Z"); // a Wednesday; its week starts on 2026-12-14
    expect(weekStreak(new Set(), today)).toBe(0);
    expect(weekStreak(new Set(["2026-12-14", "2026-12-07", "2026-11-30"]), today)).toBe(3);
    expect(weekStreak(new Set(["2026-12-07", "2026-11-30"]), today)).toBe(2);
    expect(weekStreak(new Set(["2026-12-14", "2026-11-30"]), today)).toBe(1);
    expect(weekStreak(new Set(["2026-11-30"]), today)).toBe(0);
  });

  it("summarises workouts, records and exercise history", async () => {
    const ada = await makeUser("ada@example.com");
    const lib = await library();
    const db = await getDb();
    const today = new Date("2026-12-16T12:00:00Z");
    const log = async (daysAgo: number, weight: string, reps: string) => {
      const start = await startSession(ada.id, null);
      if (!start.ok) throw new Error("start failed");
      await addSessionExercise(ada.id, start.sessionId, lib[0].id);
      const s = (await getSession(ada.id, start.sessionId))!;
      await saveSets(ada.id, s.exercises[0].id, [{ weightKg: weight, reps }, { weightKg: weight, reps }]);
      await completeSession(ada.id, s.id, "");
      await db.update(schema.workoutSessions).set({ startedAt: new Date(today.getTime() - daysAgo * 24 * 3600 * 1000) }).where(eq(schema.workoutSessions.id, s.id));
    };
    await log(15, "40", "10");
    await log(8, "45", "8");
    await log(1, "42.5", "10");
    const open = await startSession(ada.id, null);
    expect(open.ok).toBe(true);

    const summary = await trainingSummary(ada.id, today);
    expect(summary.totalSessions).toBe(3);
    expect(summary.streakWeeks).toBe(3);
    expect([summary.thisWeek.sessions, summary.thisWeek.sets, summary.thisWeek.volumeKg]).toEqual([1, 2, 850]);
    expect(summary.lastWeek.volumeKg).toBe(720);
    expect(summary.weeks.length).toBe(12);
    expect(summary.months.at(-1)).toMatchObject({ start: "2026-12-01", sessions: 3 });

    const records = await personalRecords(ada.id);
    expect(records.length).toBe(1);
    expect([records[0].weightKg, records[0].reps]).toEqual([45, 8]);
    const history = await exerciseHistory(ada.id, lib[0].id);
    expect(history.map((h) => [h.topWeightKg, h.topReps, h.volumeKg])).toEqual([[40, 10, 800], [45, 8, 720], [42.5, 10, 850]]);
    expect((await trainedExercises(ada.id)).map((e) => e.id)).toEqual([lib[0].id]);
    const bob = await makeUser("bob@example.com");
    expect(await exerciseHistory(bob.id, lib[0].id)).toEqual([]);
    expect((await trainingSummary(bob.id, today)).totalSessions).toBe(0);
  });

  it("records body measurements, one entry per day, and keeps the profile weight current", async () => {
    const ada = await makeUser("ada@example.com");
    const bob = await makeUser("bob@example.com");
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-01", weightKg: "81.4", waistCm: "85" })).ok).toBe(true);
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-10", weightKg: "80,6" })).ok).toBe(true);
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-10", weightKg: "80.2", armCm: "38" })).ok).toBe(true);
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-05", waistCm: "84" })).ok).toBe(true);
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-10", waistCm: "83" })).ok).toBe(true);
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-11" })).ok).toBe(false);
    expect((await saveMeasurement(ada.id, { measuredOn: "2999-01-01", weightKg: "80" })).ok).toBe(false);
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-11", weightKg: "5" })).ok).toBe(false);
    const list = await listMeasurements(ada.id);
    expect(list.map((m) => [m.measuredOn, m.weightKg])).toEqual([["2026-12-10", expect.closeTo(80.2, 3)], ["2026-12-05", null], ["2026-12-01", expect.closeTo(81.4, 3)]]);
    expect(Number((await getProfile(ada.id))?.weightKg)).toBeCloseTo(80.2, 1);
    expect((await deleteMeasurement(bob.id, list[0].id)).ok).toBe(false);
    expect((await deleteMeasurement(ada.id, list[0].id)).ok).toBe(true);
    expect((await listMeasurements(ada.id)).length).toBe(2);
    expect(await listMeasurements(bob.id)).toEqual([]);
  });

  it("deletes all training data of one member only", async () => {
    const ada = await makeUser("ada@example.com");
    const bob = await makeUser("bob@example.com");
    for (const u of [ada, bob]) {
      await saveOnboarding(u.id, answers);
      await generatePlan(u.id);
      await startSession(u.id, null);
      await saveMeasurement(u.id, { measuredOn: "2026-12-01", weightKg: "80" });
    }
    await deleteTrainingData(ada.id);
    expect([(await listPlans(ada.id)).length, (await listSessions(ada.id)).length, (await listMeasurements(ada.id)).length]).toEqual([0, 0, 0]);
    expect([(await listPlans(bob.id)).length, (await listSessions(bob.id)).length, (await listMeasurements(bob.id)).length]).toEqual([1, 1, 1]);
    expect(await getTrainingProfile(ada.id)).not.toBeNull();
  });
});
