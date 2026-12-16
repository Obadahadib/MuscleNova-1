import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { freshDatabase, makeUser } from "./helpers";
import { DRAWN_SLUGS, FIGURE_HEIGHT, HIDDEN_MUSCLES, MUSCLES } from "@/lib/anatomy-model";
import { RESEARCH_CATEGORIES, RESEARCH_TYPES, authorLine } from "@/lib/research";
import { ForbiddenError } from "@/server/admin/service";
import { seedCoaches } from "@/server/ai/seed";
import { getConversation, sendMessage } from "@/server/ai/service";
import type { SafeUser } from "@/server/auth/service";
import { getDb, schema } from "@/server/db/client";
import { getExplorerData } from "@/server/library/explorer";
import { seedLibrary } from "@/server/library/seed";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";
import { addReference, deleteArticle, exerciseChoices, linkExercise, listAllArticles, removeReference, researchOverview, saveArticle, setArticleStatus, unlinkExercise } from "@/server/research/admin";
import { seedResearch } from "@/server/research/seed";
import { seedArticles } from "@/server/research/seed/articles";
import bibliography from "@/server/research/seed/bibliography.json";
import { seedSupplements } from "@/server/research/seed/supplements";
import { articlesForExercise, articlesForMuscleCategory, categoryCounts, cleanArticleFilters, exportResearchData, getArticle, listArticles, listBookmarks, publishedArticleCount, toggleBookmark } from "@/server/research/service";
import { getSupplement, listSupplements, saveSupplement } from "@/server/research/supplements";

let admin: SafeUser;
let ada: SafeUser;
let bob: SafeUser;

const draft = (over: Record<string, unknown> = {}) => ({
  title: "A placeholder trial used only by the automated tests",
  slug: "placeholder-trial",
  authors: "Test Author\nSecond Author",
  journal: "Test Journal",
  year: "2020",
  researchType: "rct",
  summary: "A summary written for the automated tests, long enough to pass validation.",
  keyFindings: "First finding\nSecond finding",
  limitations: "Small sample",
  practicalImplications: "",
  doi: "10.1234/test.5678",
  sourceUrl: "",
  fullTextUrl: "",
  pmid: "",
  categories: ["hypertrophy"],
  tags: "Sets, Volume",
  muscleCategories: ["chest"],
  reviewStatus: "ai_drafted",
  ...over,
});

beforeEach(async () => {
  freshDatabase();
  const db = await getDb();
  await seedLibrary(db);
  await seedResearch(db);
  admin = await makeUser("admin@example.com", "admin");
  ada = await makeUser("ada@example.com");
  bob = await makeUser("bob@example.com");
});

describe("starter library", () => {
  it("publishes only studies that have a verified bibliographic record", async () => {
    const records = bibliography as Record<string, { title: string; authors: string[]; journal: string; year: number; pmid: string }>;
    expect(seedArticles.length).toBe(24);
    for (const a of seedArticles) {
      const bib = records[a.doi];
      expect(bib, a.doi).toBeDefined();
      expect(bib.title.length).toBeGreaterThan(10);
      expect(bib.journal.length).toBeGreaterThan(3);
      expect(bib.pmid).toMatch(/^\d+$/);
      expect(bib.authors.length > 0 || Boolean(a.corporateAuthor), a.doi).toBe(true);
    }
    expect(await publishedArticleCount()).toBe(24);
  });

  it("uses the bibliographic record, not hand-typed details", async () => {
    const article = (await getArticle("protein-supplementation-and-resistance-training-gains", null))!;
    const bib = (bibliography as Record<string, { title: string; authors: string[]; journal: string; year: number }>)["10.1136/bjsports-2017-097608"];
    expect(article.title).toBe(bib.title);
    expect(article.authors).toEqual(bib.authors);
    expect(article.journal).toBe(bib.journal);
    expect(article.year).toBe(bib.year);
    expect(article.sourceUrl).toBe("https://doi.org/10.1136/bjsports-2017-097608");
    expect(article.fullTextUrl).toContain("pmc.ncbi.nlm.nih.gov");
    expect(article.reviewStatus).toBe("ai_drafted");
  });

  it("uses only the fixed categories, types and the five muscle groups", () => {
    const slugs = new Set<string>();
    for (const a of seedArticles) {
      expect(slugs.has(a.slug)).toBe(false);
      slugs.add(a.slug);
      expect(RESEARCH_TYPES).toContain(a.researchType);
      for (const c of a.categories) expect(RESEARCH_CATEGORIES).toContain(c);
      for (const m of a.muscleCategories ?? []) expect(CATEGORY_SLUGS).toContain(m);
      expect(a.keyFindings.length).toBeGreaterThan(1);
      expect(a.limitations.length).toBeGreaterThan(1);
    }
  });

  it("has at least one article in every category", async () => {
    const counts = await categoryCounts();
    for (const c of RESEARCH_CATEGORIES) expect(counts[c] ?? 0, c).toBeGreaterThan(0);
  });

  it("does not duplicate anything when seeded twice", async () => {
    const again = await seedResearch(await getDb());
    expect(again).toEqual({ articles: 0, supplements: 0 });
    expect(await publishedArticleCount()).toBe(24);
  });
});

