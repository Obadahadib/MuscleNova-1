/** Reading the research library. Members only ever see published articles. */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { RESEARCH_CATEGORIES, RESEARCH_TYPES } from "@/lib/research";
import { getDb, schema } from "@/server/db/client";
import type { ResearchArticle } from "@/server/db/schema";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";

const { researchArticles: articles, researchReferences: references, researchArticleExercises: articleExercises, researchBookmarks: bookmarks, exercises } = schema;

export type ArticleFilters = { q: string; category: string; muscle: string; type: string };

export function cleanArticleFilters(input: Record<string, string | string[] | undefined>): ArticleFilters {
  const one = (k: string) => (Array.isArray(input[k]) ? input[k][0] : input[k]) ?? "";
  const pick = (v: string, allowed: readonly string[]) => (allowed.includes(v) ? v : "");
  return { q: one("q").trim().slice(0, 80), category: pick(one("category"), RESEARCH_CATEGORIES), muscle: pick(one("muscle"), CATEGORY_SLUGS), type: pick(one("type"), RESEARCH_TYPES) };
}

export type ArticleCard = Pick<ResearchArticle, "id" | "slug" | "title" | "authors" | "journal" | "year" | "researchType" | "summary" | "categories" | "muscleCategories" | "reviewStatus" | "status"> & { bookmarked: boolean };

const card = {
  id: articles.id,
  slug: articles.slug,
  title: articles.title,
  authors: articles.authors,
  journal: articles.journal,
  year: articles.year,
  researchType: articles.researchType,
  summary: articles.summary,
  categories: articles.categories,
  muscleCategories: articles.muscleCategories,
  reviewStatus: articles.reviewStatus,
  status: articles.status,
};

async function bookmarkedIds(userId: string | null): Promise<Set<string>> {
  if (!userId) return new Set();
  const db = await getDb();
  return new Set((await db.select({ id: bookmarks.articleId }).from(bookmarks).where(eq(bookmarks.userId, userId))).map((b) => b.id));
}

