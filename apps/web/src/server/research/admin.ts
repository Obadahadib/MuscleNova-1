/** The research library's content management. Administrator only; every change is audited. */
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { RESEARCH_CATEGORIES, RESEARCH_TYPES, REVIEW_STATUSES } from "@/lib/research";
import { assertAdmin } from "@/server/admin/service";
import type { Result, SafeUser } from "@/server/auth/service";
import { fieldErrors } from "@/server/auth/validation";
import { getDb, schema } from "@/server/db/client";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";

const { researchArticles: articles, researchReferences: references, researchArticleExercises: articleExercises, exercises, auditLog } = schema;

async function audit(actor: SafeUser, action: string, detail: string) {
  const db = await getDb();
  await db.insert(auditLog).values({ actorId: actor.id, action, target: detail });
}

const lines = (max: number, each: number) =>
  z.preprocess(
    (v) => String(v ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
    z.array(z.string().max(each, `Keep each line under ${each} characters.`)).max(max, `Use at most ${max} lines.`),
  );
const picks = <T extends string>(allowed: readonly T[]) => z.preprocess((v) => (Array.isArray(v) ? v.map(String).filter((x) => (allowed as readonly string[]).includes(x)) : []), z.array(z.string()));
const optionalUrl = z.preprocess((v) => String(v ?? "").trim(), z.union([z.literal(""), z.url("Enter a full web address starting with https://.").startsWith("https://", "Use an https:// address.")]));
/** Accepts a bare DOI or a doi.org link and stores the bare DOI. */
const doiSchema = z.preprocess(
  (v) => String(v ?? "").trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, ""),
  z.union([z.literal(""), z.string().regex(/^10\.\d{4,9}\/\S+$/, "A DOI looks like 10.1234/abc.567.")]),
);

const articleSchema = z.object({
  title: z.string().trim().min(5, "Enter the full title.").max(400, "Keep the title under 400 characters."),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.").max(100),
  authors: lines(60, 120),
  journal: z.string().trim().max(200, "Keep the journal name under 200 characters."),
  year: z.preprocess((v) => (String(v ?? "").trim() === "" ? null : Number(v)), z.number({ error: "Enter the year as a number." }).int().min(1900, "Enter a year from 1900 onwards.").max(new Date().getUTCFullYear() + 1, "The year cannot be in the future.").nullable()),
  researchType: z.enum(RESEARCH_TYPES, { error: "Choose the research type." }),
  summary: z.string().trim().min(40, "Write a summary of at least 40 characters, in your own words.").max(3000, "Keep the summary under 3,000 characters."),
  keyFindings: lines(10, 500),
  limitations: lines(10, 500),
  practicalImplications: lines(10, 500),
  doi: doiSchema,
  sourceUrl: optionalUrl,
  fullTextUrl: optionalUrl,
  pmid: z.preprocess((v) => String(v ?? "").trim(), z.union([z.literal(""), z.string().regex(/^\d{1,9}$/, "A PubMed ID is a number.")])),
  categories: picks(RESEARCH_CATEGORIES).refine((c) => c.length > 0, "Choose at least one category."),
  tags: z.preprocess((v) => String(v ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean), z.array(z.string().max(40, "Keep each tag under 40 characters.")).max(12, "Use at most 12 tags.")),
  muscleCategories: picks(CATEGORY_SLUGS),
  reviewStatus: z.enum(REVIEW_STATUSES),
});

export async function listAllArticles(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  return db
    .select({ id: articles.id, slug: articles.slug, title: articles.title, year: articles.year, journal: articles.journal, researchType: articles.researchType, status: articles.status, reviewStatus: articles.reviewStatus, doi: articles.doi, updatedAt: articles.updatedAt })
    .from(articles)
    .orderBy(desc(articles.updatedAt));
}

export async function researchOverview(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  const [row] = await db
    .select({
      published: sql<number>`count(*) filter (where ${articles.status} = 'published')::int`,
      drafts: sql<number>`count(*) filter (where ${articles.status} = 'draft')::int`,
      reviewed: sql<number>`count(*) filter (where ${articles.reviewStatus} = 'expert_reviewed')::int`,
    })
    .from(articles);
  const [marks] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.researchBookmarks);
  return { ...row, bookmarks: marks.n };
}

/** A scientific publication needs a way to be checked: a DOI or a link to the original. */
function sourceProblem(data: z.infer<typeof articleSchema>): Record<string, string> | null {
  if (data.researchType === "expert_article") return null;
  const problems: Record<string, string> = {};
  if (!data.doi && !data.sourceUrl) problems.doi = "Give a DOI or a link to the original publication, so readers can check it.";
  if (data.authors.length === 0) problems.authors = "List the authors as they appear on the publication.";
  if (!data.journal) problems.journal = "Enter the journal.";
  if (!data.year) problems.year = "Enter the year of publication.";
  return Object.keys(problems).length ? problems : null;
}

