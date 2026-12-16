"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { requireAdmin, requireUser } from "@/server/auth/session";
import { addReference, deleteArticle, linkExercise, removeReference, saveArticle, setArticleStatus, unlinkExercise } from "@/server/research/admin";
import { toggleBookmark } from "@/server/research/service";
import { saveSupplement } from "@/server/research/supplements";

function go(path: string, params: Record<string, string> = {}, hash = ""): never {
  const query = new URLSearchParams(params).toString();
  redirect(`${path}${query ? `?${query}` : ""}${hash}`);
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const all = (fd: FormData, k: string) => fd.getAll(k).map(String).filter(Boolean);
const refresh = () => revalidatePath("/app", "layout");
/** Only ever send a member back to a page inside the research library. */
const safeBack = (value: string) => (/^\/app\/research(\/[a-z0-9-]+)?(\?[\w=&%+.-]*)?$/.test(value) ? value : "/app/research");

/* ---------- Members ---------- */

export async function toggleBookmarkAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const back = safeBack(str(fd, "back"));
  const state = await toggleBookmark(user.id, str(fd, "articleId"));
  refresh();
  const [path, query = ""] = back.split("?");
  const params = Object.fromEntries(new URLSearchParams(query));
  delete params.notice;
  delete params.error;
  go(path, state === null ? { ...params, error: "This article is no longer available." } : { ...params, notice: state ? "Saved to your bookmarks." : "Removed from your bookmarks." });
}

/* ---------- Administrators: articles ---------- */

export async function saveArticleAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = str(fd, "id") || null;
  const res = await saveArticle(admin, id, {
    title: str(fd, "title"),
    slug: str(fd, "slug"),
    authors: str(fd, "authors"),
    journal: str(fd, "journal"),
    year: str(fd, "year"),
    researchType: str(fd, "researchType"),
    summary: str(fd, "summary"),
    keyFindings: str(fd, "keyFindings"),
    limitations: str(fd, "limitations"),
    practicalImplications: str(fd, "practicalImplications"),
    doi: str(fd, "doi"),
    sourceUrl: str(fd, "sourceUrl"),
    fullTextUrl: str(fd, "fullTextUrl"),
    pmid: str(fd, "pmid"),
    categories: all(fd, "categories"),
    tags: str(fd, "tags"),
    muscleCategories: all(fd, "muscleCategories"),
    reviewStatus: str(fd, "reviewStatus"),
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  revalidatePath("/admin", "layout");
  go(`/admin/research/${res.slug}`, { notice: id ? "Article saved." : "Article created as a draft. Check it against the original publication, then publish it." });
}

export async function setArticleStatusAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const status = str(fd, "status");
  const res = await setArticleStatus(admin, str(fd, "id"), status);
  refresh();
  revalidatePath("/admin", "layout");
  go(str(fd, "back") === "article" ? `/admin/research/${str(fd, "slug")}` : "/admin/research", res.ok ? { notice: status === "published" ? "Article published." : "Article moved to drafts." } : { error: res.error });
}

export async function deleteArticleAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (fd.get("confirm") !== "on") go(`/admin/research/${str(fd, "slug")}`, { error: "Tick the confirmation box to delete this article." }, "#delete");
  const res = await deleteArticle(admin, str(fd, "id"));
  refresh();
  revalidatePath("/admin", "layout");
  go("/admin/research", res.ok ? { notice: "Article deleted." } : { error: res.error });
}

export async function addReferenceAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await addReference(admin, str(fd, "articleId"), { citation: str(fd, "citation"), doi: str(fd, "doi"), url: str(fd, "url") });
  refresh();
  go(`/admin/research/${str(fd, "slug")}`, res.ok ? { notice: "Reference added." } : { error: res.error }, "#references");
}

export async function removeReferenceAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await removeReference(admin, str(fd, "id"));
  refresh();
  go(`/admin/research/${str(fd, "slug")}`, res.ok ? { notice: "Reference removed." } : { error: res.error }, "#references");
}

export async function linkExerciseAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await linkExercise(admin, str(fd, "articleId"), str(fd, "exerciseId"));
  refresh();
  go(`/admin/research/${str(fd, "slug")}`, res.ok ? { notice: "Exercise linked." } : { error: res.error }, "#exercises");
}

export async function unlinkExerciseAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  await unlinkExercise(admin, str(fd, "articleId"), str(fd, "exerciseId"));
  refresh();
  go(`/admin/research/${str(fd, "slug")}`, { notice: "Exercise link removed." }, "#exercises");
}

/* ---------- Administrators: supplements ---------- */

export async function saveSupplementAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const res = await saveSupplement(admin, str(fd, "id"), {
    name: str(fd, "name"),
    whatItIs: str(fd, "whatItIs"),
    evidence: str(fd, "evidence"),
    evidenceLevel: str(fd, "evidenceLevel"),
    benefits: str(fd, "benefits"),
    limitations: str(fd, "limitations"),
    risks: str(fd, "risks"),
    status: str(fd, "status"),
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  go("/admin/research/supplements", { notice: "Supplement saved." });
}
