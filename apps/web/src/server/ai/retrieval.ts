/**
 * Knowledge retrieval. Each coach reads only its own category of the
 * MuscleNova library plus its knowledge notes (and the notes shared by all
 * coaches), limited by that coach's retrieval settings. The same result
 * feeds the demo answers and, when live AI is enabled, the model's context.
 */
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { Coach } from "../db/schema";
import type { NamedItem, RouteResult } from "./routing";
import { normalise } from "./safety";

export type KnowledgeMuscle = { slug: string; name: string; location: string; function: string; movements: string[]; trainingNotes: string; commonMistakes: string[]; isGroup: boolean };
export type KnowledgeExercise = {
  slug: string;
  name: string;
  description: string;
  difficulty: string;
  mechanics: string;
  equipment: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  startingPosition: string;
  execution: string[];
  breathing: string;
  recommendedSets: string;
  recommendedReps: string;
  restInterval: string;
  commonMistakes: string[];
  safety: string[];
};
export type KnowledgeNote = { title: string; content: string };
export type KnowledgeArticle = { slug: string; title: string; journal: string; year: number | null; researchType: string; summary: string; keyFindings: string[] };
export type Knowledge = {
  /** Muscles the question mentions (this coach's category only). */
  muscles: KnowledgeMuscle[];
  /** Exercises the question names in full. */
  namedExercises: KnowledgeExercise[];
  /** The closest library exercise when the question uses a short name, such as "bench press". */
  relatedExercises: KnowledgeExercise[];
  /** Other exercises from this coach's category, easiest first, for recommendations. */
  categoryExercises: KnowledgeExercise[];
  notes: KnowledgeNote[];
  /** Published research articles whose title, tags or topics match the question. */
  articles: KnowledgeArticle[];
  /** A few articles for this coach's muscle group or on general training, for when the member asks for research without naming a topic. */
  areaArticles: KnowledgeArticle[];
};

/** Words too common in study titles, or in questions about research, to tell articles apart. */
const ARTICLE_STOP = new Set(
  "the and for with what does how any are there about research study studie article evidence science paper say show tell can you should training muscle exercise resistance effect review analysi meta systematic have has from your into that this best good much many more most".split(" "),
);

/** Everyday words mapped to the anatomical names used in the library. Keys are singular. */
const ALIASES: Record<string, string> = {
  delt: "deltoid", pec: "pectoralis", chest: "pectoralis", lat: "latissimus", trap: "trapezius", quad: "quadriceps", glute: "gluteus",
  calf: "gastrocnemius", calve: "gastrocnemius", rear: "posterior", front: "anterior", side: "lateral",
};
/** Words in an exercise name that describe equipment or posture rather than the movement. */
const GENERIC = new Set(["barbell", "dumbbell", "cable", "machine", "bar", "seated", "standing", "lying", "incline", "single", "arm", "bent", "over", "conventional", "knee", "overhead"]);

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

function tokens(text: string): string[] {
  return normalise(text).trim().split(" ").filter((w) => w.length > 2).map((w) => singular(ALIASES[singular(w)] ?? w));
}

/** Names and categories of everything published, used by routing. */
export async function libraryIndex(): Promise<{ muscles: NamedItem[]; exercises: NamedItem[] }> {
  const db = await getDb();
  const [muscles, exercises] = await Promise.all([
    db.select({ slug: schema.muscles.slug, name: schema.muscles.name, categorySlug: schema.muscles.categorySlug }).from(schema.muscles),
    db.select({ slug: schema.exercises.slug, name: schema.exercises.name, categorySlug: schema.exercises.categorySlug }).from(schema.exercises).where(eq(schema.exercises.status, "published")),
  ]);
  return { muscles, exercises };
}

