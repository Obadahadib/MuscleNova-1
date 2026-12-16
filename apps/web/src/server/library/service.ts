/**
 * Read side of the anatomy and exercise library, plus each user's own
 * favorites and viewing history. Draft exercises are never returned here.
 */
import { listArticles, type ArticleCard } from "@/server/research/service";
import { and, asc, desc, eq, exists, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import { CATEGORY_SLUGS, type CategorySlug, DIFFICULTIES, type Difficulty, EQUIPMENT_KINDS, EXERCISE_TYPES, MECHANICS, TRAINING_GOALS } from "./taxonomy";

const { exercises, muscles, equipment, exerciseMuscles, exerciseRelations, exerciseFavorites, exerciseViews, muscleCategories } = schema;

export type ExerciseFilters = {
  q?: string;
  category?: string;
  muscle?: string;
  equipment?: string;
  kind?: string;
  difficulty?: string;
  type?: string;
  mechanics?: string;
  goal?: string;
  favorites?: boolean;
};

export type ExerciseCard = {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  difficulty: Difficulty;
  mechanics: string;
  equipmentName: string;
  equipmentKind: string;
  primaryMuscle: string | null;
  isFavorite: boolean;
};

const likePattern = (q: string) => `%${q.trim().slice(0, 80).replace(/[%_\\]/g, "\\$&")}%`;
const oneOf = <T extends readonly string[]>(list: T, value: string | undefined): T[number] | undefined =>
  value && (list as readonly string[]).includes(value) ? (value as T[number]) : undefined;

/** Keeps only recognised filter values, so arbitrary query strings are harmless. */
export function cleanFilters(input: Record<string, string | string[] | undefined>): ExerciseFilters {
  const one = (k: string) => (Array.isArray(input[k]) ? input[k]?.[0] : (input[k] as string | undefined))?.trim() || undefined;
  return {
    q: one("q")?.slice(0, 80),
    category: oneOf(CATEGORY_SLUGS, one("category")),
    muscle: one("muscle")?.slice(0, 80),
    equipment: one("equipment")?.slice(0, 80),
    kind: oneOf(EQUIPMENT_KINDS, one("kind")),
    difficulty: oneOf(DIFFICULTIES, one("difficulty")),
    type: oneOf(EXERCISE_TYPES, one("type")),
    mechanics: oneOf(MECHANICS, one("mechanics")),
    goal: oneOf(TRAINING_GOALS, one("goal")),
    favorites: one("favorites") === "1",
  };
}

async function cards(where: SQL | undefined, userId: string | null, order: SQL[] = [asc(exercises.name)], limit = 200): Promise<ExerciseCard[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: exercises.id,
      slug: exercises.slug,
      name: exercises.name,
      description: exercises.description,
      categorySlug: exercises.categorySlug,
      difficulty: exercises.difficulty,
      mechanics: exercises.mechanics,
      equipmentName: equipment.name,
      equipmentKind: equipment.kind,
      primaryMuscle: muscles.name,
    })
    .from(exercises)
    .innerJoin(equipment, eq(equipment.slug, exercises.equipmentSlug))
    .leftJoin(exerciseMuscles, and(eq(exerciseMuscles.exerciseId, exercises.id), eq(exerciseMuscles.role, "primary")))
    .leftJoin(muscles, eq(muscles.id, exerciseMuscles.muscleId))
    .where(and(eq(exercises.status, "published"), where))
    .orderBy(...order)
    .limit(limit);
  const favorites = new Set<string>();
  if (userId && rows.length) {
    const favs = await db.select({ id: exerciseFavorites.exerciseId }).from(exerciseFavorites).where(eq(exerciseFavorites.userId, userId));
    for (const f of favs) favorites.add(f.id);
  }
  return rows.map((r) => ({ ...r, isFavorite: favorites.has(r.id) }));
}

/** A muscle's own id plus the ids of its subdivisions. */
async function muscleFamily(slug: string): Promise<string[]> {
  const db = await getDb();
  const [m] = await db.select({ id: muscles.id }).from(muscles).where(eq(muscles.slug, slug));
  if (!m) return [];
  const children = await db.select({ id: muscles.id }).from(muscles).where(eq(muscles.parentId, m.id));
  return [m.id, ...children.map((c) => c.id)];
}

