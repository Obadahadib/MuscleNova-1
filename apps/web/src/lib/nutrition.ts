/** Nutrition vocabularies and the target estimate. Pure functions, safe to import in the browser. */

export const MEALS = ["breakfast", "lunch", "dinner", "snack"] as const;
export type Meal = (typeof MEALS)[number];
export const MEAL_LABELS: Record<Meal, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks" };

export const ACTIVITY_LEVELS = ["sedentary", "light", "moderate", "active", "very_active"] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];
export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: "Sedentary — desk job, little walking",
  light: "Lightly active — some walking most days",
  moderate: "Moderately active — on your feet part of the day",
  active: "Active — physical job or a lot of daily movement",
  very_active: "Very active — heavy physical work most days",
};
/** Standard activity multipliers applied to resting energy use. */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9 };

export const NUTRITION_GOALS = ["lose", "maintain", "gain"] as const;
export type NutritionGoal = (typeof NUTRITION_GOALS)[number];
export const NUTRITION_GOAL_LABELS: Record<NutritionGoal, string> = { lose: "Lose body fat", maintain: "Maintain weight", gain: "Gain muscle" };

export const DIETS = ["none", "pescatarian", "vegetarian", "vegan"] as const;
export type Diet = (typeof DIETS)[number];
export const DIET_LABELS: Record<Diet, string> = { none: "No preference", pescatarian: "Pescatarian", vegetarian: "Vegetarian", vegan: "Vegan" };

export const ALLERGENS = ["milk", "eggs", "fish", "shellfish", "tree_nuts", "peanuts", "wheat", "soy", "sesame"] as const;
export type Allergen = (typeof ALLERGENS)[number];
export const ALLERGEN_LABELS: Record<Allergen, string> = { milk: "Milk", eggs: "Eggs", fish: "Fish", shellfish: "Shellfish", tree_nuts: "Tree nuts", peanuts: "Peanuts", wheat: "Wheat (gluten)", soy: "Soy", sesame: "Sesame" };

export const SEXES = ["male", "female"] as const;

export type Macros = { kcal: number; proteinG: number; carbsG: number; fatG: number; fiberG: number };
export const ZERO: Macros = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 };

export function addMacros(a: Macros, b: Macros): Macros {
  return { kcal: a.kcal + b.kcal, proteinG: a.proteinG + b.proteinG, carbsG: a.carbsG + b.carbsG, fatG: a.fatG + b.fatG, fiberG: a.fiberG + b.fiberG };
}

export function scaleMacros(m: Macros, factor: number): Macros {
  return { kcal: m.kcal * factor, proteinG: m.proteinG * factor, carbsG: m.carbsG * factor, fatG: m.fatG * factor, fiberG: m.fiberG * factor };
}

/** Nutrients for a weight of a food whose values are stored per 100 g. Unreported values count as zero. */
export function macrosFor(food: { kcal: number; proteinG: number | null; carbsG: number | null; fatG: number | null; fiberG: number | null }, grams: number): Macros {
  const f = grams / 100;
  return { kcal: food.kcal * f, proteinG: (food.proteinG ?? 0) * f, carbsG: (food.carbsG ?? 0) * f, fatG: (food.fatG ?? 0) * f, fiberG: (food.fiberG ?? 0) * f };
}

export function ageOn(dateOfBirth: string, today = new Date()): number {
  const dob = new Date(dateOfBirth + "T00:00:00Z");
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  const beforeBirthday = today.getUTCMonth() < dob.getUTCMonth() || (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export type TargetInput = { sex: string | null; age: number; heightCm: number; weightKg: number; activity: ActivityLevel; goal: NutritionGoal };

export type Targets = {
  restingKcal: number;
  maintenanceKcal: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterLitres: number;
  /** Plain-language notes on how the numbers were reached and any adjustments made. */
  notes: string[];
};

/**
 * Daily targets from the Mifflin-St Jeor resting-energy equation and standard activity multipliers.
 * These are population estimates: an individual's real needs can differ by several hundred calories.
 */
export function estimateTargets(input: TargetInput): Targets {
  const notes: string[] = [];
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  let resting: number;
  if (input.sex === "male") resting = base + 5;
  else if (input.sex === "female") resting = base - 161;
  else {
    resting = base - 78;
    notes.push("Sex was not given, so the resting-energy estimate is the average of the male and female formulas. It may be off by about 80 calories either way.");
  }
  const maintenance = resting * ACTIVITY_FACTORS[input.activity];

  let goal = input.goal;
  if (input.age < 18 && goal === "lose") {
    goal = "maintain";
    notes.push("You are under 18, so MuscleNova does not calculate a calorie deficit. Targets are set at maintenance. Please talk to a doctor or registered dietitian before trying to lose weight.");
  }
  let kcal = goal === "lose" ? maintenance * 0.85 : goal === "gain" ? maintenance * 1.1 : maintenance;
  if (goal === "lose") notes.push("The target is 15% below estimated maintenance, a moderate deficit.");
  if (goal === "gain") notes.push("The target is 10% above estimated maintenance, a modest surplus.");
  if (kcal < resting) {
    kcal = resting;
    notes.push("The target was raised to your estimated resting energy use, which is the lowest this calculator will suggest.");
  }

  const proteinPerKg = goal === "lose" ? 2.0 : goal === "gain" ? 1.8 : 1.6;
  // At a high body weight, grams per kg overshoots: cap protein at 35% of calories so the three macronutrients still add up.
  const proteinCap = (kcal * 0.35) / 4;
  const proteinG = Math.min(proteinPerKg * input.weightKg, proteinCap);
  const fatG = Math.min(Math.max((kcal * 0.25) / 9, 0.6 * input.weightKg), (kcal * 0.4) / 9);
  const carbsG = Math.max(0, (kcal - proteinG * 4 - fatG * 9) / 4);
  notes.push(
    proteinG < proteinPerKg * input.weightKg
      ? `Protein would be ${proteinPerKg} g per kg of body weight, but at your weight that is more than a balanced diet at this calorie level allows, so it is limited to 35% of calories. Fat is about a quarter of calories and carbohydrate makes up the rest.`
      : `Protein is set at ${proteinPerKg} g per kg of body weight, fat at about a quarter of calories, and carbohydrate makes up the rest.`,
  );

  return {
    restingKcal: Math.round(resting),
    maintenanceKcal: Math.round(maintenance),
    kcal: Math.round(kcal / 10) * 10,
    proteinG: Math.round(proteinG),
    carbsG: Math.round(carbsG),
    fatG: Math.round(fatG),
    fiberG: Math.round((kcal / 1000) * 14),
    waterLitres: Math.round(input.weightKg * 0.035 * 10) / 10,
    notes,
  };
}

export const round = (n: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export const USDA_CITATION = "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central (Foundation Foods and SR Legacy). fdc.nal.usda.gov. Retrieved 16 December 2026.";
