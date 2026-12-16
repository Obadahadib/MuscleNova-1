/** The educational supplement section. Every entry is tied to articles in the research library. */
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { EVIDENCE_LEVELS } from "@/lib/research";
import { assertAdmin } from "@/server/admin/service";
import type { Result, SafeUser } from "@/server/auth/service";
import { fieldErrors } from "@/server/auth/validation";
import { getDb, schema } from "@/server/db/client";

const { supplements, supplementArticles, researchArticles: articles, auditLog } = schema;

export async function listSupplements(opts: { includeDrafts?: boolean } = {}) {
  const db = await getDb();
  return db.select().from(supplements).where(opts.includeDrafts ? undefined : eq(supplements.status, "published")).orderBy(asc(supplements.position), asc(supplements.name));
}

export async function getSupplement(slug: string, opts: { includeDrafts?: boolean } = {}) {
  const db = await getDb();
  const [row] = await db.select().from(supplements).where(opts.includeDrafts ? eq(supplements.slug, slug) : and(eq(supplements.slug, slug), eq(supplements.status, "published")));
  if (!row) return null;
  const ids = (await db.select({ id: supplementArticles.articleId }).from(supplementArticles).where(eq(supplementArticles.supplementId, row.id))).map((r) => r.id);
  const research = ids.length
    ? await db
        .select({ id: articles.id, slug: articles.slug, title: articles.title, authors: articles.authors, journal: articles.journal, year: articles.year, researchType: articles.researchType, status: articles.status })
        .from(articles)
        .where(opts.includeDrafts ? inArray(articles.id, ids) : and(inArray(articles.id, ids), eq(articles.status, "published")))
        .orderBy(asc(articles.year))
    : [];
  return { ...row, research };
}

const lines = z.preprocess((v) => String(v ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean), z.array(z.string().max(500, "Keep each line under 500 characters.")).max(10, "Use at most 10 lines."));

const supplementSchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(80, "Keep the name under 80 characters."),
  whatItIs: z.string().trim().min(20, "Explain what the supplement is.").max(1500, "Keep this under 1,500 characters."),
  evidence: z.string().trim().min(20, "Describe the evidence.").max(2000, "Keep this under 2,000 characters."),
  evidenceLevel: z.enum(EVIDENCE_LEVELS, { error: "Choose how well supported it is." }),
  benefits: lines,
  limitations: lines,
  risks: lines,
  status: z.enum(["draft", "published"]),
});

/** Edits an existing entry. New supplements are added through the seed file, alongside their sources. */
export async function saveSupplement(actor: SafeUser, id: string, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = supplementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const db = await getDb();
  const updated = await db.update(supplements).set({ ...parsed.data, updatedAt: new Date() }).where(eq(supplements.id, id)).returning({ slug: supplements.slug });
  if (!updated.length) return { ok: false, error: "This supplement no longer exists." };
  await db.insert(auditLog).values({ actorId: actor.id, action: "supplement.update", target: updated[0].slug });
  return { ok: true };
}
