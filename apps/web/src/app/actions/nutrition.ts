"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { requireAdmin, requireUser } from "@/server/auth/session";
import { addIngredient, deleteRecipe, deleteSharedFood, removeIngredient, saveRecipe, saveSharedFood, setRecipeStatus } from "@/server/nutrition/admin";
import { deleteCustomFood, saveCustomFood } from "@/server/nutrition/foods";
import { cleanDate, deleteEntry, logFood, updateEntryGrams } from "@/server/nutrition/log";
import { addItem, deleteMealPlan, generateMealPlan, removeItem, renameMealPlan, updateItem } from "@/server/nutrition/meal-plans";
import { saveNutritionProfile } from "@/server/nutrition/profile";
import { logRecipe } from "@/server/nutrition/recipes";

function go(path: string, params: Record<string, string> = {}, hash = ""): never {
  const query = new URLSearchParams(params).toString();
  redirect(`${path}${query ? `?${query}` : ""}${hash}`);
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const all = (fd: FormData, k: string) => fd.getAll(k).map(String).filter(Boolean);
const refresh = () => revalidatePath("/app", "layout");
const foodInput = (fd: FormData) => ({ name: str(fd, "name"), servingGrams: str(fd, "servingGrams"), servingLabel: str(fd, "servingLabel"), kcal: str(fd, "kcal"), proteinG: str(fd, "proteinG"), carbsG: str(fd, "carbsG"), fatG: str(fd, "fatG"), fiberG: str(fd, "fiberG") });

/* ---------- Profile ---------- */

export async function saveNutritionProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const res = await saveNutritionProfile(user.id, { sex: str(fd, "sex"), activityLevel: str(fd, "activityLevel"), goal: str(fd, "goal"), diet: str(fd, "diet"), allergens: all(fd, "allergens") });
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  go("/app/nutrition", { notice: "Nutrition profile saved." });
}

/* ---------- Diary ---------- */

export async function logFoodAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const date = cleanDate(str(fd, "date"));
  const res = await logFood(user.id, { date, meal: str(fd, "meal"), foodId: str(fd, "foodId"), grams: str(fd, "grams") });
  refresh();
  if (!res.ok) go("/app/nutrition/foods", { date, meal: str(fd, "meal"), q: str(fd, "q"), error: res.error });
  go("/app/nutrition", { date, notice: "Added to your diary." });
}

export async function updateEntryAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const date = cleanDate(str(fd, "date"));
  const res = await updateEntryGrams(user.id, str(fd, "id"), str(fd, "grams"));
  refresh();
  go("/app/nutrition", res.ok ? { date, notice: "Portion updated." } : { date, error: res.error });
}

export async function deleteEntryAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const date = cleanDate(str(fd, "date"));
  const res = await deleteEntry(user.id, str(fd, "id"));
  refresh();
  go("/app/nutrition", res.ok ? { date, notice: "Removed from your diary." } : { date, error: res.error });
}

export async function saveCustomFoodAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = str(fd, "id") || null;
  const res = await saveCustomFood(user.id, id, foodInput(fd));
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  go("/app/nutrition/foods", { q: str(fd, "name"), date: cleanDate(str(fd, "date")), meal: str(fd, "meal") || "breakfast", notice: id ? "Food saved." : "Food created. You can log it now." });
}

export async function deleteCustomFoodAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const res = await deleteCustomFood(user.id, str(fd, "id"));
  refresh();
  go("/app/nutrition/foods", res.ok ? { notice: "Food deleted. Diary entries that used it are kept." } : { error: res.error });
}

export async function logRecipeAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const slug = str(fd, "slug");
  const res = await logRecipe(user.id, { slug, date: str(fd, "date"), meal: str(fd, "meal"), servings: str(fd, "servings") });
  refresh();
  if (!res.ok) go(`/app/nutrition/recipes/${slug}`, { error: res.error });
  go("/app/nutrition", { date: res.date, notice: "Recipe added to your diary." });
}

/* ---------- Meal plans ---------- */

const mealPlanPath = (id: string) => `/app/nutrition/meal-plans/${id}`;

export async function generateMealPlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const res = await generateMealPlan(user.id, { days: str(fd, "days") });
  refresh();
  if (!res.ok) go("/app/nutrition/meal-plans", { error: res.error });
  go(mealPlanPath(res.planId), { notice: res.missingMeals.length ? `Plan created. No recipe matched your preferences for: ${res.missingMeals.join(", ")}.` : "Meal plan created." });
}

