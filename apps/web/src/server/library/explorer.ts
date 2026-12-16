/** Everything the 3D anatomy explorer shows about each muscle, gathered in one read. */
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { listArticles } from "@/server/research/service";
import { CATEGORY_SLUGS, type CategorySlug } from "./taxonomy";

export type ExplorerLink = { slug: string; name: string };
export type ExplorerArticle = { slug: string; title: string; journal: string; year: number | null; researchType: string };
export type ExplorerMuscle = {
  slug: string;
  name: string;
  categorySlug: CategorySlug;
  parent: ExplorerLink | null;
  children: ExplorerLink[];
  location: string;
  function: string;
  trainingNotes: string;
  /** Published exercises that train this muscle (or, for a group, any of its parts), main movers first. */
  exercises: ExplorerLink[];
};
export type ExplorerData = {
  categories: { slug: CategorySlug; name: string }[];
  muscles: ExplorerMuscle[];
  /** Research tagged with each muscle group. */
  research: Record<string, ExplorerArticle[]>;
  /** Research on training in general, shown when a group has none of its own. */
  generalResearch: ExplorerArticle[];
};

export async function getExplorerData(): Promise<ExplorerData> {
  const db = await getDb();
  const { muscles, muscleCategories, exercises, exerciseMuscles } = schema;
  const [categories, rows, links, articles] = await Promise.all([
    db.select({ slug: muscleCategories.slug, name: muscleCategories.name }).from(muscleCategories).orderBy(asc(muscleCategories.sortOrder)),
    db.select().from(muscles).orderBy(asc(muscles.sortOrder), asc(muscles.name)),
    db
      .select({ muscleId: exerciseMuscles.muscleId, role: exerciseMuscles.role, slug: exercises.slug, name: exercises.name })
      .from(exerciseMuscles)
      .innerJoin(exercises, eq(exercises.id, exerciseMuscles.exerciseId))
      .where(eq(exercises.status, "published"))
      .orderBy(asc(exercises.name)),
    listArticles({}, null, 200),
  ]);

  const byId = new Map(rows.map((m) => [m.id, m]));
  const view: ExplorerMuscle[] = rows.map((m) => {
    const children = rows.filter((c) => c.parentId === m.id);
    const ids = new Set([m.id, ...children.map((c) => c.id)]);
    const own = links.filter((l) => ids.has(l.muscleId)).sort((a, b) => (a.role === b.role ? 0 : a.role === "primary" ? -1 : 1));
    const seen = new Set<string>();
    const picked: ExplorerLink[] = [];
    for (const l of own) {
      if (seen.has(l.slug)) continue;
      seen.add(l.slug);
      picked.push({ slug: l.slug, name: l.name });
      if (picked.length === 5) break;
    }
    const parent = m.parentId ? byId.get(m.parentId) : undefined;
    return {
      slug: m.slug,
      name: m.name,
      categorySlug: m.categorySlug as CategorySlug,
      parent: parent ? { slug: parent.slug, name: parent.name } : null,
      children: children.map((c) => ({ slug: c.slug, name: c.name })),
      location: m.location,
      function: m.function,
      trainingNotes: m.trainingNotes,
      exercises: picked,
    };
  });

  const brief = (a: (typeof articles)[number]): ExplorerArticle => ({ slug: a.slug, title: a.title, journal: a.journal, year: a.year, researchType: a.researchType });
  const research: Record<string, ExplorerArticle[]> = {};
  for (const c of CATEGORY_SLUGS) research[c] = articles.filter((a) => a.muscleCategories.includes(c)).slice(0, 3).map(brief);
  const generalResearch = articles.filter((a) => a.muscleCategories.length === 0 && a.categories.includes("hypertrophy") && a.researchType === "meta_analysis").slice(0, 3).map(brief);

  return { categories: categories.map((c) => ({ slug: c.slug as CategorySlug, name: c.name })), muscles: view, research, generalResearch };
}
