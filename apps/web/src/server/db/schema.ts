/**
 * MuscleNova database schema — Phase 1 (Foundation).
 * Later phases add their own tables through new migrations; nothing here is rewritten.
 */
import { relations, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { primaryKey } from "drizzle-orm/pg-core";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["user", "trainer", "admin"]);
export const userStatus = pgEnum("user_status", ["active", "suspended"]);
export const authTokenType = pgEnum("auth_token_type", ["password_reset", "email_verify"]);
export const experienceLevel = pgEnum("experience_level", ["beginner", "intermediate", "advanced"]);
export const trainingGoal = pgEnum("training_goal", [
  "hypertrophy",
  "strength",
  "general_fitness",
  "maintenance",
  "consistency",
]);

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name").notNull(),
    role: userRole("role").notNull().default("user"),
    status: userStatus("status").notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt,
    updatedAt,
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email), index("users_role_idx").on(t.role)],
);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  dateOfBirth: date("date_of_birth"),
  heightCm: numeric("height_cm", { precision: 5, scale: 1 }),
  weightKg: numeric("weight_kg", { precision: 5, scale: 1 }),
  experience: experienceLevel("experience"),
  goal: trainingGoal("goal"),
  trainingDaysPerWeek: integer("training_days_per_week"),
  bio: text("bio"),
  updatedAt,
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** SHA-256 of the cookie token. The raw token is never stored. */
    tokenHash: text("token_hash").notNull(),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
  },
  (t) => [uniqueIndex("sessions_token_hash_unique").on(t.tokenHash), index("sessions_user_idx").on(t.userId)],
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: authTokenType("type").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt,
  },
  (t) => [uniqueIndex("auth_tokens_hash_unique").on(t.tokenHash), index("auth_tokens_user_idx").on(t.userId)],
);

/**
 * Development mail outbox. No email provider is connected, so outgoing mail
 * (verification, password reset) is stored here and shown to administrators.
 */
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    toEmail: text("to_email").notNull(),
    kind: text("kind").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    createdAt,
  },
  (t) => [index("email_outbox_created_idx").on(t.createdAt)],
);

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt,
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    target: text("target"),
    meta: jsonb("meta").notNull().default(sql`'{}'::jsonb`),
    createdAt,
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt)],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles, { fields: [users.id], references: [profiles.userId] }),
  sessions: many(sessions),
}));

export type User = typeof users.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Role = (typeof userRole.enumValues)[number];

/* ------------------------------------------------------------------ */
/* Phase 2 — anatomy and exercise library                              */
/* ------------------------------------------------------------------ */

export const contentStatus = pgEnum("content_status", ["draft", "published"]);
export const muscleRole = pgEnum("muscle_role", ["primary", "secondary"]);
export const exerciseRelationKind = pgEnum("exercise_relation_kind", ["easier", "harder", "alternative"]);

/** Exactly five rows: arms, shoulders, chest, back, legs. Enforced by a CHECK constraint in the migration. */
export const muscleCategories = pgTable("muscle_categories", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const muscles = pgTable(
  "muscles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    categorySlug: text("category_slug")
      .notNull()
      .references(() => muscleCategories.slug, { onDelete: "restrict" }),
    /** Set when this muscle is an anatomical subdivision of a group. */
    parentId: uuid("parent_id").references((): AnyPgColumn => muscles.id, { onDelete: "set null" }),
    location: text("location").notNull(),
    function: text("function").notNull(),
    origin: text("origin"),
    insertion: text("insertion"),
    movements: jsonb("movements").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    trainingNotes: text("training_notes").notNull().default(""),
    commonMistakes: jsonb("common_mistakes").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    sortOrder: integer("sort_order").notNull().default(0),
    updatedAt,
  },
  (t) => [uniqueIndex("muscles_slug_unique").on(t.slug), index("muscles_category_idx").on(t.categorySlug), index("muscles_parent_idx").on(t.parentId)],
);