export async function renameMealPlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await renameMealPlan(user.id, id, str(fd, "name"));
  refresh();
  go(mealPlanPath(id), res.ok ? { notice: "Plan renamed." } : { error: res.error });
}

export async function deleteMealPlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  if (fd.get("confirm") !== "on") go(mealPlanPath(id), { error: "Tick the confirmation box to delete this meal plan." });
  const res = await deleteMealPlan(user.id, id);
  refresh();
  go("/app/nutrition/meal-plans", res.ok ? { notice: "Meal plan deleted." } : { error: res.error });
}

export async function updateMealItemAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await updateItem(user.id, str(fd, "itemId"), { recipeId: str(fd, "recipeId"), servings: str(fd, "servings") });
  refresh();
  go(mealPlanPath(id), res.ok ? { notice: "Dish updated." } : { error: res.error }, `#day-${str(fd, "day")}`);
}

export async function removeMealItemAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await removeItem(user.id, str(fd, "itemId"));
  refresh();
  go(mealPlanPath(id), res.ok ? { notice: "Dish removed." } : { error: res.error }, `#day-${str(fd, "day")}`);
}

export async function addMealItemAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await addItem(user.id, id, { day: str(fd, "day"), meal: str(fd, "meal"), recipeId: str(fd, "recipeId") });
  refresh();
  go(mealPlanPath(id), res.ok ? { notice: "Dish added." } : { error: res.error }, `#day-${str(fd, "day")}`);
}

/* ---------- Admin ---------- */

export async function saveSharedFoodAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = str(fd, "id") || null;
  const res = await saveSharedFood(admin, id, foodInput(fd));
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  go("/admin/nutrition", { q: str(fd, "name"), notice: id ? "Food saved." : "Food added to the shared database." });
}

export async function deleteSharedFoodAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (fd.get("confirm") !== "on") go("/admin/nutrition", { q: str(fd, "q"), error: "Tick the confirmation box to delete a food." });
  const res = await deleteSharedFood(admin, str(fd, "id"));
  refresh();
  go("/admin/nutrition", res.ok ? { notice: "Food deleted." } : { q: str(fd, "q"), error: res.error });
}

export async function saveRecipeAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = str(fd, "id") || null;
  const res = await saveRecipe(admin, id, { name: str(fd, "name"), slug: str(fd, "slug"), description: str(fd, "description"), mealType: str(fd, "mealType"), servings: str(fd, "servings"), prepMinutes: str(fd, "prepMinutes"), instructions: str(fd, "instructions"), diets: all(fd, "diets"), allergens: all(fd, "allergens") });
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  go(`/admin/nutrition/recipes/${res.slug}`, { notice: id ? "Recipe saved." : "Recipe created as a draft. Add its ingredients, then publish it." });
}

export async function setRecipeStatusAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const status = str(fd, "status");
  const res = await setRecipeStatus(admin, str(fd, "id"), status);
  refresh();
  go(str(fd, "back") === "recipe" ? `/admin/nutrition/recipes/${str(fd, "slug")}` : "/admin/nutrition/recipes", res.ok ? { notice: status === "published" ? "Recipe published." : "Recipe moved to drafts." } : { error: res.error });
}

export async function deleteRecipeAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (fd.get("confirm") !== "on") go(`/admin/nutrition/recipes/${str(fd, "slug")}`, { error: "Tick the confirmation box to delete this recipe." });
  const res = await deleteRecipe(admin, str(fd, "id"));
  refresh();
  go("/admin/nutrition/recipes", res.ok ? { notice: "Recipe deleted." } : { error: res.error });
}

export async function addIngredientAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await addIngredient(admin, str(fd, "recipeId"), { foodId: str(fd, "foodId"), grams: str(fd, "grams"), label: str(fd, "label") });
  refresh();
  go(`/admin/nutrition/recipes/${str(fd, "slug")}`, res.ok ? { notice: "Ingredient added." } : { error: res.error }, "#ingredients");
}

export async function removeIngredientAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const res = await removeIngredient(admin, str(fd, "recipeId"), str(fd, "foodId"));
  refresh();
  go(`/admin/nutrition/recipes/${str(fd, "slug")}`, res.ok ? { notice: "Ingredient removed." } : { error: res.error }, "#ingredients");
}
