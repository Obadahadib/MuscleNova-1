/** Fixed vocabularies for onboarding, workout plans and tracking. Safe to import in the browser. */

export const SPLITS = ["full_body", "upper_lower", "push_pull_legs", "body_part", "custom"] as const;
export type Split = (typeof SPLITS)[number];
export const SPLIT_CHOICES = ["auto", ...SPLITS] as const;
export type SplitChoice = (typeof SPLIT_CHOICES)[number];

export const SPLIT_LABELS: Record<SplitChoice, string> = {
  auto: "Choose for me",
  full_body: "Full Body",
  upper_lower: "Upper/Lower",
  push_pull_legs: "Push/Pull/Legs",
  body_part: "Body-part split",
  custom: "Custom split (I will build it myself)",
};

export const LOCATIONS = ["gym", "home"] as const;
export type TrainingLocation = (typeof LOCATIONS)[number];

export const SESSION_MINUTES = [30, 45, 60, 75, 90] as const;

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** Equipment usually found in a commercial gym: everything in the library. */
export const HOME_DEFAULT_EQUIPMENT = ["bodyweight"];

export const GOAL_LABELS: Record<string, string> = {
  hypertrophy: "Muscle hypertrophy",
  strength: "Strength",
  general_fitness: "General fitness",
  maintenance: "Muscle maintenance",
  consistency: "Improved training consistency",
};

export const CATEGORY_LABELS: Record<string, string> = { arms: "Arms", shoulders: "Shoulders", chest: "Chest", back: "Back", legs: "Legs" };

export const LIMITS = { plansPerUser: 20, daysPerPlan: 7, exercisesPerDay: 12, setsPerExercise: 10 } as const;

export function formatRest(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m} min ${s} s` : `${m} min`;
}

export function formatReps(min: number, max: number): string {
  return min === max ? String(min) : `${min}–${max}`;
}

/** Monday of the week that contains `d`, as YYYY-MM-DD (UTC). */
export function weekStart(d: Date): string {
  const day = (d.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return monday.toISOString().slice(0, 10);
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function shortDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function longDate(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}