export const equipment = pgTable("equipment", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  /** free_weight | machine | cable | bodyweight | band */
  kind: text("kind").notNull(),
});

export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    categorySlug: text("category_slug")
      .notNull()
      .references(() => muscleCategories.slug, { onDelete: "restrict" }),
    equipmentSlug: text("equipment_slug")
      .notNull()
      .references(() => equipment.slug, { onDelete: "restrict" }),
    difficulty: experienceLevel("difficulty").notNull(),
    exerciseType: text("exercise_type").notNull(),
    mechanics: text("mechanics").notNull(),
    movementPattern: text("movement_pattern").notNull(),
    goals: jsonb("goals").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    startingPosition: text("starting_position").notNull(),
    execution: jsonb("execution").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    breathing: text("breathing").notNull(),
    recommendedSets: text("recommended_sets").notNull(),
    recommendedReps: text("recommended_reps").notNull(),
    restInterval: text("rest_interval").notNull(),
    commonMistakes: jsonb("common_mistakes").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    safety: jsonb("safety").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    status: contentStatus("status").notNull().default("published"),
    createdAt,
    updatedAt,
  },
  (t) => [
    uniqueIndex("exercises_slug_unique").on(t.slug),
    index("exercises_category_idx").on(t.categorySlug),
    index("exercises_equipment_idx").on(t.equipmentSlug),
    index("exercises_status_idx").on(t.status),
  ],
);

/** Which muscles an exercise trains. Exactly one row per exercise has role "primary". */
export const exerciseMuscles = pgTable(
  "exercise_muscles",
  {
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    muscleId: uuid("muscle_id")
      .notNull()
      .references(() => muscles.id, { onDelete: "cascade" }),
    role: muscleRole("role").notNull(),
  },
  (t) => [primaryKey({ columns: [t.exerciseId, t.muscleId] }), index("exercise_muscles_muscle_idx").on(t.muscleId)],
);

export const exerciseRelations = pgTable(
  "exercise_relations",
  {
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    relatedExerciseId: uuid("related_exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    kind: exerciseRelationKind("kind").notNull(),
  },
  (t) => [primaryKey({ columns: [t.exerciseId, t.relatedExerciseId, t.kind] })],
);

export const exerciseFavorites = pgTable(
  "exercise_favorites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    createdAt,
  },
  (t) => [primaryKey({ columns: [t.userId, t.exerciseId] })],
);

/** Most recent view per user and exercise, for "recently viewed". */
export const exerciseViews = pgTable(
  "exercise_views",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.exerciseId] }), index("exercise_views_user_time_idx").on(t.userId, t.viewedAt)],
);

export type Muscle = typeof muscles.$inferSelect;
export type Exercise = typeof exercises.$inferSelect;
export type Equipment = typeof equipment.$inferSelect;

/* ------------------------------------------------------------------ */
/* Phase 3 — AI coaches                                                */
/* ------------------------------------------------------------------ */

export const coachMessageRole = pgEnum("coach_message_role", ["user", "assistant"]);
/** Where an assistant message came from. "demo" is never a live model. */
export const coachMessageSource = pgEnum("coach_message_source", ["user", "demo", "live", "safety", "routing"]);
export const aiUsageStatus = pgEnum("ai_usage_status", ["ok", "error"]);

export type RetrievalConfig = { maxExercises: number; maxMuscles: number; maxNotes: number };

/** One row per coach. The slug is the muscle category, so there can only be five. */
export const coaches = pgTable("coaches", {
  slug: text("slug")
    .primaryKey()
    .references(() => muscleCategories.slug, { onDelete: "restrict" }),
  name: text("name").notNull(),
  tagline: text("tagline").notNull(),
  description: text("description").notNull(),
  specialties: jsonb("specialties").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  enabled: boolean("enabled").notNull().default(true),
  systemPrompt: text("system_prompt").notNull(),
  responseRules: text("response_rules").notNull(),
  retrieval: jsonb("retrieval").$type<RetrievalConfig>().notNull(),
  /** "demo" or the id of a live provider. Live also needs the master switch and a server key. */
  provider: text("provider").notNull().default("demo"),
  model: text("model").notNull(),
  defaultAvatar: text("default_avatar").notNull(),
  updatedAt,
});

