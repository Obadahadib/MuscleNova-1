import { beforeEach, describe, expect, it } from "vitest";
import { freshDatabase, makeUser } from "./helpers";
import { getDb } from "@/server/db/client";
import { seedLibrary } from "@/server/library/seed";
import { searchFoods } from "@/server/nutrition/foods";
import { exportNutritionData, logFood } from "@/server/nutrition/log";
import { generateMealPlan } from "@/server/nutrition/meal-plans";
import { saveNutritionProfile } from "@/server/nutrition/profile";
import { seedNutrition } from "@/server/nutrition/seed";
import { generatePlan, getPlan } from "@/server/training/plans";
import { saveOnboarding } from "@/server/training/profile";
import { exportTrainingData, saveMeasurement } from "@/server/training/progress";
import { completeSession, getSession, saveSets, startSession } from "@/server/training/sessions";

const answers = { dateOfBirth: "1995-04-02", heightCm: "180", weightKg: "80", experience: "intermediate", goal: "hypertrophy", trainingDaysPerWeek: "3", sessionMinutes: "45", location: "gym", equipment: [], preferredExercises: [], avoidedExercises: [], limitations: "Tight hips", preferredSplit: "auto", priorities: [] };

beforeEach(async () => {
  freshDatabase();
  const db = await getDb();
  await seedLibrary(db);
  await seedNutrition(db);
});

describe("data export", () => {
  it("includes a member's own training and nutrition records and nobody else's", async () => {
    const ada = await makeUser("ada@example.com");
    const bob = await makeUser("bob@example.com");
    for (const u of [ada, bob]) {
      expect((await saveOnboarding(u.id, answers)).ok).toBe(true);
      expect((await saveNutritionProfile(u.id, { sex: "female", activityLevel: "moderate", goal: "maintain", diet: "none", allergens: [] })).ok).toBe(true);
    }
    const made = await generatePlan(ada.id);
    if (!made.ok) throw new Error(made.error);
    const plan = (await getPlan(ada.id, made.planId))!;
    const started = await startSession(ada.id, plan.days[0].id);
    if (!started.ok) throw new Error(started.error);
    const session = (await getSession(ada.id, started.sessionId))!;
    expect((await saveSets(ada.id, session.exercises[0].id, [{ weightKg: "60", reps: "8" }, { weightKg: "60", reps: "7" }])).ok).toBe(true);
    expect((await completeSession(ada.id, session.id, "Felt good")).ok).toBe(true);
    expect((await saveMeasurement(ada.id, { measuredOn: "2026-12-10", weightKg: "80.5" })).ok).toBe(true);
    const [oats] = await searchFoods(ada.id, "oats");
    expect((await logFood(ada.id, { date: "2026-12-16", meal: "breakfast", foodId: oats.id, grams: "60" })).ok).toBe(true);
    expect((await generateMealPlan(ada.id, { days: "1" })).ok).toBe(true);

    const t = await exportTrainingData(ada.id);
    expect(t.questionnaire?.limitations).toBe("Tight hips");
    expect(t.plans).toHaveLength(1);
    expect(t.plans[0].exercises.length).toBe(plan.days.reduce((n, d) => n + d.exercises.length, 0));
    expect(t.workouts).toHaveLength(1);
    expect(t.workouts[0].sets.map((s) => [s.weightKg, s.reps])).toEqual([[60, 8], [60, 7]]);
    expect(t.workouts[0].sets[0].exercise).toBe(session.exercises[0].name);
    expect(t.measurements.map((m) => m.weightKg)).toEqual([80.5]);
    const n = await exportNutritionData(ada.id);
    expect(n.profile?.activityLevel).toBe("moderate");
    expect(n.diary).toHaveLength(1);
    expect(n.mealPlans).toHaveLength(1);
    expect(n.mealPlans[0].items.length).toBeGreaterThan(0);

    const other = await exportTrainingData(bob.id);
    expect([other.plans.length, other.workouts.length, other.measurements.length]).toEqual([0, 0, 0]);
    const otherFood = await exportNutritionData(bob.id);
    expect([otherFood.diary.length, otherFood.mealPlans.length, otherFood.customFoods.length]).toEqual([0, 0, 0]);
  });
});
