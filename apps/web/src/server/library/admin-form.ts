import { asc, eq } from "drizzle-orm";
import { assertAdmin } from "../admin/service";
import type { SafeUser } from "../auth/service";
import { getDb, schema } from "../db/client";
import { listEquipment, listMuscleOptions } from "./service";

/** Everything the admin exercise form needs: option lists and, when editing, the current values. */
export async function exerciseFormData(actor: SafeUser, id: string | null) {
  assertAdmin(actor);
  const db = await getDb();
  const [muscles, equipment, exercises] = await Promise.all([
    listMuscleOptions(),
    listEquipment(),
    db.select({ id: schema.exercises.id, name: schema.exercises.name }).from(schema.exercises).orderBy(asc(schema.exercises.name)),
  ]);
  const options = { muscles, equipment, exercises };

  if (!id) {
    return {
      ...options,
      values: {
        id: null,
        name: "",
        slug: "",
        description: "",
        categorySlug: "arms",
        primaryMuscleId: "",
        secondaryMuscleIds: [] as string[],
        equipmentSlug: "",
        difficulty: "beginner",
        exerciseType: "resistance",
        mechanics: "compound",
        movementPattern: "horizontal_push",
        goals: ["hypertrophy"],
        startingPosition: "",
        execution: "",
        breathing: "",
        recommendedSets: "",
        recommendedReps: "",
        restInterval: "",
        commonMistakes: "",
        safety: "",
        easierIds: [] as string[],
        harderIds: [] as string[],
        alternativeIds: [] as string[],
        status: "draft",
      },
    };
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [e] = await db.select().from(schema.exercises).where(eq(schema.exercises.id, id));
  if (!e) return null;
  const [trained, relations] = await Promise.all([
    db.select().from(schema.exerciseMuscles).where(eq(schema.exerciseMuscles.exerciseId, id)),
    db.select().from(schema.exerciseRelations).where(eq(schema.exerciseRelations.exerciseId, id)),
  ]);
  const related = (kind: string) => relations.filter((r) => r.kind === kind).map((r) => r.relatedExerciseId);
  return {
    ...options,
    values: {
      id: e.id,
      name: e.name,
      slug: e.slug,
      description: e.description,
      categorySlug: e.categorySlug,
      primaryMuscleId: trained.find((t) => t.role === "primary")?.muscleId ?? "",
      secondaryMuscleIds: trained.filter((t) => t.role === "secondary").map((t) => t.muscleId),
      equipmentSlug: e.equipmentSlug,
      difficulty: e.difficulty,
      exerciseType: e.exerciseType,
      mechanics: e.mechanics,
      movementPattern: e.movementPattern,
      goals: e.goals,
      startingPosition: e.startingPosition,
      execution: e.execution.join("\n"),
      breathing: e.breathing,
      recommendedSets: e.recommendedSets,
      recommendedReps: e.recommendedReps,
      restInterval: e.restInterval,
      commonMistakes: e.commonMistakes.join("\n"),
      safety: e.safety.join("\n"),
      easierIds: related("easier"),
      harderIds: related("harder"),
      alternativeIds: related("alternative"),
      status: e.status,
    },
  };
}