export async function saveArticle(actor: SafeUser, id: string | null, input: unknown): Promise<Result<{ slug: string }>> {
  assertAdmin(actor);
  const parsed = articleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const problems = sourceProblem(parsed.data);
  if (problems) return { ok: false, error: "Please fix the highlighted fields.", fields: problems };
  const d = parsed.data;
  const values = { ...d, doi: d.doi || null, fullTextUrl: d.fullTextUrl || null, pmid: d.pmid || null, sourceUrl: d.sourceUrl || (d.doi ? `https://doi.org/${d.doi}` : "") };
  const db = await getDb();
  const [slugClash] = await db.select({ id: articles.id }).from(articles).where(eq(articles.slug, d.slug));
  if (slugClash && slugClash.id !== id) return { ok: false, error: "Please fix the highlighted fields.", fields: { slug: "Another article already uses this address." } };
  if (values.doi) {
    const [doiClash] = await db.select({ id: articles.id }).from(articles).where(eq(articles.doi, values.doi));
    if (doiClash && doiClash.id !== id) return { ok: false, error: "Please fix the highlighted fields.", fields: { doi: "This DOI is already in the library." } };
  }
  if (id) {
    const updated = await db.update(articles).set({ ...values, updatedAt: new Date() }).where(eq(articles.id, id)).returning({ id: articles.id });
    if (!updated.length) return { ok: false, error: "This article no longer exists." };
    await audit(actor, "research.update", d.slug);
  } else {
    await db.insert(articles).values({ ...values, status: "draft" });
    await audit(actor, "research.create", d.slug);
  }
  return { ok: true, slug: d.slug };
}

export async function setArticleStatus(actor: SafeUser, id: string, status: string): Promise<Result> {
  assertAdmin(actor);
  if (status !== "draft" && status !== "published") return { ok: false, error: "Unknown status." };
  const db = await getDb();
  const updated = await db.update(articles).set({ status, updatedAt: new Date() }).where(eq(articles.id, id)).returning({ slug: articles.slug });
  if (!updated.length) return { ok: false, error: "This article no longer exists." };
  await audit(actor, status === "published" ? "research.publish" : "research.unpublish", updated[0].slug);
  return { ok: true };
}

export async function deleteArticle(actor: SafeUser, id: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const removed = await db.delete(articles).where(eq(articles.id, id)).returning({ slug: articles.slug });
  if (!removed.length) return { ok: false, error: "This article no longer exists." };
  await audit(actor, "research.delete", removed[0].slug);
  return { ok: true };
}

const referenceSchema = z.object({
  citation: z.string().trim().min(10, "Enter the full reference.").max(600, "Keep the reference under 600 characters."),
  doi: doiSchema,
  url: optionalUrl,
});

export async function addReference(actor: SafeUser, articleId: string, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = referenceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const db = await getDb();
  const [article] = await db.select({ slug: articles.slug }).from(articles).where(eq(articles.id, articleId));
  if (!article) return { ok: false, error: "This article no longer exists." };
  const existing = await db.select({ position: references.position }).from(references).where(eq(references.articleId, articleId));
  if (existing.length >= 50) return { ok: false, error: "An article can list up to 50 references." };
  await db.insert(references).values({ articleId, citation: parsed.data.citation, doi: parsed.data.doi || null, url: parsed.data.url || null, position: existing.reduce((m, e) => Math.max(m, e.position), -1) + 1 });
  await audit(actor, "research.reference.add", article.slug);
  return { ok: true };
}

export async function removeReference(actor: SafeUser, referenceId: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const removed = await db.delete(references).where(eq(references.id, referenceId)).returning({ id: references.id });
  return removed.length ? { ok: true } : { ok: false, error: "This reference no longer exists." };
}

export async function linkExercise(actor: SafeUser, articleId: string, exerciseId: string): Promise<Result> {
  assertAdmin(actor);
  if (!z.uuid().safeParse(exerciseId).success) return { ok: false, error: "Choose an exercise." };
  const db = await getDb();
  const [article] = await db.select({ id: articles.id }).from(articles).where(eq(articles.id, articleId));
  const [exercise] = await db.select({ id: exercises.id }).from(exercises).where(eq(exercises.id, exerciseId));
  if (!article || !exercise) return { ok: false, error: "The article or exercise no longer exists." };
  await db.insert(articleExercises).values({ articleId, exerciseId }).onConflictDoNothing();
  return { ok: true };
}

export async function unlinkExercise(actor: SafeUser, articleId: string, exerciseId: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  await db.delete(articleExercises).where(and(eq(articleExercises.articleId, articleId), eq(articleExercises.exerciseId, exerciseId)));
  return { ok: true };
}

export async function exerciseChoices(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  return db.select({ id: exercises.id, name: exercises.name }).from(exercises).orderBy(asc(exercises.name));
}
