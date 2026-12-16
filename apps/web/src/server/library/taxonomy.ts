/**
 * Fixed vocabularies of the exercise library, shared by the database layer,
 * validation, seed content and the user interface.
 */

/** The five — and only five — primary muscle categories. */
export const CATEGORY_SLUGS = ["arms", "shoulders", "chest", "back", "legs"] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export const DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const MECHANICS = ["compound", "isolation"] as const;
export type Mechanics = (typeof MECHANICS)[number];

export const EQUIPMENT_KINDS = ["free_weight", "machine", "cable", "bodyweight", "band"] as const;
export type EquipmentKind = (typeof EQUIPMENT_KINDS)[number];

export const EXERCISE_TYPES = ["resistance", "bodyweight_strength", "isometric", "mobility"] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export const MOVEMENT_PATTERNS = [
  "horizontal_push",
  "vertical_push",
  "horizontal_pull",
  "vertical_pull",
  "squat",
  "hip_hinge",
  "lunge",
  "hip_extension",
  "knee_extension",
  "knee_flexion",
  "hip_adduction",
  "hip_abduction",
  "ankle_plantarflexion",
  "elbow_flexion",
  "elbow_extension",
  "wrist_flexion",
  "shoulder_abduction",
  "shoulder_horizontal_abduction",
  "shoulder_horizontal_adduction",
  "shoulder_external_rotation",
  "scapular_elevation",
  "spinal_extension",
] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const TRAINING_GOALS = ["hypertrophy", "strength", "general_fitness", "maintenance", "consistency"] as const;
export type TrainingGoal = (typeof TRAINING_GOALS)[number];

export const RELATION_KINDS = ["easier", "harder", "alternative"] as const;
export type RelationKind = (typeof RELATION_KINDS)[number];

const titled = (v: string) => v.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export const labels = {
  difficulty: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" } satisfies Record<Difficulty, string>,
  mechanics: { compound: "Compound", isolation: "Isolation" } satisfies Record<Mechanics, string>,
  equipmentKind: { free_weight: "Free weights", machine: "Machine", cable: "Cable", bodyweight: "Bodyweight", band: "Resistance band" } satisfies Record<EquipmentKind, string>,
  exerciseType: { resistance: "Resistance training", bodyweight_strength: "Bodyweight strength", isometric: "Isometric", mobility: "Mobility" } satisfies Record<ExerciseType, string>,
  goal: {
    hypertrophy: "Muscle hypertrophy",
    strength: "Strength",
    general_fitness: "General fitness",
    maintenance: "Muscle maintenance",
    consistency: "Training consistency",
  } satisfies Record<TrainingGoal, string>,
  relation: { easier: "Easier variations", harder: "More advanced variations", alternative: "Alternative exercises" } satisfies Record<RelationKind, string>,
  pattern: (p: string) => titled(p),
};

/* ---------- Seed content shapes ---------- */

export type SeedCategory = { slug: CategorySlug; name: string; description: string };

export type SeedEquipment = { slug: string; name: string; kind: EquipmentKind };

export type SeedMuscle = {
  slug: string;
  name: string;
  category: CategorySlug;
  /** Slug of the muscle group this muscle is a subdivision of, if any. */
  parent?: string;
  /** Where the muscle is, in plain language. 1–2 sentences. */
  location: string;
  /** What it does. 1–3 sentences. */
  function: string;
  /** Anatomical origin; omit for broad groups where one origin would be misleading. */
  origin?: string;
  insertion?: string;
  /** Joint actions, e.g. "Elbow flexion". */
  movements: string[];
  /** Practical training guidance. 1–3 sentences. No promises of results. */
  trainingNotes: string;
  commonMistakes: string[];
};

export type SeedExercise = {
  slug: string;
  name: string;
  category: CategorySlug;
  /** 1–2 sentence description. */
  description: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  equipment: string;
  difficulty: Difficulty;
  type: ExerciseType;
  mechanics: Mechanics;
  pattern: MovementPattern;
  goals: TrainingGoal[];
  startingPosition: string;
  /** Ordered execution steps, 3–6 items. */
  execution: string[];
  breathing: string;
  /** General guidance ranges, e.g. "3–4". */
  sets: string;
  reps: string;
  rest: string;
  commonMistakes: string[];
  safety: string[];
  /** Slugs of other seeded exercises. */
  easier?: string[];
  harder?: string[];
  alternatives?: string[];
};
