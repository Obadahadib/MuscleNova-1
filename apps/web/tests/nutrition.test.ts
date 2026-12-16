import { beforeEach, describe, expect, it } from "vitest";
import { freshDatabase, makeUser } from "./helpers";
import { ageOn, estimateTargets, macrosFor } from "@/lib/nutrition";
import { updateProfile } from "@/server/auth/service";
import { getDb } from "@/server/db/client";
import { addIngredient, deleteRecipe, deleteSharedFood, listSharedFoods, nutritionOverview, removeIngredient, saveRecipe, saveSharedFood, setRecipeStatus } from "@/server/nutrition/admin";
import { deleteCustomFood, foodDatabaseSize, getFood, listCustomFoods, saveCustomFood, searchFoods } from "@/server/nutrition/foods";
import { cleanDate, deleteEntry, deleteNutritionData, getDay, history, logFood, recentFoods, updateEntryGrams } from "@/server/nutrition/log";
import { addItem, buildMealPlan, deleteMealPlan, generateMealPlan, getMealPlan, listMealPlans, removeItem, renameMealPlan, updateItem } from "@/server/nutrition/meal-plans";
import { getNutritionProfile, getTargets, saveNutritionProfile } from "@/server/nutrition/profile";
import { getRecipe, listRecipes, logRecipe, suitsDiet } from "@/server/nutrition/recipes";
import { seedNutrition } from "@/server/nutrition/seed";
import { seedRecipes } from "@/server/nutrition/seed/recipes";

const body = { displayName: "Ada", dateOfBirth: "1996-12-16", heightCm: "180", weightKg: "80", experience: "", goal: "", trainingDaysPerWeek: "", bio: "" };
const prefs = { sex: "male", activityLevel: "moderate", goal: "maintain", diet: "none", allergens: [] };
const customFood = { name: "Protein bar", servingGrams: "60", servingLabel: "1 bar", kcal: "380", proteinG: "33", carbsG: "35", fatG: "12", fiberG: "" };

beforeEach(async () => {
  freshDatabase();
  await seedNutrition(await getDb());
});

describe("target estimates", () => {
  it("applies the Mifflin-St Jeor equation and activity multiplier", () => {
    const t = estimateTargets({ sex: "male", age: 30, heightCm: 180, weightKg: 80, activity: "moderate", goal: "maintain" });
    expect(t.restingKcal).toBe(1780); // 10*80 + 6.25*180 - 5*30 + 5
    expect(t.maintenanceKcal).toBe(2759);
    expect(t.kcal).toBe(2760);
    expect(t.proteinG).toBe(128);
    expect(t.fatG).toBe(77);
    expect(t.carbsG).toBe(389);
    expect(t.waterLitres).toBe(2.8);
    expect(Math.abs(t.proteinG * 4 + t.carbsG * 4 + t.fatG * 9 - t.maintenanceKcal)).toBeLessThan(15);
    const f = estimateTargets({ sex: "female", age: 30, heightCm: 180, weightKg: 80, activity: "moderate", goal: "maintain" });
    expect(f.restingKcal).toBe(1614);
    const unknown = estimateTargets({ sex: null, age: 30, heightCm: 180, weightKg: 80, activity: "moderate", goal: "maintain" });
    expect(unknown.restingKcal).toBe(1697);
    expect(unknown.notes.join(" ")).toContain("average of the male and female");
  });

  it("adjusts for the goal and gives no deficit to minors", () => {
    const input = { sex: "male", age: 30, heightCm: 180, weightKg: 80, activity: "moderate" as const };
    const lose = estimateTargets({ ...input, goal: "lose" });
    const gain = estimateTargets({ ...input, goal: "gain" });
    expect(lose.kcal).toBe(2350);
    expect(lose.proteinG).toBe(160);
    expect(gain.kcal).toBe(3030);
    const sedentary = estimateTargets({ ...input, activity: "sedentary", goal: "lose" });
    expect(sedentary.kcal).toBe(Math.round(sedentary.maintenanceKcal * 0.85 / 10) * 10);
    const teen = estimateTargets({ ...input, age: 16, goal: "lose" });
    expect(teen.kcal).toBe(Math.round(teen.maintenanceKcal / 10) * 10);
    expect(teen.notes.join(" ")).toContain("under 18");
  });

  it("works out age from a date of birth", () => {
    expect(ageOn("1996-12-16", new Date("2026-12-16T10:00:00Z"))).toBe(30);
    expect(ageOn("1996-12-17", new Date("2026-12-16T10:00:00Z"))).toBe(29);
  });

  it("needs body details and a nutrition profile", async () => {
    const ada = await makeUser("ada@example.com");
    const before = await getTargets(ada.id);
    expect(before).toEqual({ ready: false, missing: ["date of birth", "height", "weight", "nutrition profile"] });
    await updateProfile(ada.id, body);
    expect((await saveNutritionProfile(ada.id, { ...prefs, allergens: ["milk", "milk"] })).ok).toBe(true);
    expect((await saveNutritionProfile(ada.id, { ...prefs, activityLevel: "superhuman" })).ok).toBe(false);
    expect((await saveNutritionProfile(ada.id, { ...prefs, allergens: ["gluten"] })).ok).toBe(false);
    expect((await getNutritionProfile(ada.id))?.allergens).toEqual(["milk"]);
    const after = await getTargets(ada.id, new Date("2026-12-16T10:00:00Z"));
    expect(after.ready && after.targets.kcal).toBe(2760);
  });
});