/** Knowledge notes a coach can draw on. coachSlug null = shared by all five. */
export const coachKnowledge = pgTable(
  "coach_knowledge",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key"),
    coachSlug: text("coach_slug").references(() => coaches.slug, { onDelete: "cascade" }),
    title: text("title").notNull(),
    keywords: jsonb("keywords").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    content: text("content").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdAt,
    updatedAt,
  },
  (t) => [uniqueIndex("coach_knowledge_key_unique").on(t.key), index("coach_knowledge_coach_idx").on(t.coachSlug)],
);

export const coachAvatarChoices = pgTable(
  "coach_avatar_choices",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    coachSlug: text("coach_slug")
      .notNull()
      .references(() => coaches.slug, { onDelete: "cascade" }),
    avatar: text("avatar").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.coachSlug] })],
);

/** A conversation belongs to one user and one coach; histories never mix. */
export const coachConversations = pgTable(
  "coach_conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    coachSlug: text("coach_slug")
      .notNull()
      .references(() => coaches.slug, { onDelete: "cascade" }),
    title: text("title").notNull(),
    createdAt,
    updatedAt,
  },
  (t) => [index("coach_conversations_user_coach_idx").on(t.userId, t.coachSlug, t.updatedAt)],
);

export type CoachMessageMeta = {
  redirectTo?: string;
  notice?: string;
  exercises?: { slug: string; name: string }[];
  muscles?: { slug: string; name: string }[];
  articles?: { slug: string; title: string }[];
};

export const coachMessages = pgTable(
  "coach_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => coachConversations.id, { onDelete: "cascade" }),
    role: coachMessageRole("role").notNull(),
    source: coachMessageSource("source").notNull(),
    content: text("content").notNull(),
    meta: jsonb("meta").$type<CoachMessageMeta>().notNull().default(sql`'{}'::jsonb`),
    createdAt,
  },
  (t) => [index("coach_messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

/** One row per coach reply: tokens, estimated cost and any provider error. */
export const aiUsage = pgTable(
  "ai_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    coachSlug: text("coach_slug").notNull(),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    /** Estimated cost in millionths of a US dollar. Always 0 for demo replies. */
    costMicroUsd: integer("cost_micro_usd").notNull().default(0),
    status: aiUsageStatus("status").notNull().default("ok"),
    errorCode: text("error_code"),
    errorMessage: text("error_message"),
    latencyMs: integer("latency_ms").notNull().default(0),
    createdAt,
  },
  (t) => [index("ai_usage_created_idx").on(t.createdAt), index("ai_usage_user_created_idx").on(t.userId, t.createdAt)],
);

export type Coach = typeof coaches.$inferSelect;
export type CoachKnowledge = typeof coachKnowledge.$inferSelect;
export type CoachMessage = typeof coachMessages.$inferSelect;

/* ------------------------------------------------------------------ */
/* Phase 4 — training and nutrition                                    */
/* ------------------------------------------------------------------ */

/** Answers from the onboarding questionnaire that are not already on the profile. */
export const trainingProfiles = pgTable("training_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  sessionMinutes: integer("session_minutes").notNull().default(60),
  /** gym | home */
  location: text("location").notNull().default("gym"),
  /** Equipment slugs the member can use. */
  equipment: jsonb("equipment").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  preferredExercises: jsonb("preferred_exercises").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  avoidedExercises: jsonb("avoided_exercises").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  limitations: text("limitations").notNull().default(""),
  /** auto | full_body | upper_lower | push_pull_legs | body_part | custom */
  preferredSplit: text("preferred_split").notNull().default("auto"),
  /** Category slugs to emphasise. */
  priorities: jsonb("priorities").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  updatedAt,
});