describe("browsing", () => {
  it("searches titles, authors, journals and tags", async () => {
    expect((await listArticles({ q: "creatine" }, null)).map((a) => a.slug)).toContain("issn-position-stand-creatine");
    expect((await listArticles({ q: "morton" }, null)).map((a) => a.slug)).toEqual(["protein-supplementation-and-resistance-training-gains"]);
    expect((await listArticles({ q: "squat depth" }, null)).map((a) => a.slug)).toEqual(["squat-depth-and-load-on-knee-and-spine"]);
    expect(await listArticles({ q: "zzzz" }, null)).toEqual([]);
    expect((await listArticles({ q: "100%_" }, null)).length).toBe(0);
  });

  it("filters by category, muscle group and research type", async () => {
    const supplements = await listArticles({ category: "supplements" }, null);
    expect(supplements.length).toBeGreaterThan(3);
    expect(supplements.every((a) => a.categories.includes("supplements"))).toBe(true);
    const legs = await listArticles({ muscle: "legs" }, null);
    expect(legs.length).toBeGreaterThan(0);
    expect(legs.every((a) => a.muscleCategories.includes("legs"))).toBe(true);
    const trials = await listArticles({ type: "rct" }, null);
    expect(trials.map((a) => a.slug).sort()).toEqual(["exercise-load-and-hypertrophy-in-young-men", "training-volume-trial-in-trained-men"]);
    const both = await listArticles({ type: "rct", muscle: "arms" }, null);
    expect(both.map((a) => a.slug)).toEqual(["training-volume-trial-in-trained-men"]);
  });

  it("ignores filter values that are not on the fixed lists", () => {
    expect(cleanArticleFilters({ q: "  volume ", category: "nonsense", muscle: "abs", type: "rct" })).toEqual({ q: "volume", category: "", muscle: "", type: "rct" });
  });

  it("shows related studies, linked exercises and references", async () => {
    const article = (await getArticle("squat-depth-and-load-on-knee-and-spine", ada.id))!;
    expect(article.exercises.map((e) => e.slug).sort()).toEqual(["barbell-back-squat", "goblet-squat"]);
    expect(article.related.length).toBeGreaterThan(0);
    expect(article.related.every((r) => r.slug !== article.slug)).toBe(true);
    expect(article.related.every((r) => r.categories.some((c) => article.categories.includes(c)))).toBe(true);
    expect(await getArticle("no-such-article", ada.id)).toBeNull();
  });

  it("links research to exercises and muscle groups", async () => {
    const db = await getDb();
    const [squat] = await db.select().from(schema.exercises).where(eq(schema.exercises.slug, "barbell-back-squat"));
    expect((await articlesForExercise(squat.id)).length).toBe(2);
    expect((await articlesForMuscleCategory("legs")).length).toBeGreaterThan(0);
    expect(await articlesForMuscleCategory("chest")).toEqual([]);
  });

  it("formats author lists", () => {
    expect(authorLine([])).toBe("No author listed");
    expect(authorLine(["A", "B"])).toBe("A, B");
    expect(authorLine(["A", "B", "C", "D"])).toBe("A, B, C and 1 other");
    expect(authorLine(["A", "B", "C", "D", "E"])).toBe("A, B, C and 2 others");
  });
});