describe("food database", () => {
  it("is seeded from USDA data with a record number on every food", async () => {
    expect(await foodDatabaseSize()).toBe(381);
    const admin = await makeUser("root@example.com", "admin");
    const all = await listSharedFoods(admin, "", 500);
    expect(all.every((f) => f.source === "usda" && Number.isInteger(f.fdcId) && f.kcal >= 0)).toBe(true);
    expect(new Set(all.map((f) => f.dataset))).toEqual(new Set(["foundation", "sr_legacy"]));
    expect((await seedNutrition(await getDb())).foods).toBe(0);
  });

  it("searches by every word, in any order", async () => {
    const ada = await makeUser("ada@example.com");
    const chicken = await searchFoods(ada.id, "skinless chicken raw breast");
    expect(chicken[0].name).toBe("Chicken, breast, boneless, skinless, raw");
    expect((await searchFoods(ada.id, "broccoli"))[0].name).toBe("Broccoli, raw");
    expect(await searchFoods(ada.id, "zzzz")).toEqual([]);
    expect(await searchFoods(ada.id, "  ")).toEqual([]);
    expect((await searchFoods(ada.id, "100%")).length).toBeGreaterThanOrEqual(0);
  });

  it("keeps custom foods private to the member who made them", async () => {
    const ada = await makeUser("ada@example.com");
    const bob = await makeUser("bob@example.com");
    const made = await saveCustomFood(ada.id, null, customFood);
    if (!made.ok) throw new Error("save failed");
    expect((await searchFoods(ada.id, "protein bar"))[0].id).toBe(made.foodId);
    expect(await searchFoods(bob.id, "protein bar")).toEqual([]);
    expect(await getFood(bob.id, made.foodId)).toBeNull();
    expect((await saveCustomFood(bob.id, made.foodId, { ...customFood, name: "Hijacked" })).ok).toBe(false);
    expect((await deleteCustomFood(bob.id, made.foodId)).ok).toBe(false);
    expect((await logFood(bob.id, { date: "2026-12-16", meal: "snack", foodId: made.foodId, grams: "60" })).ok).toBe(false);
    expect((await saveCustomFood(ada.id, made.foodId, { ...customFood, kcal: "390" })).ok).toBe(true);
    expect((await listCustomFoods(ada.id))[0].kcal).toBe(390);
    expect((await listCustomFoods(ada.id))[0].servingLabel).toBe("1 bar");
    const bad = await saveCustomFood(ada.id, null, { ...customFood, name: "x", kcal: "5000", proteinG: "60", carbsG: "60" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.fields ?? {}).sort()).toEqual(["kcal", "name", "proteinG"]);
    const usda = (await searchFoods(ada.id, "broccoli"))[0];
    expect((await saveCustomFood(ada.id, usda.id, customFood)).ok).toBe(false);
    expect((await deleteCustomFood(ada.id, usda.id)).ok).toBe(false);
  });
});