export type PlanExplanation = { reasons: string[]; progression: string[]; weeklySets: Record<string, number>; warnings: string[] };

export const workoutPlans = pgTable(
  "workout_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    split: text("split").notNull(),
    goal: trainingGoal("goal"),
    /** generated | custom | copy */
    source: text("source").notNull().default("generated"),
    explanation: jsonb("explanation").$type<PlanExplanation | null>(),
    isActive: boolean("is_active").notNull().default(false),
    createdAt,
    updatedAt,
  },
  (t) => [index("workout_plans_user_idx").on(t.userId)],
);

export const workoutPlanDays = pgTable(
  "workout_plan_days",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => workoutPlans.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    name: text("name").notNull(),
    /** 0 = Monday … 6 = Sunday; null when the day is not tied to a weekday. */
    weekday: integer("weekday"),
  },
  (t) => [index("workout_plan_days_plan_idx").on(t.planId)],
);

export const workoutPlanExercises = pgTable(
  "workout_plan_exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dayId: uuid("day_id")
      .notNull()
      .references(() => workoutPlanDays.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    sets: integer("sets").notNull(),
    repsMin: integer("reps_min").notNull(),
    repsMax: integer("reps_max").notNull(),
    restSeconds: integer("rest_seconds").notNull(),
  },
  (t) => [index("workout_plan_exercises_day_idx").on(t.dayId)],
);

/** One training session. `completedAt` is null while it is in progress. */
export const workoutSessions = pgTable(
  "workout_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").references(() => workoutPlans.id, { onDelete: "set null" }),
    planDayId: uuid("plan_day_id").references(() => workoutPlanDays.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    notes: text("notes").notNull().default(""),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [index("workout_sessions_user_time_idx").on(t.userId, t.startedAt)],
);

/** The exercises of a session, copied from the plan when it starts so later plan edits do not rewrite history. */
export const workoutSessionExercises = pgTable(
  "workout_session_exercises",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => workoutSessions.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    targetSets: integer("target_sets").notNull(),
    repsMin: integer("reps_min").notNull(),
    repsMax: integer("reps_max").notNull(),
    restSeconds: integer("rest_seconds").notNull(),
  },
  (t) => [index("workout_session_exercises_session_idx").on(t.sessionId), index("workout_session_exercises_exercise_idx").on(t.exerciseId)],
);

export const workoutSets = pgTable(
  "workout_sets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionExerciseId: uuid("session_exercise_id")
      .notNull()
      .references(() => workoutSessionExercises.id, { onDelete: "cascade" }),
    setNumber: integer("set_number").notNull(),
    /** 0 for bodyweight work. */
    weightKg: real("weight_kg").notNull(),
    reps: integer("reps").notNull(),
    createdAt,
  },
  (t) => [index("workout_sets_session_exercise_idx").on(t.sessionExerciseId)],
);

export const bodyMeasurements = pgTable(
  "body_measurements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredOn: date("measured_on").notNull(),
    weightKg: real("weight_kg"),
    waistCm: real("waist_cm"),
    chestCm: real("chest_cm"),
    hipsCm: real("hips_cm"),
    armCm: real("arm_cm"),
    thighCm: real("thigh_cm"),
    createdAt,
  },
  (t) => [uniqueIndex("body_measurements_user_day_unique").on(t.userId, t.measuredOn)],
);

export const nutritionProfiles = pgTable("nutrition_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** male | female | null (not given: the two estimates are averaged). Needed by the energy equation. */
  sex: text("sex"),
  /** sedentary | light | moderate | active | very_active */
  activityLevel: text("activity_level").notNull().default("moderate"),
  /** lose | maintain | gain */
  goal: text("goal").notNull().default("maintain"),
  /** none | vegetarian | vegan | pescatarian */
  diet: text("diet").notNull().default("none"),
  allergens: jsonb("allergens").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  updatedAt,
});