export async function listExercises(filters: ExerciseFilters, userId: string | null): Promise<ExerciseCard[]> {
  const db = await getDb();
  const where: (SQL | undefined)[] = [];
  if (filters.q) where.push(or(ilike(exercises.name, likePattern(filters.q)), ilike(exercises.description, likePattern(filters.q))));
  if (filters.category) where.push(eq(exercises.categorySlug, filters.category));
  if (filters.equipment) where.push(eq(exercises.equipmentSlug, filters.equipment));
  if (filters.kind) where.push(eq(equipment.kind, filters.kind));
  if (filters.difficulty) where.push(eq(exercises.difficulty, filters.difficulty as Difficulty));
  if (filters.type) where.push(eq(exercises.exerciseType, filters.type));
  if (filters.mechanics) where.push(eq(exercises.mechanics, filters.mechanics));
  if (filters.goal) where.push(sql`${exercises.goals} @> ${JSON.stringify([filters.goal])}::jsonb`);
  if (filters.muscle) {
    const ids = await muscleFamily(filters.muscle);
    if (ids.length === 0) return [];
    where.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(exerciseMuscles)
          .where(and(eq(exerciseMuscles.exerciseId, exercises.id), inArray(exerciseMuscles.muscleId, ids))),
      ),
    );
  }
  if (filters.favorites) {
    if (!userId) return [];
    where.push(inArray(exercises.id, db.select({ id: exerciseFavorites.exerciseId }).from(exerciseFavorites).where(eq(exerciseFavorites.userId, userId))));
  }
  return cards(and(...where), userId);
}

export async function getExercise(slug: string, opts: { includeDrafts?: boolean } = {}) {
  const db = await getDb();
  const [row] = await db
    .select({ exercise: exercises, equipment, category: muscleCategories })
    .from(exercises)
    .innerJoin(equipment, eq(equipment.slug, exercises.equipmentSlug))
    .innerJoin(muscleCategories, eq(muscleCategories.slug, exercises.categorySlug))
    .where(eq(exercises.slug, slug));
  if (!row || (row.exercise.status !== "published" && !opts.includeDrafts)) return null;

  const trained = await db
    .select({ id: muscles.id, slug: muscles.slug, name: muscles.name, role: exerciseMuscles.role })
    .from(exerciseMuscles)
    .innerJoin(muscles, eq(muscles.id, exerciseMuscles.muscleId))
    .where(eq(exerciseMuscles.exerciseId, row.exercise.id))
    .orderBy(asc(muscles.sortOrder));
  const related = await db
    .select({ id: exercises.id, slug: exercises.slug, name: exercises.name, difficulty: exercises.difficulty, status: exercises.status, kind: exerciseRelations.kind })
    .from(exerciseRelations)
    .innerJoin(exercises, eq(exercises.id, exerciseRelations.relatedExerciseId))
    .where(eq(exerciseRelations.exerciseId, row.exercise.id))
    .orderBy(asc(exercises.name));
  const visible = opts.includeDrafts ? related : related.filter((r) => r.status === "published");

  return {
    ...row.exercise,
    equipment: row.equipment,
    category: row.category,
    primaryMuscle: trained.find((m) => m.role === "primary") ?? null,
    secondaryMuscles: trained.filter((m) => m.role === "secondary"),
    easier: visible.filter((r) => r.kind === "easier"),
    harder: visible.filter((r) => r.kind === "harder"),
    alternatives: visible.filter((r) => r.kind === "alternative"),
  };
}
export type ExerciseDetail = NonNullable<Awaited<ReturnType<typeof getExercise>>>;

/** Other published exercises with the same primary muscle. */
export async function relatedExercises(exercise: ExerciseDetail, userId: string | null): Promise<ExerciseCard[]> {
  if (!exercise.primaryMuscle) return [];
  const db = await getDb();
  const sameMuscle = db
    .select({ id: exerciseMuscles.exerciseId })
    .from(exerciseMuscles)
    .where(and(eq(exerciseMuscles.muscleId, exercise.primaryMuscle.id), eq(exerciseMuscles.role, "primary")));
  return cards(and(inArray(exercises.id, sameMuscle), ne(exercises.id, exercise.id)), userId, [asc(exercises.name)], 6);
}