describe("bookmarks", () => {
  it("are private to each member and can be removed", async () => {
    const [article] = await listArticles({ q: "creatine" }, ada.id);
    expect(await toggleBookmark(ada.id, article.id)).toBe(true);
    expect((await listBookmarks(ada.id)).map((a) => a.slug)).toEqual([article.slug]);
    expect(await listBookmarks(bob.id)).toEqual([]);
    expect((await listArticles({ q: "creatine" }, ada.id))[0].bookmarked).toBe(true);
    expect((await listArticles({ q: "creatine" }, bob.id))[0].bookmarked).toBe(false);
    expect((await exportResearchData(ada.id)).bookmarks.map((b) => b.slug)).toEqual([article.slug]);
    expect((await exportResearchData(bob.id)).bookmarks).toEqual([]);
    expect(await toggleBookmark(ada.id, article.id)).toBe(false);
    expect(await listBookmarks(ada.id)).toEqual([]);
  });

  it("cannot be placed on drafts or unknown articles", async () => {
    const [article] = await listArticles({ q: "creatine" }, null);
    await setArticleStatus(admin, article.id, "draft");
    expect(await toggleBookmark(ada.id, article.id)).toBeNull();
    expect(await toggleBookmark(ada.id, "not-an-id")).toBeNull();
  });

  it("disappear from a member's list when the article is unpublished", async () => {
    const [article] = await listArticles({ q: "creatine" }, null);
    await toggleBookmark(ada.id, article.id);
    await setArticleStatus(admin, article.id, "draft");
    expect(await listBookmarks(ada.id)).toEqual([]);
  });
});