export type FoodMicros = { calciumMg?: number; ironMg?: number; potassiumMg?: number; sodiumMg?: number; vitaminCMg?: number };

/** Nutrient values are per 100 g. `ownerId` is set for a member's private custom food. */
export const foods = pgTable(
  "foods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    /** usda | admin | custom */
    source: text("source").notNull(),
    /** For USDA foods: foundation | sr_legacy */
    dataset: text("dataset"),
    fdcId: integer("fdc_id"),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "cascade" }),
    servingGrams: real("serving_grams").notNull().default(100),
    servingLabel: text("serving_label").notNull().default("100 g"),
    kcal: real("kcal").notNull(),
    proteinG: real("protein_g"),
    carbsG: real("carbs_g"),
    fatG: real("fat_g"),
    fiberG: real("fiber_g"),
    micros: jsonb("micros").$type<FoodMicros>().notNull().default(sql`'{}'::jsonb`),
    createdAt,
  },
  (t) => [uniqueIndex("foods_fdc_unique").on(t.fdcId), index("foods_owner_idx").on(t.ownerId), index("foods_name_idx").on(t.name)],
);

/** A logged food. Values are copied in, so the diary stays correct if the food is later edited or deleted. */
export const foodLogEntries = pgTable(
  "food_log_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    loggedOn: date("logged_on").notNull(),
    /** breakfast | lunch | dinner | snack */
    meal: text("meal").notNull(),
    foodId: uuid("food_id").references(() => foods.id, { onDelete: "set null" }),
    foodName: text("food_name").notNull(),
    grams: real("grams").notNull(),
    kcal: real("kcal").notNull(),
    proteinG: real("protein_g").notNull(),
    carbsG: real("carbs_g").notNull(),
    fatG: real("fat_g").notNull(),
    fiberG: real("fiber_g").notNull(),
    createdAt,
  },
  (t) => [index("food_log_user_day_idx").on(t.userId, t.loggedOn)],
);

export const recipes = pgTable(
  "recipes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    /** breakfast | lunch | dinner | snack */
    mealType: text("meal_type").notNull(),
    servings: integer("servings").notNull(),
    prepMinutes: integer("prep_minutes").notNull(),
    instructions: jsonb("instructions").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    /** Diets the recipe suits: vegetarian, vegan, pescatarian. */
    diets: jsonb("diets").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    /** Common allergens it contains: milk, eggs, fish, shellfish, tree_nuts, peanuts, wheat, soy, sesame. */
    allergens: jsonb("allergens").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    status: contentStatus("status").notNull().default("published"),
    createdAt,
    updatedAt,
  },
  (t) => [uniqueIndex("recipes_slug_unique").on(t.slug)],
);

export const recipeIngredients = pgTable(
  "recipe_ingredients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    foodId: uuid("food_id")
      .notNull()
      .references(() => foods.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    grams: real("grams").notNull(),
    /** Kitchen-friendly name and amount, e.g. "Rolled oats". */
    label: text("label").notNull(),
  },
  (t) => [index("recipe_ingredients_recipe_idx").on(t.recipeId)],
);

export const mealPlans = pgTable(
  "meal_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** 1 (daily) or 7 (weekly) */
    days: integer("days").notNull(),
    targetKcal: integer("target_kcal"),
    createdAt,
  },
  (t) => [index("meal_plans_user_idx").on(t.userId)],
);

export const mealPlanItems = pgTable(
  "meal_plan_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => mealPlans.id, { onDelete: "cascade" }),
    day: integer("day").notNull(),
    meal: text("meal").notNull(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    servings: real("servings").notNull().default(1),
  },
  (t) => [index("meal_plan_items_plan_idx").on(t.planId)],
);

