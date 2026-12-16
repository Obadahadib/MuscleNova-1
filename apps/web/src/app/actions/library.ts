"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { requireAdmin, requireUser } from "@/server/auth/session";
import { addEquipment, deleteEquipment, deleteExercise, saveExercise, setExerciseStatus, updateCategoryDescription, updateMuscle } from "@/server/library/admin";
import { toggleFavorite } from "@/server/library/service";

export async function toggleFavoriteAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await toggleFavorite(user.id, String(formData.get("exerciseId") ?? ""));
  revalidatePath("/app", "layout");
}

/* ---------- Admin ---------- */

function go(path: string, params: Record<string, string>): never {
  redirect(`${path}?${new URLSearchParams(params)}`);
}

export async function saveExerciseAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "") || null;
  const one = (k: string) => String(formData.get(k) ?? "");
  const many = (k: string) => formData.getAll(k).map(String).filter(Boolean);
  const res = await saveExercise(admin, id, {
    name: one("name"),
    slug: one("slug"),
    description: one("description"),
    categorySlug: one("categorySlug"),
    primaryMuscleId: one("primaryMuscleId"),
    secondaryMuscleIds: many("secondaryMuscleIds"),
    equipmentSlug: one("equipmentSlug"),
    difficulty: one("difficulty"),
    exerciseType: one("exerciseType"),
    mechanics: one("mechanics"),
    movementPattern: one("movementPattern"),
    goals: many("goals"),
    startingPosition: one("startingPosition"),
    execution: one("execution"),
    breathing: one("breathing"),
    recommendedSets: one("recommendedSets"),
    recommendedReps: one("recommendedReps"),
    restInterval: one("restInterval"),
    commonMistakes: one("commonMistakes"),
    safety: one("safety"),
    easierIds: many("easierIds"),
    harderIds: many("harderIds"),
    alternativeIds: many("alternativeIds"),
    status: one("status"),
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  revalidatePath("/app", "layout");
  go("/admin/exercises", { notice: id ? "Exercise saved." : "Exercise created." });
}

export async function setExerciseStatusAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const status = String(formData.get("status") ?? "") as "draft" | "published";
  const res = await setExerciseStatus(admin, String(formData.get("id") ?? ""), status);
  revalidatePath("/app", "layout");
  go("/admin/exercises", res.ok ? { notice: status === "published" ? "Exercise published." : "Exercise moved to drafts." } : { error: res.error });
}

export async function deleteExerciseAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (formData.get("confirm") !== "on") go("/admin/exercises", { error: "Tick the confirmation box to delete an exercise." });
  const res = await deleteExercise(admin, String(formData.get("id") ?? ""));
  revalidatePath("/app", "layout");
  go("/admin/exercises", res.ok ? { notice: "Exercise deleted." } : { error: res.error });
}

export async function updateMuscleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const res = await updateMuscle(admin, String(formData.get("id") ?? ""), Object.fromEntries(formData));
  if (!res.ok) return { error: res.error, fields: res.fields };
  revalidatePath("/app", "layout");
  return { success: "Muscle saved." };
}

export async function updateCategoryAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await updateCategoryDescription(admin, String(formData.get("slug") ?? ""), String(formData.get("description") ?? ""));
  revalidatePath("/app", "layout");
  go("/admin/muscles", res.ok ? { notice: "Category description saved." } : { error: res.error });
}

export async function addEquipmentAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await addEquipment(admin, { name: formData.get("name"), kind: formData.get("kind") });
  go("/admin/equipment", res.ok ? { notice: "Equipment added." } : { error: res.error });
}

export async function deleteEquipmentAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await deleteEquipment(admin, String(formData.get("slug") ?? ""));
  go("/admin/equipment", res.ok ? { notice: "Equipment deleted." } : { error: res.error });
}