describe("article management", () => {
  it("is for administrators only", async () => {
    await expect(saveArticle(ada, null, draft())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listAllArticles(ada)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(deleteArticle(ada, "x")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setArticleStatus(ada, "x", "published")).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addReference(ada, "x", {})).rejects.toBeInstanceOf(ForbiddenError);
    await expect(saveSupplement(ada, "x", {})).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("saves a new article as a draft that members cannot see until it is published", async () => {
    const res = await saveArticle(admin, null, draft());
    expect(res.ok).toBe(true);
    expect(await getArticle("placeholder-trial", ada.id)).toBeNull();
    const saved = (await getArticle("placeholder-trial", null, { includeDrafts: true }))!;
    expect(saved.status).toBe("draft");
    expect(saved.authors).toEqual(["Test Author", "Second Author"]);
    expect(saved.tags).toEqual(["sets", "volume"]);
    expect(saved.sourceUrl).toBe("https://doi.org/10.1234/test.5678");
    expect((await listArticles({ q: "placeholder" }, null)).length).toBe(0);

    expect((await setArticleStatus(admin, saved.id, "published")).ok).toBe(true);
    expect((await getArticle("placeholder-trial", ada.id))?.title).toContain("placeholder trial");
    expect((await setArticleStatus(admin, saved.id, "draft")).ok).toBe(true);
    expect(await getArticle("placeholder-trial", ada.id)).toBeNull();
    expect((await setArticleStatus(admin, saved.id, "archived")).ok).toBe(false);
  });

  it("requires a checkable source for scientific publications", async () => {
    const res = await saveArticle(admin, null, draft({ doi: "", sourceUrl: "", authors: "", journal: "", year: "" }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(Object.keys(res.fields ?? {}).sort()).toEqual(["authors", "doi", "journal", "year"]);
    // An educational article written for MuscleNova is not a publication, so it needs none of these.
    const own = await saveArticle(admin, null, draft({ slug: "own-article", researchType: "expert_article", doi: "", authors: "", journal: "", year: "" }));
    expect(own.ok).toBe(true);
  });

  it("accepts a DOI pasted as a link and rejects malformed input", async () => {
    expect((await saveArticle(admin, null, draft({ doi: "https://doi.org/10.1234/test.5678" }))).ok).toBe(true);
    expect((await getArticle("placeholder-trial", null, { includeDrafts: true }))!.doi).toBe("10.1234/test.5678");
    const bad = await saveArticle(admin, null, draft({ slug: "other", doi: "not a doi" }));
    expect(bad.ok).toBe(false);
    const badUrl = await saveArticle(admin, null, draft({ slug: "other", doi: "10.1234/other", sourceUrl: "javascript:alert(1)" }));
    expect(badUrl.ok).toBe(false);
    const http = await saveArticle(admin, null, draft({ slug: "other", doi: "10.1234/other", fullTextUrl: "http://example.com/paper" }));
    expect(http.ok).toBe(false);
    const future = await saveArticle(admin, null, draft({ slug: "other", doi: "10.1234/other", year: "2999" }));
    expect(future.ok).toBe(false);
    const noCategory = await saveArticle(admin, null, draft({ slug: "other", doi: "10.1234/other", categories: ["made-up"] }));
    expect(noCategory.ok).toBe(false);
  });

  it("refuses a duplicate address or DOI", async () => {
    await saveArticle(admin, null, draft());
    const sameSlug = await saveArticle(admin, null, draft({ doi: "10.1234/different" }));
    expect(sameSlug.ok).toBe(false);
    const sameDoi = await saveArticle(admin, null, draft({ slug: "another-slug" }));
    expect(sameDoi.ok).toBe(false);
    if (!sameDoi.ok) expect(sameDoi.fields?.doi).toContain("already");
    const existing = await saveArticle(admin, null, draft({ slug: "another-slug", doi: "10.1186/s12970-017-0173-z" }));
    expect(existing.ok).toBe(false);
  });

  it("edits an article, keeping its publication status", async () => {
    const article = (await getArticle("issn-position-stand-creatine", null))!;
    const res = await saveArticle(admin, article.id, draft({ slug: article.slug, doi: article.doi, title: article.title, reviewStatus: "expert_reviewed", muscleCategories: [] }));
    expect(res.ok).toBe(true);
    const after = (await getArticle(article.slug, null))!;
    expect(after.status).toBe("published");
    expect(after.reviewStatus).toBe("expert_reviewed");
    expect((await saveArticle(admin, "00000000-0000-4000-8000-000000000000", draft({ slug: "gone", doi: "10.1234/gone" }))).ok).toBe(false);
  });

  it("manages references and exercise links", async () => {
    await saveArticle(admin, null, draft());
    const article = (await getArticle("placeholder-trial", null, { includeDrafts: true }))!;
    expect((await addReference(admin, article.id, { citation: "short", doi: "", url: "" })).ok).toBe(false);
    expect((await addReference(admin, article.id, { citation: "Author A. A cited paper. Test Journal. 2019.", doi: "doi:10.1234/cited", url: "" })).ok).toBe(true);
    expect((await addReference(admin, article.id, { citation: "Author B. Another cited paper. Test Journal. 2018.", doi: "", url: "https://example.com/paper" })).ok).toBe(true);
    let detail = (await getArticle("placeholder-trial", null, { includeDrafts: true }))!;
    expect(detail.references.map((r) => r.position)).toEqual([0, 1]);
    expect(detail.references[0].doi).toBe("10.1234/cited");
    expect((await removeReference(admin, detail.references[0].id)).ok).toBe(true);
    expect((await removeReference(admin, detail.references[0].id)).ok).toBe(false);

    const [exercise] = await exerciseChoices(admin);
    expect((await linkExercise(admin, article.id, exercise.id)).ok).toBe(true);
    expect((await linkExercise(admin, article.id, exercise.id)).ok).toBe(true);
    expect((await linkExercise(admin, article.id, "nope")).ok).toBe(false);
    detail = (await getArticle("placeholder-trial", null, { includeDrafts: true }))!;
    expect(detail.exercises.map((e) => e.id)).toEqual([exercise.id]);
    // A draft's link does not show on the exercise page.
    expect(await articlesForExercise(exercise.id).then((l) => l.some((a) => a.slug === "placeholder-trial"))).toBe(false);
    await unlinkExercise(admin, article.id, exercise.id);
    expect((await getArticle("placeholder-trial", null, { includeDrafts: true }))!.exercises).toEqual([]);
  });

  it("deletes an article with its references, links and bookmarks, and records the action", async () => {
    const article = (await getArticle("squat-depth-and-load-on-knee-and-spine", null))!;
    await toggleBookmark(ada.id, article.id);
    await addReference(admin, article.id, { citation: "Author A. A cited paper. Test Journal. 2019.", doi: "", url: "" });
    expect((await deleteArticle(admin, article.id)).ok).toBe(true);
    expect((await deleteArticle(admin, article.id)).ok).toBe(false);
    const db = await getDb();
    expect(await db.select().from(schema.researchReferences)).toEqual([]);
    expect(await listBookmarks(ada.id)).toEqual([]);
    expect(await publishedArticleCount()).toBe(23);
    const log = await db.select().from(schema.auditLog).where(eq(schema.auditLog.action, "research.delete"));
    expect(log.length).toBe(1);
    expect(log[0].target).toBe(article.slug);
    expect((await researchOverview(admin)).published).toBe(23);
  });
});

describe("anatomy explorer", () => {
  it("draws only muscles that exist in the library, and accounts for every muscle", async () => {
    const data = await getExplorerData();
    const slugs = new Set(data.muscles.map((m) => m.slug));
    expect(data.categories.map((c) => c.slug)).toEqual([...CATEGORY_SLUGS]);
    for (const part of MUSCLES) expect(slugs.has(part.slug), part.slug).toBe(true);
    for (const slug of Object.keys(HIDDEN_MUSCLES)) {
      expect(slugs.has(slug), slug).toBe(true);
      expect(DRAWN_SLUGS.has(slug), slug).toBe(false);
    }
    // Every muscle is drawn itself, shown through its parts, or explained as a deep muscle.
    for (const m of data.muscles) {
      const shown = DRAWN_SLUGS.has(m.slug) || m.children.some((c) => DRAWN_SLUGS.has(c.slug)) || m.slug in HIDDEN_MUSCLES;
      expect(shown, m.slug).toBe(true);
    }
  });

  it("gives each muscle its group, parts, exercises and research", async () => {
    const data = await getExplorerData();
    const quads = data.muscles.find((m) => m.slug === "quadriceps")!;
    expect(quads.categorySlug).toBe("legs");
    expect(quads.children.map((c) => c.slug)).toContain("rectus-femoris");
    expect(quads.exercises.length).toBeGreaterThan(0);
    expect(quads.exercises.length).toBeLessThanOrEqual(5);
    const rectus = data.muscles.find((m) => m.slug === "rectus-femoris")!;
    expect(rectus.parent?.slug).toBe("quadriceps");
    expect(data.research.legs.length).toBeGreaterThan(0);
    expect(data.research.chest).toEqual([]);
    expect(data.generalResearch.length).toBeGreaterThan(0);
  });

  it("keeps the figure's shapes inside sensible bounds", () => {
    for (const part of MUSCLES) {
      for (const s of part.shapes) {
        for (const r of s.radii) expect(r).toBeGreaterThan(0);
        if (part.frame !== "arm") {
          expect(s.at[1]).toBeGreaterThan(0);
          expect(s.at[1]).toBeLessThan(FIGURE_HEIGHT);
        }
      }
    }
  });
});

describe("supplement guide", () => {
  it("ties every entry to articles that are in the library", async () => {
    const dois = new Set(seedArticles.map((a) => a.doi));
    for (const s of seedSupplements) {
      expect(s.sources.length, s.slug).toBeGreaterThan(0);
      for (const doi of s.sources) expect(dois.has(doi), `${s.slug} ${doi}`).toBe(true);
      expect(s.risks.length).toBeGreaterThan(0);
      expect(s.limitations.length).toBeGreaterThan(0);
    }
    const list = await listSupplements();
    expect(list.map((s) => s.slug)).toEqual(seedSupplements.map((s) => s.slug));
    const creatine = (await getSupplement("creatine"))!;
    expect(creatine.research.map((r) => r.slug)).toContain("issn-position-stand-creatine");
  });

  it("hides unpublished sources and drafts from members", async () => {
    const creatine = (await getSupplement("creatine"))!;
    const source = creatine.research.find((r) => r.slug === "issn-position-stand-creatine")!;
    await setArticleStatus(admin, source.id, "draft");
    expect((await getSupplement("creatine"))!.research.map((r) => r.slug)).not.toContain("issn-position-stand-creatine");

    const res = await saveSupplement(admin, creatine.id, { name: "Creatine", whatItIs: creatine.whatItIs, evidence: creatine.evidence, evidenceLevel: "moderate", benefits: "One\nTwo", limitations: "Three", risks: "Four", status: "draft" });
    expect(res.ok).toBe(true);
    expect(await getSupplement("creatine")).toBeNull();
    expect((await listSupplements()).some((s) => s.slug === "creatine")).toBe(false);
    const hidden = (await getSupplement("creatine", { includeDrafts: true }))!;
    expect(hidden.benefits).toEqual(["One", "Two"]);
    expect(hidden.evidenceLevel).toBe("moderate");
    expect((await saveSupplement(admin, creatine.id, { name: "", whatItIs: "", evidence: "", evidenceLevel: "certain", status: "published" })).ok).toBe(false);
  });
});

describe("coach research recommendations", () => {
  async function ask(coach: string, question: string) {
    const res = await sendMessage(ada, coach, null, question);
    if (!res.ok) throw new Error(res.error);
    return (await getConversation(ada.id, res.conversationId))!.messages.at(-1)!;
  }

  it("points to matching articles that exist in the library", async () => {
    await seedCoaches(await getDb());
    const reply = await ask("legs", "Is there any research on squat depth?");
    expect(reply.source).toBe("demo");
    expect(reply.meta.articles?.map((a) => a.slug)).toContain("squat-depth-and-load-on-knee-and-spine");
    expect(reply.content).toContain("have not been expert-reviewed");
    const slugs = new Set(seedArticles.map((a) => a.slug));
    for (const a of reply.meta.articles!) expect(slugs.has(a.slug)).toBe(true);
  });

  it("falls back to articles for the coach's area and never to drafts", async () => {
    await seedCoaches(await getDb());
    const reply = await ask("arms", "Is there any research I can read?");
    expect(reply.meta.articles!.length).toBeGreaterThan(0);
    for (const a of await listAllArticles(admin)) await setArticleStatus(admin, a.id, "draft");
    const none = await ask("arms", "Is there any research I can read?");
    expect(none.content).toContain("no published articles");
    expect(none.meta.articles).toBeUndefined();
  });
});