export async function compareExercises(slugs: string[]): Promise<ExerciseDetail[]> {
  const unique = [...new Set(slugs.map((s) => s.trim()).filter(Boolean))].slice(0, 4);
  const found = await Promise.all(unique.map((s) => getExercise(s)));
  return found.filter((e): e is ExerciseDetail => e !== null);
}

/* ---------- Per-user: favorites and history ---------- */

async function publishedId(exerciseId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(exerciseId)) return null;
  const db = await getDb();
  const [row] = await db.select({ id: exercises.id }).from(exercises).where(and(eq(exercises.id, exerciseId), eq(exercises.status, "published")));
  return row?.id ?? null;
}

/** Adds or removes a favorite. Returns the new state. */
export async function toggleFavorite(userId: string, exerciseId: string): Promise<boolean> {
  const id = await publishedId(exerciseId);
  if (!id) return false;
  const db = await getDb();
  const removed = await db
    .delete(exerciseFavorites)
    .where(and(eq(exerciseFavorites.userId, userId), eq(exerciseFavorites.exerciseId, id)))
    .returning({ id: exerciseFavorites.exerciseId });
  if (removed.length) return false;
  await db.insert(exerciseFavorites).values({ userId, exerciseId: id }).onConflictDoNothing();
  return true;
}

export async function isFavorite(userId: string, exerciseId: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db
    .select({ id: exerciseFavorites.exerciseId })
    .from(exerciseFavorites)
    .where(and(eq(exerciseFavorites.userId, userId), eq(exerciseFavorites.exerciseId, exerciseId)));
  return Boolean(row);
}

export async function recordView(userId: string, exerciseId: string): Promise<void> {
  const db = await getDb();
  await db
    .insert(exerciseViews)
    .values({ userId, exerciseId })
    .onConflictDoUpdate({ target: [exerciseViews.userId, exerciseViews.exerciseId], set: { viewedAt: new Date() } });
}

export async function recentlyViewed(userId: string, limit = 6): Promise<ExerciseCard[]> {
  const db = await getDb();
  const views = await db
    .select({ id: exerciseViews.exerciseId })
    .from(exerciseViews)
    .where(eq(exerciseViews.userId, userId))
    .orderBy(desc(exerciseViews.viewedAt))
    .limit(limit);
  if (views.length === 0) return [];
  const order = new Map(views.map((v, i) => [v.id, i]));
  const found = await cards(inArray(exercises.id, [...order.keys()]), userId);
  return found.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
}

/**
 * Simple, explainable suggestions: one exercise per category that is not above
 * the user's experience level. Compound movements are preferred (arms only has
 * isolation movements), then ones that match the user's goal.
 */
export async function recommendedExercises(userId: string): Promise<{ items: ExerciseCard[]; reason: string }> {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const level = profile?.experience ?? "beginner";
  const allowed = DIFFICULTIES.slice(0, DIFFICULTIES.indexOf(level) + 1);
  const goal = profile?.goal ?? null;
  const pool = await cards(inArray(exercises.difficulty, [...allowed]), userId, [
    desc(sql`(${exercises.mechanics} = 'compound')::int`),
    ...(goal ? [desc(sql`(${exercises.goals} @> ${JSON.stringify([goal])}::jsonb)::int`)] : []),
    desc(sql`array_position(array['beginner','intermediate','advanced'], ${exercises.difficulty}::text)`),
    asc(exercises.name),
  ]);
  const items: ExerciseCard[] = [];
  for (const category of CATEGORY_SLUGS) {
    const pick = pool.find((c) => c.categorySlug === category);
    if (pick) items.push(pick);
  }
  const reason = profile?.experience
    ? `One exercise per muscle category, suited to ${level} level${goal ? " and your goal" : ""}. Compound movements come first.`
    : "One beginner-friendly exercise per muscle category. Set your experience in your profile for better suggestions.";
  return { items, reason };
}

/* ---------- Anatomy ---------- */

export type MuscleNode = { id: string; slug: string; name: string; categorySlug: string; parentId: string | null; location: string; children: MuscleNode[] };

