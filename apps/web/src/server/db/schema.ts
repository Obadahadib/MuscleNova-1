/**
 * MuscleNova database schema — Phase 1 (Foundation).
 * Later phases add their own tables through new migrations; nothing here is rewritten.
 */
import { relations, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { primaryKey } from "drizzle-orm/pg-core";
import {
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