/** Words are matched against the title, summary, authors, journal and tags; every word must appear somewhere. */
function wordConditions(q: string) {
  return q
    .toLowerCase()
    .replace(/[%_\\]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((w) => {
      const like = `%${w}%`;
      return sql`(lower(${articles.title}) like ${like} or lower(${articles.summary}) like ${like} or lower(${articles.journal}) like ${like} or lower(array_to_string(${articles.authors}, ' ')) like ${like} or lower(array_to_string(${articles.tags}, ' ')) like ${like})`;
    });
}

export async function listArticles(filters: Partial<ArticleFilters>, userId: string | null, limit = 100): Promise<ArticleCard[]> {
  const db = await getDb();
  const where = [eq(articles.status, "published"), ...wordConditions(filters.q ?? "")];
  if (filters.category) where.push(sql`${filters.category} = any(${articles.categories})`);
  if (filters.muscle) where.push(sql`${filters.muscle} = any(${articles.muscleCategories})`);
  if (filters.type) where.push(eq(articles.researchType, filters.type));
  const rows = await db.select(card).from(articles).where(and(...where)).orderBy(desc(articles.year), articles.title).limit(limit);
  const marked = await bookmarkedIds(userId);
  return rows.map((r) => ({ ...r, bookmarked: marked.has(r.id) }));
}

/** How many published articles each category holds, for the browse list. */
export async function categoryCounts(): Promise<Record<string, number>> {
  const db = await getDb();
  const rows = await db.select({ categories: articles.categories }).from(articles).where(eq(articles.status, "published"));
  const counts: Record<string, number> = {};
  for (const r of rows) for (const c of r.categories) counts[c] = (counts[c] ?? 0) + 1;
  return counts;
}

export async function getArticle(slug: string, userId: string | null, opts: { includeDrafts?: boolean } = {}) {
  const db = await getDb();
  const [article] = await db.select().from(articles).where(opts.includeDrafts ? eq(articles.slug, slug) : and(eq(articles.slug, slug), eq(articles.status, "published")));
  if (!article) return null;
  const refs = await db.select().from(references).where(eq(references.articleId, article.id)).orderBy(references.position);
  const linked = await db
    .select({ id: exercises.id, slug: exercises.slug, name: exercises.name, categorySlug: exercises.categorySlug, status: exercises.status })
    .from(articleExercises)
    .innerJoin(exercises, eq(exercises.id, articleExercises.exerciseId))
    .where(eq(articleExercises.articleId, article.id))
    .orderBy(exercises.name);
  // Related studies: published articles sharing the most categories, newest first among equals.
  const others = (await listArticles({}, userId)).filter((a) => a.id !== article.id);
  const overlap = (a: ArticleCard) => a.categories.filter((c) => article.categories.includes(c)).length;
  const related = others
    .filter((a) => overlap(a) > 0)
    .sort((a, b) => overlap(b) - overlap(a) || (b.year ?? 0) - (a.year ?? 0))
    .slice(0, 4);
  const bookmarked = userId ? (await bookmarkedIds(userId)).has(article.id) : false;
  return { ...article, references: refs, exercises: opts.includeDrafts ? linked : linked.filter((e) => e.status === "published"), related, bookmarked };
}
export type ArticleDetail = NonNullable<Awaited<ReturnType<typeof getArticle>>>;

/** Adds or removes a bookmark; returns the new state, or null if the article is not available. */
export async function toggleBookmark(userId: string, articleId: string): Promise<boolean | null> {
  if (!z.uuid().safeParse(articleId).success) return null;
  const db = await getDb();
  const [article] = await db.select({ id: articles.id }).from(articles).where(and(eq(articles.id, articleId), eq(articles.status, "published")));
  if (!article) return null;
  const removed = await db.delete(bookmarks).where(and(eq(bookmarks.userId, userId), eq(bookmarks.articleId, articleId))).returning({ id: bookmarks.articleId });
  if (removed.length) return false;
  await db.insert(bookmarks).values({ userId, articleId });
  return true;
}

export async function listBookmarks(userId: string): Promise<ArticleCard[]> {
  const db = await getDb();
  const rows = await db
    .select(card)
    .from(bookmarks)
    .innerJoin(articles, eq(articles.id, bookmarks.articleId))
    .where(and(eq(bookmarks.userId, userId), eq(articles.status, "published")))
    .orderBy(desc(bookmarks.createdAt));
  return rows.map((r) => ({ ...r, bookmarked: true }));
}

/** A member's bookmarks for their data export: what they saved and when. */
export async function exportResearchData(userId: string) {
  const db = await getDb();
  const rows = await db
    .select({ title: articles.title, doi: articles.doi, slug: articles.slug, bookmarkedAt: bookmarks.createdAt })
    .from(bookmarks)
    .innerJoin(articles, eq(articles.id, bookmarks.articleId))
    .where(and(eq(bookmarks.userId, userId), eq(articles.status, "published")))
    .orderBy(desc(bookmarks.createdAt));
  return { bookmarks: rows };
}

/** Published articles tagged with one of the five muscle categories, newest first. */
export async function articlesForMuscleCategory(categorySlug: string, limit = 4): Promise<ArticleCard[]> {
  return listArticles({ muscle: categorySlug }, null, limit);
}

/** Published articles an administrator has linked to an exercise. */
export async function articlesForExercise(exerciseId: string): Promise<ArticleCard[]> {
  const db = await getDb();
  const ids = (await db.select({ id: articleExercises.articleId }).from(articleExercises).where(eq(articleExercises.exerciseId, exerciseId))).map((r) => r.id);
  if (ids.length === 0) return [];
  const rows = await db.select(card).from(articles).where(and(inArray(articles.id, ids), eq(articles.status, "published"))).orderBy(desc(articles.year));
  return rows.map((r) => ({ ...r, bookmarked: false }));
}

export async function publishedArticleCount(): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(articles).where(eq(articles.status, "published"));
  return row.n;
}
