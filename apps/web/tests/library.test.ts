import { beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { getDb, resetDbForTests, schema } from "@/server/db/client";
import { ForbiddenError } from "@/server/admin/service";
import { addEquipment, deleteEquipment, deleteExercise, type ExerciseInput, saveExercise, setExerciseStatus, slugify, updateMuscle } from "@/server/library/admin";
import { seedExercises, seedLibrary } from "@/server/library/seed";
import { seedMuscles } from "@/server/library/seed/muscles";
import {
  cleanFilters,
  compareExercises,
  getAnatomy,
  getExercise,
  getMuscle,
  listExercises,
  recentlyViewed,
  recommendedExercises,
  recordView,
  relatedExercises,
  searchLibrary,
  toggleFavorite,
} from "@/server/library/service";
import { CATEGORY_SLUGS, DIFFICULTIES, EXERCISE_TYPES, MECHANICS, MOVEMENT_PATTERNS, TRAINING_GOALS } from "@/server/library/taxonomy";
import { updateProfile, type SafeUser } from "@/server/auth/service";
import { makeUser } from "./helpers";

let admin: SafeUser;
let ada: SafeUser;
let bob: SafeUser;

// One seeded database for the whole file; tests that write clean up after themselves.
beforeAll(async () => {
  resetDbForTests();
  await seedLibrary(await getDb());
  admin = await makeUser("admin@example.com", "admin");
  ada = await makeUser("ada@example.com");
  bob = await makeUser("bob@example.com");
});

describe("seed content integrity", () => {
  it("is safe to run twice", async () => {
    expect(await seedLibrary(await getDb())).toEqual({ muscles: 0, exercises: 0 });
  });

  it("has exactly the five primary categories, and the database refuses a sixth", async () => {
    const anatomy = await getAnatomy();
    expect(anatomy.map((c) => c.slug)).toEqual([...CATEGORY_SLUGS]);
    const db = await getDb();
    await expect(db.insert(schema.muscleCategories).values({ slug: "core", name: "Core", description: "Not allowed" })).rejects.toThrow();
  });

  it("gives every muscle a valid category, and subdivisions the category of their group", () => {
    const bySlug = new Map(seedMuscles.map((m) => [m.slug, m]));
    expect(bySlug.size).toBe(seedMuscles.length);
    for (const m of seedMuscles) {
      expect(CATEGORY_SLUGS).toContain(m.category);
      expect(m.location.length).toBeGreaterThan(10);
      expect(m.movements.length).toBeGreaterThan(0);
      if (m.parent) expect(bySlug.get(m.parent)?.category, m.slug).toBe(m.category);
    }
  });

  it("gives every exercise valid vocabulary and a primary muscle from its own category", () => {
    const muscles = new Map(seedMuscles.map((m) => [m.slug, m]));
    const slugs = new Set(seedExercises.map((e) => e.slug));
    expect(slugs.size).toBe(seedExercises.length);
    for (const e of seedExercises) {
      expect(muscles.get(e.primaryMuscle)?.category, e.slug).toBe(e.category);
      expect(e.secondaryMuscles, e.slug).not.toContain(e.primaryMuscle);
      for (const s of e.secondaryMuscles) expect(muscles.has(s), `${e.slug} -> ${s}`).toBe(true);
      expect(DIFFICULTIES).toContain(e.difficulty);
      expect(MECHANICS).toContain(e.mechanics);
      expect(EXERCISE_TYPES).toContain(e.type);
      expect(MOVEMENT_PATTERNS).toContain(e.pattern);
      for (const g of e.goals) expect(TRAINING_GOALS).toContain(g);
      expect(e.execution.length, e.slug).toBeGreaterThanOrEqual(3);
      expect(e.safety.length, e.slug).toBeGreaterThan(0);
      for (const r of [...(e.easier ?? []), ...(e.harder ?? []), ...(e.alternatives ?? [])]) expect(slugs.has(r), `${e.slug} -> ${r}`).toBe(true);
    }
  });

  it("stores exactly one primary muscle per exercise and covers all five categories", async () => {
    const db = await getDb();
    const rows = await db
      .select({ id: schema.exerciseMuscles.exerciseId, n: sql<number>`count(*)::int` })
      .from(schema.exerciseMuscles)
      .where(eq(schema.exerciseMuscles.role, "primary"))
      .groupBy(schema.exerciseMuscles.exerciseId);
    expect(rows).toHaveLength(seedExercises.length);
    expect(rows.every((r) => r.n === 1)).toBe(true);
    for (const c of await getAnatomy()) expect(c.exerciseCount, c.slug).toBeGreaterThan(0);
  });
});

describe("browsing and filtering", () => {
  it("lists everything without filters and narrows with each filter", async () => {
    const all = await listExercises({}, null);
    expect(all).toHaveLength(seedExercises.length);
    const chest = await listExercises({ category: "chest" }, null);
    expect(chest.length).toBeGreaterThan(0);
    expect(chest.every((e) => e.categorySlug === "chest")).toBe(true);
    const both = await listExercises({ category: "chest", kind: "bodyweight" }, null);
    expect(both.length).toBeGreaterThan(0);
    expect(both.length).toBeLessThan(chest.length);
    expect(both.every((e) => e.equipmentKind === "bodyweight")).toBe(true);
    expect((await listExercises({ mechanics: "isolation", difficulty: "beginner" }, null)).every((e) => e.mechanics === "isolation" && e.difficulty === "beginner")).toBe(true);
    expect((await listExercises({ equipment: "barbell" }, null)).every((e) => e.equipmentName === "Barbell")).toBe(true);
    expect((await listExercises({ goal: "strength" }, null)).length).toBeGreaterThan(0);
  });

  it("filtering by a muscle group includes exercises for its subdivisions", async () => {
    const group = await listExercises({ muscle: "gluteal-muscles" }, null);
    expect(group.map((e) => e.slug)).toContain("barbell-hip-thrust");
    expect(await listExercises({ muscle: "no-such-muscle" }, null)).toEqual([]);
  });

  it("searches by name, treats wildcards literally, and ignores unknown filter values", async () => {
    expect((await listExercises({ q: "bench" }, null)).map((e) => e.slug)).toContain("barbell-bench-press");
    expect(await listExercises({ q: "%" }, null)).toEqual([]);
    expect(cleanFilters({ category: "abs", difficulty: "expert", q: " curl ", favorites: "1" })).toMatchObject({ category: undefined, difficulty: undefined, q: "curl", favorites: true });
  });

  it("returns full detail with muscles and resolved variations", async () => {
    const pushUp = await getExercise("push-up");
    expect(pushUp?.primaryMuscle?.slug.startsWith("pectoralis")).toBe(true);
    expect(pushUp?.easier.map((e) => e.slug)).toContain("knee-push-up");
    expect(pushUp?.execution.length).toBeGreaterThanOrEqual(3);
    expect(await getExercise("does-not-exist")).toBeNull();
    const related = await relatedExercises(pushUp!, null);
    expect(related.every((r) => r.slug !== "push-up")).toBe(true);
  });

  it("compares up to four exercises and skips unknown ones", async () => {
    const out = await compareExercises(["pull-up", "lat-pulldown", "nope", "pull-up"]);
    expect(out.map((e) => e.slug)).toEqual(["pull-up", "lat-pulldown"]);
    expect(await compareExercises(seedExercises.slice(0, 9).map((e) => e.slug))).toHaveLength(4);
  });

  it("shows a muscle with its subdivisions and exercises", async () => {
    const quads = await getMuscle("quadriceps", null);
    expect(quads?.children.map((c) => c.slug).sort()).toEqual(["rectus-femoris", "vastus-intermedius", "vastus-lateralis", "vastus-medialis"]);
    expect(quads?.category.slug).toBe("legs");
    expect(quads?.primaryExercises.length).toBeGreaterThan(0);
    const child = await getMuscle("rectus-femoris", null);
    expect(child?.parent?.slug).toBe("quadriceps");
    expect(await getMuscle("nope", null)).toBeNull();
  });

  it("global search finds exercises and muscles", async () => {
    const res = await searchLibrary("delt", null);
    expect(res.muscles.map((m) => m.slug)).toContain("lateral-deltoid");
    const squat = await searchLibrary("squat", null);
    expect(squat.exercises.map((e) => e.slug)).toContain("goblet-squat");
    expect((await searchLibrary("a", null)).exercises).toEqual([]);
  });
});

describe("favorites and history are per user", () => {
  it("toggles favorites without leaking between users", async () => {
    const curl = (await getExercise("barbell-curl"))!;
    expect(await toggleFavorite(ada.id, curl.id)).toBe(true);
    expect((await listExercises({ favorites: true }, ada.id)).map((e) => e.slug)).toEqual(["barbell-curl"]);
    expect(await listExercises({ favorites: true }, bob.id)).toEqual([]);
    expect(await listExercises({ favorites: true }, null)).toEqual([]);
    expect((await listExercises({ q: "barbell curl" }, ada.id))[0].isFavorite).toBe(true);
    expect((await listExercises({ q: "barbell curl" }, bob.id))[0].isFavorite).toBe(false);
    expect(await toggleFavorite(ada.id, curl.id)).toBe(false);
    expect(await toggleFavorite(ada.id, "not-a-uuid")).toBe(false);
  });

  it("keeps recently viewed in most-recent-first order, once per exercise", async () => {
    const a = (await getExercise("leg-press"))!;
    const b = (await getExercise("pull-up"))!;
    await recordView(ada.id, a.id);
    await new Promise((r) => setTimeout(r, 15));
    await recordView(ada.id, b.id);
    await new Promise((r) => setTimeout(r, 15));
    await recordView(ada.id, a.id);
    expect((await recentlyViewed(ada.id)).map((e) => e.slug)).toEqual(["leg-press", "pull-up"]);
    expect(await recentlyViewed(bob.id)).toEqual([]);
  });

  it("recommends one exercise per category within the user's level, compound where possible", async () => {
    const beginner = await recommendedExercises(bob.id);
    expect(beginner.items.map((i) => i.categorySlug)).toEqual([...CATEGORY_SLUGS]);
    expect(beginner.items.every((i) => i.difficulty === "beginner")).toBe(true);
    expect(beginner.items.filter((i) => i.categorySlug !== "arms").every((i) => i.mechanics === "compound")).toBe(true);
    await updateProfile(ada.id, { displayName: "Ada", experience: "intermediate", goal: "strength" });
    const inter = await recommendedExercises(ada.id);
    expect(inter.items).toHaveLength(5);
    expect(inter.items.every((i) => i.difficulty !== "advanced")).toBe(true);
  });
});

describe("admin content management", () => {
  async function input(overrides: Partial<ExerciseInput> = {}): Promise<ExerciseInput> {
    const db = await getDb();
    const [biceps] = await db.select().from(schema.muscles).where(eq(schema.muscles.slug, "biceps-brachii"));
    const [brachialis] = await db.select().from(schema.muscles).where(eq(schema.muscles.slug, "brachialis"));
    return {
      name: "Cable Curl",
      description: "A curl performed on a low cable for constant tension.",
      categorySlug: "arms",
      primaryMuscleId: biceps.id,
      secondaryMuscleIds: [brachialis.id, biceps.id],
      equipmentSlug: "cable",
      difficulty: "beginner",
      exerciseType: "resistance",
      mechanics: "isolation",
      movementPattern: "elbow_flexion",
      goals: ["hypertrophy"],
      startingPosition: "Stand facing a low pulley holding a straight bar with an underhand grip.",
      execution: "Curl the bar towards your shoulders.\n\nLower it under control.",
      breathing: "Exhale as you curl, inhale as you lower.",
      recommendedSets: "3",
      recommendedReps: "10–15",
      restInterval: "60 seconds",
      commonMistakes: "Swinging the torso",
      safety: "Keep your wrists neutral",
      easierIds: [],
      harderIds: [],
      alternativeIds: [],
      status: "draft",
      ...overrides,
    };
  }

  it("is refused to non-administrators", async () => {
    await expect(saveExercise(ada, null, await input())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteExercise(ada, admin.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(updateMuscle(ada, admin.id, {})).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addEquipment(ada, { name: "Kettlebell", kind: "free_weight" })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("creates a draft that users cannot see, then publishes, edits and deletes it", async () => {
    const alt = (await getExercise("barbell-curl"))!;
    const created = await saveExercise(admin, null, await input({ alternativeIds: [alt.id] }));
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.slug).toBe("cable-curl");
    expect(await getExercise("cable-curl")).toBeNull();
    expect((await listExercises({ q: "cable curl" }, null)).map((e) => e.slug)).not.toContain("cable-curl");
    const draft = await getExercise("cable-curl", { includeDrafts: true });
    expect(draft?.execution).toEqual(["Curl the bar towards your shoulders.", "Lower it under control."]);
    expect(draft?.secondaryMuscles.map((m) => m.slug)).toEqual(["brachialis"]);
    expect(draft?.alternatives.map((a) => a.slug)).toEqual(["barbell-curl"]);

    expect((await setExerciseStatus(admin, created.id, "published")).ok).toBe(true);
    expect((await getExercise("cable-curl"))?.name).toBe("Cable Curl");

    const edited = await saveExercise(admin, created.id, await input({ name: "Cable Biceps Curl", slug: "cable-curl", status: "published", alternativeIds: [] }));
    expect(edited.ok).toBe(true);
    const after = await getExercise("cable-curl");
    expect(after?.name).toBe("Cable Biceps Curl");
    expect(after?.alternatives).toEqual([]);

    expect((await deleteExercise(admin, created.id)).ok).toBe(true);
    expect(await getExercise("cable-curl", { includeDrafts: true })).toBeNull();
    expect(await listExercises({}, null)).toHaveLength(seedExercises.length);
  });

  it("rejects invalid input, duplicate addresses and a primary muscle from another category", async () => {
    const bad = await saveExercise(admin, null, await input({ name: "", execution: "only one step", goals: [] }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.fields ?? {}).sort()).toEqual(["execution", "goals", "name"]);
    const dup = await saveExercise(admin, null, await input({ name: "Barbell Curl" }));
    expect(!dup.ok && dup.fields?.slug).toBeTruthy();
    const wrong = await saveExercise(admin, null, await input({ categorySlug: "legs" }));
    expect(!wrong.ok && wrong.fields?.primaryMuscleId).toMatch(/must belong/);
  });

  it("edits muscle text and manages equipment, refusing to delete equipment in use", async () => {
    const db = await getDb();
    const [soleus] = await db.select().from(schema.muscles).where(eq(schema.muscles.slug, "soleus"));
    const res = await updateMuscle(admin, soleus.id, {
      name: "Soleus",
      location: "Deep to the gastrocnemius in the calf.",
      function: "Plantarflexes the ankle, especially with the knee bent.",
      origin: "",
      insertion: "Calcaneus via the Achilles tendon",
      movements: "Ankle plantarflexion",
      trainingNotes: "",
      commonMistakes: "Bouncing\nShort range",
    });
    expect(res.ok).toBe(true);
    const updated = await getMuscle("soleus", null);
    expect(updated?.origin).toBeNull();
    expect(updated?.commonMistakes).toEqual(["Bouncing", "Short range"]);
    expect(updated?.categorySlug).toBe("legs");

    expect((await addEquipment(admin, { name: "Kettlebell", kind: "free_weight" })).ok).toBe(true);
    expect((await addEquipment(admin, { name: "Kettlebell", kind: "free_weight" })).ok).toBe(false);
    expect((await deleteEquipment(admin, "kettlebell")).ok).toBe(true);
    expect((await deleteEquipment(admin, "barbell")).ok).toBe(false);
    expect(slugify("  Übér Curl — 21s! ")).toBe("uber-curl-21s");
  });
});
