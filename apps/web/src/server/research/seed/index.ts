/**
 * Adds the starter research library and supplement guide. Add-only: rows that already
 * exist (matched by DOI or slug) are never overwritten, so administrator edits survive.
 */
import { eq } from "drizzle-orm";
import { doiUrl } from "@/lib/research";
import { schema, type Db } from "@/server/db/client";
import bibliography from "./bibliography.json";
import { seedArticles } from "./articles";
import { seedSupplements } from "./supplements";

type BibRecord = { title: string; authors: string[]; journal: string; year: number; pmid: string; pmc: string | null };
const records = bibliography as Record<string, BibRecord>;

export async function researchIsEmpty(db: Db): Promise<boolean> {
  const [row] = await db.select({ id: schema.researchArticles.id }).from(schema.researchArticles).limit(1);
  return !row;
}

export async function seedResearch(db: Db): Promise<{ articles: number; supplements: number }> {
  const exerciseIds = new Map((await db.select({ id: schema.exercises.id, slug: schema.exercises.slug }).from(schema.exercises)).map((e) => [e.slug, e.id]));
  let articles = 0;
  for (const a of seedArticles) {
    const bib = records[a.doi];
    // A study without a verified bibliographic record is never published.
    if (!bib) throw new Error(`No verified bibliographic record for ${a.doi}`);
    const [present] = await db.select({ id: schema.researchArticles.id }).from(schema.researchArticles).where(eq(schema.researchArticles.doi, a.doi));
    if (present) continue;
    const [row] = await db
      .insert(schema.researchArticles)
      .values({
        slug: a.slug,
        title: bib.title,
        authors: bib.authors.length ? bib.authors : a.corporateAuthor ? [a.corporateAuthor] : [],
        journal: bib.journal,
        year: bib.year,
        researchType: a.researchType,
        summary: a.summary,
        keyFindings: a.keyFindings,
        limitations: a.limitations,
        practicalImplications: a.practicalImplications,
        doi: a.doi,
        sourceUrl: doiUrl(a.doi),
        fullTextUrl: bib.pmc ? `https://pmc.ncbi.nlm.nih.gov/articles/${bib.pmc}/` : null,
        pmid: bib.pmid,
        categories: a.categories,
        tags: a.tags,
        muscleCategories: a.muscleCategories ?? [],
        reviewStatus: "ai_drafted",
        status: "published",
      })
      .onConflictDoNothing()
      .returning({ id: schema.researchArticles.id });
    if (!row) continue;
    articles++;
    const links = (a.exercises ?? []).map((slug) => exerciseIds.get(slug)).filter((id): id is string => Boolean(id));
    if (links.length) await db.insert(schema.researchArticleExercises).values(links.map((exerciseId) => ({ articleId: row.id, exerciseId })));
  }

  const articleIds = new Map((await db.select({ id: schema.researchArticles.id, doi: schema.researchArticles.doi }).from(schema.researchArticles)).map((r) => [r.doi, r.id]));
  let supplements = 0;
  for (const [position, s] of seedSupplements.entries()) {
    const { sources, ...values } = s;
    const [row] = await db.insert(schema.supplements).values({ ...values, position }).onConflictDoNothing().returning({ id: schema.supplements.id });
    if (!row) continue;
    supplements++;
    const ids = sources.map((doi) => articleIds.get(doi)).filter((id): id is string => Boolean(id));
    if (ids.length) await db.insert(schema.supplementArticles).values(ids.map((articleId) => ({ supplementId: row.id, articleId })));
  }
  return { articles, supplements };
}