export async function getAnatomy() {
  const db = await getDb();
  const [categories, all, counts] = await Promise.all([
    db.select().from(muscleCategories).orderBy(asc(muscleCategories.sortOrder)),
    db
      .select({ id: muscles.id, slug: muscles.slug, name: muscles.name, categorySlug: muscles.categorySlug, parentId: muscles.parentId, location: muscles.location })
      .from(muscles)
      .orderBy(asc(muscles.sortOrder), asc(muscles.name)),
    db
      .select({ categorySlug: exercises.categorySlug, n: sql<number>`count(*)::int` })
      .from(exercises)
      .where(eq(exercises.status, "published"))
      .groupBy(exercises.categorySlug),
  ]);
  const nodes = new Map<string, MuscleNode>(all.map((m) => [m.id, { ...m, children: [] }]));
  const roots: MuscleNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return categories.map((c) => ({
    ...c,
    slug: c.slug as CategorySlug,
    exerciseCount: counts.find((x) => x.categorySlug === c.slug)?.n ?? 0,
    muscles: roots.filter((m) => m.categorySlug === c.slug),
  }));
}

export async function getMuscle(slug: string, userId: string | null) {
  const db = await getDb();
  const [row] = await db
    .select({ muscle: muscles, category: muscleCategories })
    .from(muscles)
    .innerJoin(muscleCategories, eq(muscleCategories.slug, muscles.categorySlug))
    .where(eq(muscles.slug, slug));
  if (!row) return null;
  const [parent, children] = await Promise.all([
    row.muscle.parentId ? db.select({ slug: muscles.slug, name: muscles.name }).from(muscles).where(eq(muscles.id, row.muscle.parentId)) : Promise.resolve([]),
    db
      .select({ id: muscles.id, slug: muscles.slug, name: muscles.name, function: muscles.function })
      .from(muscles)
      .where(eq(muscles.parentId, row.muscle.id))
      .orderBy(asc(muscles.sortOrder)),
  ]);
  const family = [row.muscle.id, ...children.map((c) => c.id)];
  const by = (role: "primary" | "secondary") =>
    cards(
      inArray(
        exercises.id,
        db
          .select({ id: exerciseMuscles.exerciseId })
          .from(exerciseMuscles)
          .where(and(inArray(exerciseMuscles.muscleId, family), eq(exerciseMuscles.role, role))),
      ),
      userId,
    );
  const [primary, secondaryAll] = await Promise.all([by("primary"), by("secondary")]);
  const primaryIds = new Set(primary.map((p) => p.id));
  return {
    ...row.muscle,
    category: row.category,
    parent: parent[0] ?? null,
    children,
    primaryExercises: primary,
    secondaryExercises: secondaryAll.filter((e) => !primaryIds.has(e.id)),
  };
}

/* ---------- Facets and search ---------- */

export async function listEquipment() {
  const db = await getDb();
  return db.select().from(equipment).orderBy(asc(equipment.name));
}

export async function listMuscleOptions() {
  const db = await getDb();
  return db
    .select({ id: muscles.id, slug: muscles.slug, name: muscles.name, categorySlug: muscles.categorySlug, parentId: muscles.parentId })
    .from(muscles)
    .orderBy(asc(muscles.sortOrder), asc(muscles.name));
}

export async function searchLibrary(query: string, userId: string | null) {
  const q = query.trim();
  if (q.length < 2) return { exercises: [] as ExerciseCard[], muscles: [] as { slug: string; name: string; categorySlug: string; location: string }[], articles: [] as ArticleCard[] };
  const db = await getDb();
  const [foundExercises, foundMuscles, foundArticles] = await Promise.all([
    cards(or(ilike(exercises.name, likePattern(q)), ilike(exercises.description, likePattern(q))), userId, [asc(exercises.name)], 30),
    db
      .select({ slug: muscles.slug, name: muscles.name, categorySlug: muscles.categorySlug, location: muscles.location })
      .from(muscles)
      .where(or(ilike(muscles.name, likePattern(q)), ilike(muscles.function, likePattern(q))))
      .orderBy(asc(muscles.sortOrder))
      .limit(20),
    listArticles({ q }, userId, 10),
  ]);
  return { exercises: foundExercises, muscles: foundMuscles, articles: foundArticles };
}
