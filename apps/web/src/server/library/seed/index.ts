/**
 * Starter content for the anatomy and exercise library.
 *
 * Seeding only ever ADDS rows that are missing (matched by slug). It never
 * overwrites or deletes, so edits made in the admin area are safe.
 */
import { eq } from "drizzle-orm";
import type { Db } from "../../db/client";
import * as schema from "../../db/schema";
import type { SeedCategory, SeedEquipment, SeedExercise } from "../taxonomy";
import { seedExercisesBodyweight } from "./exercises-bodyweight";
import { seedExercisesLower } from "./exercises-lower";
import { seedExercisesUpper } from "./exercises-upper";
import { seedMuscles } from "./muscles";

export const seedCategories: SeedCategory[] = [
  { slug: "arms", name: "Arms", description: "The elbow flexors and extensors of the upper arm, and the muscles of the forearm that move the wrist and fingers." },
  { slug: "shoulders", name: "Shoulders", description: "The three heads of the deltoid, the rotator cuff that steadies the shoulder joint, and the muscles that control the shoulder blade." },
  { slug: "chest", name: "Chest", description: "Pectoralis major with its clavicular and sternal portions, and pectoralis minor beneath it." },
  { slug: "back", name: "Back", description: "The large pulling muscles of the back, the muscles between and above the shoulder blades, and the spinal erectors." },
  { slug: "legs", name: "Legs", description: "Quadriceps, hamstrings, glutes, the inner and outer hip muscles, and the muscles of the lower leg." },
];

export const seedEquipment: SeedEquipment[] = [
  { slug: "barbell", name: "Barbell", kind: "free_weight" },
  { slug: "dumbbells", name: "Dumbbells", kind: "free_weight" },
  { slug: "ez-bar", name: "EZ-curl bar", kind: "free_weight" },
  { slug: "cable", name: "Cable machine", kind: "cable" },
  { slug: "machine", name: "Weight machine", kind: "machine" },
  { slug: "smith-machine", name: "Smith machine", kind: "machine" },
  { slug: "bodyweight", name: "Bodyweight (no equipment)", kind: "bodyweight" },
  { slug: "pull-up-bar", name: "Pull-up bar", kind: "bodyweight" },
  { slug: "dip-bars", name: "Dip bars", kind: "bodyweight" },
  { slug: "resistance-band", name: "Resistance band", kind: "band" },
];

export const seedExercises: SeedExercise[] = [...seedExercisesUpper, ...seedExercisesLower, ...seedExercisesBodyweight];

export async function seedLibrary(db: Db): Promise<{ muscles: number; exercises: number }> {
  await db
    .insert(schema.muscleCategories)
    .values(seedCategories.map((c, i) => ({ ...c, sortOrder: i })))
    .onConflictDoNothing();
  await db.insert(schema.equipment).values(seedEquipment).onConflictDoNothing();

  // Muscles: parents are listed before their subdivisions.
  const muscleIds = new Map<string, string>();
  for (const row of await db.select({ id: schema.muscles.id, slug: schema.muscles.slug }).from(schema.muscles)) muscleIds.set(row.slug, row.id);
  let addedMuscles = 0;
  for (const [i, m] of seedMuscles.entries()) {
    if (muscleIds.has(m.slug)) continue;
    const parentId = m.parent ? muscleIds.get(m.parent) : undefined;
    if (m.parent && !parentId) throw new Error(`Seed muscle "${m.slug}" refers to unknown parent "${m.parent}".`);
    const [row] = await db
      .insert(schema.muscles)
      .values({
        slug: m.slug,
        name: m.name,
        categorySlug: m.category,
        parentId: parentId ?? null,
        location: m.location,
        function: m.function,
        origin: m.origin ?? null,
        insertion: m.insertion ?? null,
        movements: m.movements,
        trainingNotes: m.trainingNotes,
        commonMistakes: m.commonMistakes,
        sortOrder: i,
      })
      .returning({ id: schema.muscles.id });
    muscleIds.set(m.slug, row.id);
    addedMuscles++;
  }

  const exerciseIds = new Map<string, string>();
  for (const row of await db.select({ id: schema.exercises.id, slug: schema.exercises.slug }).from(schema.exercises)) exerciseIds.set(row.slug, row.id);
  const added: SeedExercise[] = [];
  for (const e of seedExercises) {
    if (exerciseIds.has(e.slug)) continue;
    const muscleId = (slug: string) => {
      const id = muscleIds.get(slug);
      if (!id) throw new Error(`Seed exercise "${e.slug}" refers to unknown muscle "${slug}".`);
      return id;
    };
    const [row] = await db
      .insert(schema.exercises)
      .values({
        slug: e.slug,
        name: e.name,
        description: e.description,
        categorySlug: e.category,
        equipmentSlug: e.equipment,
        difficulty: e.difficulty,
        exerciseType: e.type,
        mechanics: e.mechanics,
        movementPattern: e.pattern,
        goals: e.goals,
        startingPosition: e.startingPosition,
        execution: e.execution,
        breathing: e.breathing,
        recommendedSets: e.sets,
        recommendedReps: e.reps,
        restInterval: e.rest,
        commonMistakes: e.commonMistakes,
        safety: e.safety,
      })
      .returning({ id: schema.exercises.id });
    exerciseIds.set(e.slug, row.id);
    const secondary = [...new Set(e.secondaryMuscles)].filter((s) => s !== e.primaryMuscle);
    await db.insert(schema.exerciseMuscles).values([
      { exerciseId: row.id, muscleId: muscleId(e.primaryMuscle), role: "primary" as const },
      ...secondary.map((s) => ({ exerciseId: row.id, muscleId: muscleId(s), role: "secondary" as const })),
    ]);
    added.push(e);
  }

  // Relations are added once every exercise exists.
  for (const e of added) {
    const rows = (["easier", "harder", "alternative"] as const).flatMap((kind) => {
      const slugs = kind === "easier" ? e.easier : kind === "harder" ? e.harder : e.alternatives;
      return [...new Set(slugs ?? [])]
        .filter((s) => s !== e.slug)
        .map((s) => {
          const relatedExerciseId = exerciseIds.get(s);
          if (!relatedExerciseId) throw new Error(`Seed exercise "${e.slug}" refers to unknown exercise "${s}".`);
          return { exerciseId: exerciseIds.get(e.slug)!, relatedExerciseId, kind };
        });
    });
    if (rows.length) await db.insert(schema.exerciseRelations).values(rows).onConflictDoNothing();
  }

  return { muscles: addedMuscles, exercises: added.length };
}

/** True when the library has never been seeded. */
export async function libraryIsEmpty(db: Db): Promise<boolean> {
  const [row] = await db.select({ slug: schema.muscleCategories.slug }).from(schema.muscleCategories).where(eq(schema.muscleCategories.slug, "arms"));
  return !row;
}