export type TrainingProfile = typeof trainingProfiles.$inferSelect;
export type WorkoutPlan = typeof workoutPlans.$inferSelect;
export type NutritionProfile = typeof nutritionProfiles.$inferSelect;
export type Food = typeof foods.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;

/* ------------------------------------------------------------------ */
/* Phase 5 — research library and supplements                          */
/* ------------------------------------------------------------------ */

/**
 * One entry in the research library: a published study described in MuscleNova's
 * own words, or (type "expert_article") an educational article written for MuscleNova.
 * Bibliographic fields are copied from the publisher's record, never composed.
 */
export const researchArticles = pgTable(
  "research_articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    authors: text("authors").array().notNull().default(sql`'{}'::text[]`),
    journal: text("journal").notNull().default(""),
    /** Year of publication; month and day only where the record gives them. */
    year: integer("year"),
    publishedOn: text("published_on"),
    researchType: text("research_type").notNull(),
    summary: text("summary").notNull(),
    keyFindings: text("key_findings").array().notNull().default(sql`'{}'::text[]`),
    limitations: text("limitations").array().notNull().default(sql`'{}'::text[]`),
    practicalImplications: text("practical_implications").array().notNull().default(sql`'{}'::text[]`),
    doi: text("doi").unique(),
    sourceUrl: text("source_url").notNull().default(""),
    /** A legally free full text, such as PubMed Central, when one exists. */
    fullTextUrl: text("full_text_url"),
    pmid: text("pmid"),
    categories: text("categories").array().notNull().default(sql`'{}'::text[]`),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    muscleCategories: text("muscle_categories").array().notNull().default(sql`'{}'::text[]`),
    /** "ai_drafted": summary written with AI assistance from the abstract. "expert_reviewed": checked by a qualified person. */
    reviewStatus: text("review_status").notNull().default("ai_drafted"),
    status: text("status").notNull().default("draft"),
    createdAt,
    updatedAt,
  },
  (t) => [index("research_articles_status_idx").on(t.status, t.year)],
);

export const researchReferences = pgTable(
  "research_references",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    articleId: uuid("article_id")
      .notNull()
      .references(() => researchArticles.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    citation: text("citation").notNull(),
    doi: text("doi"),
    url: text("url"),
  },
  (t) => [index("research_references_article_idx").on(t.articleId)],
);

export const researchArticleExercises = pgTable(
  "research_article_exercises",
  {
    articleId: uuid("article_id")
      .notNull()
      .references(() => researchArticles.id, { onDelete: "cascade" }),
    exerciseId: uuid("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.articleId, t.exerciseId] })],
);

export const researchBookmarks = pgTable(
  "research_bookmarks",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => researchArticles.id, { onDelete: "cascade" }),
    createdAt,
  },
  (t) => [primaryKey({ columns: [t.userId, t.articleId] })],
);

export const supplements = pgTable("supplements", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
  whatItIs: text("what_it_is").notNull(),
  evidence: text("evidence").notNull(),
  /** "strong" | "moderate" | "limited": how well the main claimed effect is supported. */
  evidenceLevel: text("evidence_level").notNull(),
  benefits: text("benefits").array().notNull().default(sql`'{}'::text[]`),
  limitations: text("limitations").array().notNull().default(sql`'{}'::text[]`),
  risks: text("risks").array().notNull().default(sql`'{}'::text[]`),
  status: text("status").notNull().default("published"),
  createdAt,
  updatedAt,
});

export const supplementArticles = pgTable(
  "supplement_articles",
  {
    supplementId: uuid("supplement_id")
      .notNull()
      .references(() => supplements.id, { onDelete: "cascade" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => researchArticles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.supplementId, t.articleId] })],
);

export type ResearchArticle = typeof researchArticles.$inferSelect;
export type ResearchReference = typeof researchReferences.$inferSelect;
export type Supplement = typeof supplements.$inferSelect;
