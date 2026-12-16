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