describe("food diary", () => {
  it("logs foods by meal, scales portions and totals the day", async () => {
    const ada = await makeUser("ada@example.com");
    const bob = await makeUser("bob@example.com");
    const oats = (await searchFoods(ada.id, "oats rolled"))[0];
    const yogurt = (await searchFoods(ada.id, "yogurt greek plain nonfat"))[0];
    expect((await logFood(ada.id, { date: "2026-12-16", meal: "breakfast", foodId: oats.id, grams: "60" })).ok).toBe(true);
    expect((await logFood(ada.id, { date: "2026-12-16", meal: "snack", foodId: yogurt.id, grams: "150" })).ok).toBe(true);
    expect((await logFood(ada.id, { date: "2026-12-16", meal: "brunch", foodId: oats.id, grams: "60" })).ok).toBe(false);
    expect((await logFood(ada.id, { date: "2026-12-16", meal: "lunch", foodId: oats.id, grams: "0" })).ok).toBe(false);
    expect((await logFood(ada.id, { date: "16/12/2026", meal: "lunch", foodId: oats.id, grams: "50" })).ok).toBe(false);
    expect((await logFood(ada.id, { date: "2026-12-16", meal: "lunch", foodId: "nope", grams: "50" })).ok).toBe(false);

    let day = await getDay(ada.id, "2026-12-16");
    const expected = macrosFor(oats, 60).kcal + macrosFor(yogurt, 150).kcal;
    expect(day.count).toBe(2);
    expect(day.totals.kcal).toBeCloseTo(expected, 0);
    expect(day.meals.map((m) => m.items.length)).toEqual([1, 0, 0, 1]);
    const entry = day.meals[0].items[0];
    expect(entry.kcal).toBeCloseTo(227.4, 1);
    expect(entry.proteinG).toBeCloseTo(8.1, 1);

    expect((await updateEntryGrams(bob.id, entry.id, "120")).ok).toBe(false);
    expect((await deleteEntry(bob.id, entry.id)).ok).toBe(false);
    expect((await updateEntryGrams(ada.id, entry.id, "120")).ok).toBe(true);
    day = await getDay(ada.id, "2026-12-16");
    expect(day.meals[0].items[0].kcal).toBeCloseTo(454.8, 1);
    expect((await getDay(bob.id, "2026-12-16")).count).toBe(0);

    const days = await history(ada.id, 7, new Date("2026-12-18T09:00:00Z"));
    expect(days.map((d) => d.date)).toEqual(["2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
    expect(days.map((d) => d.items)).toEqual([0, 0, 0, 0, 2, 0, 0]);
    expect((await recentFoods(ada.id)).map((f) => f.name).sort()).toEqual([oats.name, yogurt.name].sort());

    expect((await deleteEntry(ada.id, entry.id)).ok).toBe(true);
    expect((await getDay(ada.id, "2026-12-16")).count).toBe(1);
  });

  it("keeps a diary entry when its custom food is deleted", async () => {
    const ada = await makeUser("ada@example.com");
    const made = await saveCustomFood(ada.id, null, customFood);
    if (!made.ok) throw new Error("save failed");
    await logFood(ada.id, { date: "2026-12-16", meal: "snack", foodId: made.foodId, grams: "60" });
    await deleteCustomFood(ada.id, made.foodId);
    const day = await getDay(ada.id, "2026-12-16");
    expect([day.meals[3].items[0].foodName, day.meals[3].items[0].foodId, day.totals.kcal]).toEqual(["Protein bar", null, 228]);
  });

  it("falls back to today for a bad date", () => {
    const today = new Date("2026-12-16T09:00:00Z");
    expect(cleanDate("2026-12-01", today)).toBe("2026-12-01");
    expect(cleanDate("yesterday", today)).toBe("2026-12-16");
    expect(cleanDate(undefined, today)).toBe("2026-12-16");
    expect(cleanDate("2026-13-45", today)).toBe("2026-12-16");
  });
});

describe("recipes", () => {
  it("calculates nutrition from the ingredients", async () => {
    const recipes = await listRecipes();
    expect(recipes.length).toBe(seedRecipes.length);
    for (const r of recipes) {
      expect(r.ingredients.length).toBeGreaterThanOrEqual(2);
      expect(r.perServing.kcal).toBeGreaterThan(100);
      expect(r.perServing.kcal).toBeLessThan(900);
      expect(r.total.kcal).toBeCloseTo(r.ingredients.reduce((s, i) => s + i.macros.kcal, 0), 5);
      expect(r.ingredients.every((i) => Number.isInteger(i.fdcId))).toBe(true);
    }
    const bowl = (await getRecipe("chicken-rice-and-broccoli-bowl"))!;
    // 150 g chicken (112) + 200 g rice (130) + 150 g broccoli (31) + 8 g oil (884) + 10 g lemon juice (22) + 3 g garlic (143)
    expect(bowl.perServing.kcal).toBeCloseTo(168 + 260 + 46.5 + 70.72 + 2.2 + 4.29, 1);
    const bolognese = (await getRecipe("turkey-bolognese"))!;
    expect(bolognese.perServing.kcal).toBeCloseTo(bolognese.total.kcal / 2, 5);
    expect(await getRecipe("nope")).toBeNull();
  });

  it("filters by meal, diet and allergens", async () => {
    expect((await listRecipes({ meal: "snack" })).every((r) => r.mealType === "snack")).toBe(true);
    const vegan = await listRecipes({ diet: "vegan" });
    expect(vegan.length).toBeGreaterThanOrEqual(8);
    expect(vegan.some((r) => r.slug === "turkey-bolognese" || r.slug === "overnight-oats-with-blueberries")).toBe(false);
    for (const meal of ["breakfast", "lunch", "dinner", "snack"]) expect(vegan.some((r) => r.mealType === meal)).toBe(true);
    expect((await listRecipes({ diet: "pescatarian" })).some((r) => r.slug === "baked-salmon-with-sweet-potato")).toBe(true);
    expect((await listRecipes({ diet: "vegetarian" })).some((r) => r.slug === "baked-salmon-with-sweet-potato")).toBe(false);
    expect((await listRecipes({ excludeAllergens: ["milk", "soy"] })).some((r) => r.allergens.includes("milk") || r.allergens.includes("soy"))).toBe(false);
    expect(suitsDiet({ diets: ["vegetarian", "pescatarian"] }, "vegan")).toBe(false);
  });

  it("adds a recipe serving to the diary", async () => {
    const ada = await makeUser("ada@example.com");
    const recipe = (await getRecipe("apple-with-peanut-butter"))!;
    expect((await logRecipe(ada.id, { slug: recipe.slug, date: "2026-12-16", meal: "snack", servings: "2" })).ok).toBe(true);
    expect((await logRecipe(ada.id, { slug: recipe.slug, date: "2026-12-16", meal: "snack", servings: "0" })).ok).toBe(false);
    expect((await logRecipe(ada.id, { slug: "nope", date: "2026-12-16", meal: "snack", servings: "1" })).ok).toBe(false);
    const day = await getDay(ada.id, "2026-12-16");
    expect(day.meals[3].items[0].foodName).toBe("Apple with Peanut Butter (2 servings)");
    expect(day.totals.kcal).toBeCloseTo(recipe.perServing.kcal * 2, 0);
    expect(day.meals[3].items[0].grams).toBe(420);
  });
});

describe("meal plans", () => {
  async function ready(email: string, overrides: Record<string, unknown> = {}) {
    const user = await makeUser(email);
    await updateProfile(user.id, body);
    await saveNutritionProfile(user.id, { ...prefs, ...overrides });
    return user;
  }

  it("rotates recipes and sizes servings in halves", () => {
    const recipes = [
      { id: "b1", mealType: "breakfast", perServing: { kcal: 500, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 } },
      { id: "b2", mealType: "breakfast", perServing: { kcal: 300, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 } },
      { id: "d1", mealType: "dinner", perServing: { kcal: 100, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 } },
    ];
    const plan = buildMealPlan(recipes, 3, 2000);
    expect(plan.missingMeals).toEqual(["lunch", "snack"]);
    expect(plan.items.filter((i) => i.meal === "breakfast").map((i) => [i.day, i.recipeId, i.servings])).toEqual([[0, "b1", 1], [1, "b2", 1.5], [2, "b1", 1]]);
    expect(plan.items.find((i) => i.meal === "dinner")?.servings).toBe(3);
  });

  it("needs a nutrition profile", async () => {
    const ada = await makeUser("ada@example.com");
    expect((await generateMealPlan(ada.id, { days: 7 })).ok).toBe(false);
  });

  it("generates a weekly plan near the calorie target, with a shopping list", async () => {
    const ada = await ready("ada@example.com");
    expect((await generateMealPlan(ada.id, { days: 3 })).ok).toBe(false);
    const res = await generateMealPlan(ada.id, { days: 7 });
    if (!res.ok) throw new Error("generate failed");
    const plan = (await getMealPlan(ada.id, res.planId))!;
    expect(plan.targetKcal).toBe(2760);
    expect(plan.dayList.length).toBe(7);
    for (const day of plan.dayList) {
      expect(day.items.map((i) => i.meal)).toEqual(["breakfast", "lunch", "dinner", "snack"]);
      expect(Math.abs(day.totals.kcal - 2760)).toBeLessThan(2760 * 0.2);
    }
    expect(new Set(plan.dayList.map((d) => d.items[2].recipe.slug)).size).toBeGreaterThan(3);
    expect(plan.shoppingList.length).toBeGreaterThan(20);
    expect(plan.shoppingList.every((s) => s.grams >= 5 && s.grams % 5 === 0)).toBe(true);
    const names = plan.shoppingList.map((s) => s.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it("respects diet and allergies", async () => {
    const vera = await ready("vera@example.com", { diet: "vegan", allergens: ["peanuts"] });
    const res = await generateMealPlan(vera.id, { days: 7 });
    if (!res.ok) throw new Error("generate failed");
    const plan = (await getMealPlan(vera.id, res.planId))!;
    const used = plan.dayList.flatMap((d) => d.items.map((i) => i.recipe));
    expect(used.length).toBe(28);
    expect(used.every((r) => r.diets.includes("vegan") && !r.allergens.includes("peanuts"))).toBe(true);
  });

  it("can be customised by its owner only", async () => {
    const ada = await ready("ada@example.com");
    const bob = await ready("bob@example.com");
    const res = await generateMealPlan(ada.id, { days: 1 });
    if (!res.ok) throw new Error("generate failed");
    let plan = (await getMealPlan(ada.id, res.planId))!;
    const item = plan.dayList[0].items[0];
    const other = (await listRecipes({ meal: "breakfast" })).find((r) => r.id !== item.recipeId)!;

    expect(await getMealPlan(bob.id, plan.id)).toBeNull();
    expect((await updateItem(bob.id, item.id, { recipeId: other.id, servings: "1" })).ok).toBe(false);
    expect((await removeItem(bob.id, item.id)).ok).toBe(false);
    expect((await addItem(bob.id, plan.id, { day: 0, meal: "snack", recipeId: other.id })).ok).toBe(false);
    expect((await renameMealPlan(bob.id, plan.id, "Mine")).ok).toBe(false);
    expect((await deleteMealPlan(bob.id, plan.id)).ok).toBe(false);

    expect((await updateItem(ada.id, item.id, { recipeId: other.id, servings: "2.5" })).ok).toBe(true);
    expect((await updateItem(ada.id, item.id, { recipeId: other.id, servings: "40" })).ok).toBe(false);
    expect((await removeItem(ada.id, plan.dayList[0].items[3].id)).ok).toBe(true);
    expect((await addItem(ada.id, plan.id, { day: 0, meal: "lunch", recipeId: other.id })).ok).toBe(true);
    expect((await addItem(ada.id, plan.id, { day: 1, meal: "lunch", recipeId: other.id })).ok).toBe(false);
    expect((await renameMealPlan(ada.id, plan.id, "Cutting day")).ok).toBe(true);
    plan = (await getMealPlan(ada.id, plan.id))!;
    expect(plan.name).toBe("Cutting day");
    expect(plan.dayList[0].items.map((i) => i.meal)).toEqual(["breakfast", "lunch", "lunch", "dinner"]);
    expect([plan.dayList[0].items[0].recipe.id, plan.dayList[0].items[0].servings]).toEqual([other.id, 2.5]);
    expect((await deleteMealPlan(ada.id, plan.id)).ok).toBe(true);
    expect(await listMealPlans(ada.id)).toEqual([]);
  });

  it("deletes one member's nutrition data only", async () => {
    const ada = await ready("ada@example.com");
    const bob = await ready("bob@example.com");
    for (const u of [ada, bob]) {
      const food = await saveCustomFood(u.id, null, customFood);
      if (!food.ok) throw new Error("save failed");
      await logFood(u.id, { date: "2026-12-16", meal: "snack", foodId: food.foodId, grams: "60" });
      await generateMealPlan(u.id, { days: 1 });
    }
    await deleteNutritionData(ada.id);
    expect([(await getDay(ada.id, "2026-12-16")).count, (await listMealPlans(ada.id)).length, (await listCustomFoods(ada.id)).length]).toEqual([0, 0, 0]);
    expect([(await getDay(bob.id, "2026-12-16")).count, (await listMealPlans(bob.id)).length, (await listCustomFoods(bob.id)).length]).toEqual([1, 1, 1]);
    expect(await foodDatabaseSize()).toBe(381);
  });
});

describe("nutrition administration", () => {
  const recipe = { name: "Rice and Beans", slug: "rice-and-beans", description: "Brown rice with black beans.", mealType: "lunch", servings: "2", prepMinutes: "15", instructions: "Warm the rice.\nWarm the beans.\n\nServe together.", diets: ["vegan", "vegetarian", "pescatarian"], allergens: [] };

  it("is closed to ordinary members", async () => {
    const ada = await makeUser("ada@example.com");
    await expect(listSharedFoods(ada, "")).rejects.toThrow();
    await expect(nutritionOverview(ada)).rejects.toThrow();
    await expect(saveSharedFood(ada, null, customFood)).rejects.toThrow();
    await expect(deleteSharedFood(ada, "x")).rejects.toThrow();
    await expect(saveRecipe(ada, null, recipe)).rejects.toThrow();
    await expect(setRecipeStatus(ada, "x", "draft")).rejects.toThrow();
    await expect(deleteRecipe(ada, "x")).rejects.toThrow();
    await expect(addIngredient(ada, "x", {})).rejects.toThrow();
    await expect(removeIngredient(ada, "x", "y")).rejects.toThrow();
  });

  it("manages shared foods", async () => {
    const admin = await makeUser("root@example.com", "admin");
    const ada = await makeUser("ada@example.com");
    expect((await saveSharedFood(admin, null, { ...customFood, name: "House granola" })).ok).toBe(true);
    const [granola] = await listSharedFoods(admin, "house granola");
    expect([granola.source, granola.ownerId]).toEqual(["admin", null]);
    expect((await searchFoods(ada.id, "granola"))[0].id).toBe(granola.id);
    expect((await saveSharedFood(admin, granola.id, { ...customFood, name: "House granola", kcal: "410" })).ok).toBe(true);
    expect((await listSharedFoods(admin, "house granola"))[0].kcal).toBe(410);
    expect((await nutritionOverview(admin)).foods).toEqual({ usda: 381, admin: 1, custom: 0 });
    const oats = (await listSharedFoods(admin, "oats whole grain rolled"))[0];
    expect((await deleteSharedFood(admin, oats.id)).ok).toBe(false);
    expect((await deleteSharedFood(admin, granola.id)).ok).toBe(true);
    const mine = await saveCustomFood(ada.id, null, customFood);
    if (!mine.ok) throw new Error("save failed");
    expect((await deleteSharedFood(admin, mine.foodId)).ok).toBe(false);
    expect((await saveSharedFood(admin, mine.foodId, customFood)).ok).toBe(false);
  });

  it("creates a recipe as a draft and publishes it once it has ingredients", async () => {
    const admin = await makeUser("root@example.com", "admin");
    expect((await saveRecipe(admin, null, { ...recipe, slug: "Bad Slug" })).ok).toBe(false);
    expect((await saveRecipe(admin, null, { ...recipe, slug: "turkey-bolognese" })).ok).toBe(false);
    expect((await saveRecipe(admin, null, recipe)).ok).toBe(true);
    expect(await getRecipe("rice-and-beans")).toBeNull();
    const draft = (await getRecipe("rice-and-beans", { includeDrafts: true }))!;
    expect([draft.status, draft.instructions.length, draft.ingredients.length]).toEqual(["draft", 3, 0]);
    expect((await setRecipeStatus(admin, draft.id, "published")).ok).toBe(false);

    const rice = (await listSharedFoods(admin, "rice brown cooked"))[0];
    const beans = (await listSharedFoods(admin, "beans black canned"))[0];
    expect((await addIngredient(admin, draft.id, { foodId: rice.id, grams: "360", label: "Cooked brown rice" })).ok).toBe(true);
    expect((await addIngredient(admin, draft.id, { foodId: beans.id, grams: "300", label: "Black beans" })).ok).toBe(true);
    expect((await addIngredient(admin, draft.id, { foodId: beans.id, grams: "0", label: "Black beans" })).ok).toBe(false);
    expect((await setRecipeStatus(admin, draft.id, "published")).ok).toBe(true);
    const live = (await getRecipe("rice-and-beans"))!;
    expect(live.perServing.kcal).toBeCloseTo((3.6 * 123 + 3 * 115) / 2, 1);
    expect((await saveRecipe(admin, live.id, { ...recipe, name: "Rice & Beans", servings: "3" })).ok).toBe(true);
    expect((await getRecipe("rice-and-beans"))!.servings).toBe(3);

    expect((await removeIngredient(admin, live.id, rice.id)).ok).toBe(true);
    expect((await removeIngredient(admin, live.id, beans.id)).ok).toBe(true);
    expect(await getRecipe("rice-and-beans")).toBeNull();
    expect((await deleteRecipe(admin, live.id)).ok).toBe(true);
    expect(await getRecipe("rice-and-beans", { includeDrafts: true })).toBeNull();
  });
});