export async function retrieveKnowledge(coach: Coach, question: string, route: RouteResult): Promise<Knowledge> {
  const db = await getDb();
  const limits = coach.retrieval;
  const [muscleRows, exerciseRows, links, equipment, noteRows, articleRows] = await Promise.all([
    db.select().from(schema.muscles).where(eq(schema.muscles.categorySlug, coach.slug)).orderBy(asc(schema.muscles.sortOrder)),
    db.select().from(schema.exercises).where(and(eq(schema.exercises.categorySlug, coach.slug), eq(schema.exercises.status, "published"))).orderBy(asc(schema.exercises.name)),
    db.select({ exerciseId: schema.exerciseMuscles.exerciseId, role: schema.exerciseMuscles.role, name: schema.muscles.name }).from(schema.exerciseMuscles).innerJoin(schema.muscles, eq(schema.muscles.id, schema.exerciseMuscles.muscleId)),
    db.select().from(schema.equipment),
    db.select().from(schema.coachKnowledge).where(and(eq(schema.coachKnowledge.enabled, true), or(eq(schema.coachKnowledge.coachSlug, coach.slug), isNull(schema.coachKnowledge.coachSlug)))),
    db.select().from(schema.researchArticles).where(eq(schema.researchArticles.status, "published")).orderBy(desc(schema.researchArticles.year)),
  ]);

  const words = new Set(tokens(question));
  const namedMuscleSlugs = new Set(route.muscles.map((m) => m.slug));
  const parentIds = new Set(muscleRows.map((m) => m.parentId).filter(Boolean));
  const muscles = muscleRows
    .map((m) => {
      const own = tokens(`${m.name} ${m.slug}`);
      const overlap = own.filter((w) => words.has(w)).length;
      return { m, score: (namedMuscleSlugs.has(m.slug) ? 10 : 0) + overlap + (overlap > 0 && !m.parentId ? 0.5 : 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.maxMuscles)
    .map(({ m }) => ({ slug: m.slug, name: m.name, location: m.location, function: m.function, movements: m.movements, trainingNotes: m.trainingNotes, commonMistakes: m.commonMistakes, isGroup: parentIds.has(m.id) }));

  const equipmentName = new Map(equipment.map((e) => [e.slug, e.name]));
  const toExercise = (e: (typeof exerciseRows)[number]): KnowledgeExercise => ({
    slug: e.slug,
    name: e.name,
    description: e.description,
    difficulty: e.difficulty,
    mechanics: e.mechanics,
    equipment: equipmentName.get(e.equipmentSlug) ?? e.equipmentSlug,
    primaryMuscle: links.find((l) => l.exerciseId === e.id && l.role === "primary")?.name ?? "",
    secondaryMuscles: links.filter((l) => l.exerciseId === e.id && l.role === "secondary").map((l) => l.name),
    startingPosition: e.startingPosition,
    execution: e.execution,
    breathing: e.breathing,
    recommendedSets: e.recommendedSets,
    recommendedReps: e.recommendedReps,
    restInterval: e.restInterval,
    commonMistakes: e.commonMistakes,
    safety: e.safety,
  });
  const namedSlugs = route.exercises.filter((e) => e.categorySlug === coach.slug).map((e) => e.slug);
  const namedExercises = namedSlugs.flatMap((slug) => exerciseRows.filter((e) => e.slug === slug)).slice(0, limits.maxExercises).map(toExercise);
  const relatedExercises = exerciseRows
    .filter((e) => !namedSlugs.includes(e.slug))
    .map((e) => {
      const core = tokens(e.name).filter((w) => !GENERIC.has(w));
      return { e, core: core.length, hit: core.length > 0 && core.every((w) => words.has(w)) };
    })
    .filter((x) => x.hit)
    .sort((a, b) => b.core - a.core || a.e.name.length - b.e.name.length)
    .slice(0, 1)
    .map(({ e }) => toExercise(e));
  const order = ["beginner", "intermediate", "advanced"];
  const categoryExercises = exerciseRows
    .filter((e) => !namedSlugs.includes(e.slug))
    .sort((a, b) => order.indexOf(a.difficulty) - order.indexOf(b.difficulty) || (a.mechanics === b.mechanics ? 0 : a.mechanics === "compound" ? -1 : 1))
    .map(toExercise);

  const text = normalise(question);
  const notes = noteRows
    .map((n) => ({ n, score: n.keywords.filter((k) => text.includes(normalise(k))).length + (n.coachSlug ? 0.5 : 0) }))
    .filter((x) => x.score >= 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.maxNotes)
    .map(({ n }) => ({ title: n.title, content: n.content }));

  const toArticle = (a: (typeof articleRows)[number]): KnowledgeArticle => ({ slug: a.slug, title: a.title, journal: a.journal, year: a.year, researchType: a.researchType, summary: a.summary, keyFindings: a.keyFindings });
  const topicWords = new Set([...words].filter((w) => !ARTICLE_STOP.has(w)));
  const articles = articleRows
    .map((a) => {
      const own = new Set(tokens(`${a.title} ${a.tags.join(" ")} ${a.categories.join(" ").replace(/-/g, " ")}`));
      return { a, score: [...topicWords].filter((w) => own.has(w)).length + (a.muscleCategories.includes(coach.slug) ? 0.5 : 0) };
    })
    .filter((x) => x.score >= 1)
    .sort((x, y) => y.score - x.score)
    .slice(0, 3)
    .map(({ a }) => toArticle(a));
  const forArea = articleRows.filter((a) => a.muscleCategories.includes(coach.slug));
  const general = articleRows.filter((a) => a.muscleCategories.length === 0 && a.categories.includes("hypertrophy") && a.researchType === "meta_analysis");
  const areaArticles = [...forArea, ...general].slice(0, 3).map(toArticle);

  return { muscles, namedExercises, relatedExercises, categoryExercises, notes, articles, areaArticles };
}
