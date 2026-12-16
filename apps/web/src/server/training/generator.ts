/**
 * Workout plan generator.
 *
 * This is a set of fixed, readable rules, not an AI model. Given the same answers
 * and the same exercise library it always produces the same plan, and it records
 * the reasons for each decision so the member can see why the plan looks as it does.
 */
import { CATEGORY_LABELS, GOAL_LABELS, SPLIT_LABELS, type Split, type SplitChoice } from "@/lib/training";
import type { PlanExplanation } from "@/server/db/schema";

export type LibraryExercise = {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  equipmentSlug: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  mechanics: string;
  movementPattern: string;
};

export type GeneratorInput = {
  experience: "beginner" | "intermediate" | "advanced";
  goal: "hypertrophy" | "strength" | "general_fitness" | "maintenance" | "consistency";
  days: number;
  sessionMinutes: number;
  /** Equipment slugs available. Empty means "everything" (a fully equipped gym). */
  equipment: string[];
  avoided: string[];
  preferred: string[];
  priorities: string[];
  split: SplitChoice;
  hasLimitations: boolean;
};

export type DraftExercise = { exerciseId: string; slug: string; name: string; categorySlug: string; sets: number; repsMin: number; repsMax: number; restSeconds: number };
export type DraftDay = { name: string; weekday: number | null; exercises: DraftExercise[] };
export type DraftPlan = { name: string; split: Split; days: DraftDay[]; explanation: PlanExplanation };

type Slot = { category: string; patterns: string[]; mechanics?: "compound" | "isolation"; label: string };
const slot = (category: string, label: string, patterns: string[], mechanics?: "compound" | "isolation"): Slot => ({ category, label, patterns, mechanics });

const S = {
  squat: slot("legs", "a squat or leg press", ["squat", "lunge"], "compound"),
  hinge: slot("legs", "a hip hinge", ["hip_hinge", "hip_extension"], "compound"),
  lunge: slot("legs", "a single-leg exercise", ["lunge", "squat"], "compound"),
  quads: slot("legs", "a quadriceps isolation", ["knee_extension"]),
  hams: slot("legs", "a hamstring curl", ["knee_flexion", "hip_hinge"]),
  calves: slot("legs", "a calf raise", ["ankle_plantarflexion"]),
  hips: slot("legs", "a hip exercise", ["hip_abduction", "hip_adduction", "hip_extension"]),
  press: slot("chest", "a chest press", ["horizontal_push"], "compound"),
  press2: slot("chest", "a second chest press", ["horizontal_push", "vertical_push"], "compound"),
  fly: slot("chest", "a chest fly", ["shoulder_horizontal_adduction", "horizontal_push"]),
  overhead: slot("shoulders", "an overhead press", ["vertical_push"], "compound"),
  lateral: slot("shoulders", "a lateral raise", ["shoulder_abduction"]),
  rear: slot("shoulders", "a rear-shoulder exercise", ["shoulder_horizontal_abduction", "horizontal_pull", "shoulder_external_rotation"]),
  pulldown: slot("back", "a vertical pull", ["vertical_pull"], "compound"),
  row: slot("back", "a row", ["horizontal_pull"], "compound"),
  backExtra: slot("back", "an upper- or lower-back exercise", ["scapular_elevation", "spinal_extension", "horizontal_pull"]),
  // On leg days the only back work that belongs is lower-back extension.
  lowerBack: slot("back", "a lower-back exercise", ["spinal_extension"]),
  biceps: slot("arms", "a curl", ["elbow_flexion"]),
  triceps: slot("arms", "a triceps exercise", ["elbow_extension"]),
  forearms: slot("arms", "a forearm exercise", ["wrist_flexion", "elbow_flexion"]),
};

type Template = { name: string; slots: Slot[] };

const T: Record<string, Template> = {
  fullA: { name: "Full Body A", slots: [S.squat, S.press, S.row, S.overhead, S.hams, S.biceps, S.triceps, S.calves] },
  fullB: { name: "Full Body B", slots: [S.hinge, S.pulldown, S.press2, S.lateral, S.lunge, S.triceps, S.biceps, S.rear] },
  fullC: { name: "Full Body C", slots: [S.squat, S.overhead, S.row, S.fly, S.hinge, S.biceps, S.calves, S.lateral] },
  upperA: { name: "Upper A", slots: [S.press, S.row, S.overhead, S.pulldown, S.lateral, S.biceps, S.triceps, S.rear] },
  upperB: { name: "Upper B", slots: [S.pulldown, S.overhead, S.row, S.press2, S.fly, S.triceps, S.biceps, S.lateral] },
  lowerA: { name: "Lower A", slots: [S.squat, S.hinge, S.quads, S.hams, S.calves, S.hips, S.lunge, S.lowerBack] },
  lowerB: { name: "Lower B", slots: [S.hinge, S.lunge, S.hams, S.quads, S.calves, S.hips, S.squat, S.lowerBack] },
  push: { name: "Push", slots: [S.press, S.overhead, S.press2, S.lateral, S.triceps, S.fly, S.triceps, S.lateral] },
  pull: { name: "Pull", slots: [S.pulldown, S.row, S.rear, S.biceps, S.row, S.backExtra, S.biceps, S.pulldown] },
  legs: { name: "Legs", slots: [S.squat, S.hinge, S.lunge, S.hams, S.quads, S.calves, S.hips, S.calves] },
  chest: { name: "Chest", slots: [S.press, S.press2, S.fly, S.press, S.triceps, S.fly, S.triceps, S.press2] },
  back: { name: "Back", slots: [S.pulldown, S.row, S.row, S.pulldown, S.backExtra, S.biceps, S.backExtra, S.biceps] },
  shoulders: { name: "Shoulders", slots: [S.overhead, S.lateral, S.rear, S.lateral, S.overhead, S.rear, S.rear, S.triceps] },
  arms: { name: "Arms", slots: [S.biceps, S.triceps, S.biceps, S.triceps, S.forearms, S.triceps, S.biceps, S.forearms] },
};

function merge(name: string, a: Template, b: Template): Template {
  const slots: Slot[] = [];
  for (let i = 0; i < Math.max(a.slots.length, b.slots.length); i++) {
    if (a.slots[i]) slots.push(a.slots[i]);
    if (b.slots[i]) slots.push(b.slots[i]);
  }
  return { name, slots };
}

const cycle = (list: Template[], n: number): Template[] => Array.from({ length: n }, (_, i) => list[i % list.length]);

const WEEKDAY_SPREAD: Record<number, number[]> = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };

const LEVEL = { beginner: 0, intermediate: 1, advanced: 2 } as const;

type Dose = { sets: [number, number, number]; reps: [number, number]; rest: number };
/** Sets are listed for beginner, intermediate and advanced. */
const DOSE: Record<GeneratorInput["goal"], { compound: Dose; isolation: Dose; summary: string }> = {
  hypertrophy: {
    compound: { sets: [3, 3, 4], reps: [6, 10], rest: 120 },
    isolation: { sets: [2, 3, 3], reps: [10, 15], rest: 75 },
    summary: "moderate to higher repetitions (6–10 on big lifts, 10–15 on isolation work) with enough rest to keep the quality of each set high",
  },
  strength: {
    compound: { sets: [3, 4, 5], reps: [4, 6], rest: 180 },
    isolation: { sets: [2, 3, 3], reps: [8, 12], rest: 90 },
    summary: "lower repetitions (4–6) with long rests on the main lifts, and lighter accessory work afterwards",
  },
  general_fitness: {
    compound: { sets: [2, 3, 3], reps: [8, 12], rest: 90 },
    isolation: { sets: [2, 2, 3], reps: [12, 15], rest: 60 },
    summary: "moderate repetitions (8–15) with shorter rests, covering the whole body evenly",
  },
  maintenance: {
    compound: { sets: [2, 2, 3], reps: [6, 10], rest: 120 },
    isolation: { sets: [2, 2, 2], reps: [10, 15], rest: 75 },
    summary: "fewer sets than a growth plan, kept reasonably heavy, which is usually enough to hold on to muscle",
  },
  consistency: {
    compound: { sets: [2, 3, 3], reps: [8, 12], rest: 90 },
    isolation: { sets: [2, 2, 2], reps: [10, 15], rest: 60 },
    summary: "short, repeatable sessions with moderate repetitions, so that turning up regularly is easy",
  },
};

export function exercisesPerSession(minutes: number, goal: GeneratorInput["goal"]): number {
  const base = minutes <= 30 ? 4 : minutes <= 45 ? 5 : minutes <= 60 ? 6 : minutes <= 75 ? 7 : 8;
  return goal === "consistency" ? Math.max(3, base - 1) : base;
}

export function chooseSplit(input: Pick<GeneratorInput, "days" | "experience" | "split">): { split: Split; reason: string; warning?: string } {
  const d = input.days;
  if (input.split !== "auto") {
    const label = SPLIT_LABELS[input.split];
    if (input.split === "body_part" && d < 3) return { split: "full_body", reason: `You asked for a body-part split, but with ${d} training ${d === 1 ? "day" : "days"} each muscle would be trained too rarely, so this plan uses Full Body instead.`, warning: "A body-part split needs at least three training days." };
    let warning: string | undefined;
    if (input.split === "full_body" && d > 4) warning = "Full-body training on more than four days a week leaves little recovery time between sessions.";
    if (input.split === "push_pull_legs" && d < 3) warning = "Push/Pull/Legs needs three days to cover the whole body; with fewer, some muscles are missed each week.";
    if (input.split === "upper_lower" && d < 2) warning = "Upper/Lower needs two days to cover the whole body.";
    return { split: input.split, reason: `You chose the ${label} split.`, warning };
  }
  if (d <= 3) return { split: "full_body", reason: `You train ${d} ${d === 1 ? "day" : "days"} a week, so each session covers the whole body. That way every muscle group is still trained ${d === 1 ? "each week" : `${d} times a week`}.` };
  if (d === 4) return { split: "upper_lower", reason: "You train 4 days a week, so the plan alternates upper-body and lower-body days. Each muscle group is trained twice a week with a rest day in between." };
  if (d === 5)
    return input.experience === "advanced"
      ? { split: "body_part", reason: "You train 5 days a week and are an advanced lifter, so each day focuses on one muscle group with more exercises for it." }
      : { split: "upper_lower", reason: "You train 5 days a week. The plan alternates upper-body and lower-body days, which trains every muscle group at least twice a week without needing very long sessions." };
  return { split: "push_pull_legs", reason: `You train ${d} days a week, so the plan rotates pushing muscles, pulling muscles and legs. Each group is trained about twice a week.` };
}

function templatesFor(split: Split, days: number): Template[] {
  switch (split) {
    case "full_body":
      return cycle([T.fullA, T.fullB, T.fullC], days);
    case "upper_lower":
      return cycle([T.upperA, T.lowerA, T.upperB, T.lowerB], days);
    case "push_pull_legs":
      return cycle([T.push, T.pull, T.legs], days);
    case "body_part":
      if (days === 3) return [merge("Chest & Shoulders", T.chest, T.shoulders), merge("Back & Arms", T.back, T.arms), T.legs];
      if (days === 4) return [T.chest, T.back, T.legs, merge("Shoulders & Arms", T.shoulders, T.arms)];
      return cycle([T.chest, T.back, T.legs, T.shoulders, T.arms], days);
    case "custom":
      return [];
  }
}

function estimateMinutes(exercises: DraftExercise[]): number {
  const seconds = exercises.reduce((sum, e) => sum + e.sets * (e.restSeconds + 40), 0);
  return Math.round(seconds / 60) + 5;
}

export function buildPlan(input: GeneratorInput, library: LibraryExercise[]): DraftPlan {
  const choice = chooseSplit(input);
  let split = choice.split;
  const warnings: string[] = choice.warning ? [choice.warning] : [];
  const reasons: string[] = [choice.reason];

  if (split === "custom") {
    return {
      name: "My custom plan",
      split,
      days: Array.from({ length: input.days }, (_, i) => ({ name: `Day ${i + 1}`, weekday: WEEKDAY_SPREAD[input.days]?.[i] ?? null, exercises: [] })),
      explanation: { reasons: ["You chose to build the plan yourself, so the days start empty. Add exercises to each day."], progression: progressionAdvice(input.goal), weeklySets: {}, warnings },
    };
  }

  const level = LEVEL[input.experience];
  const allowed = (e: LibraryExercise) => input.equipment.length === 0 || e.equipmentSlug === "bodyweight" || input.equipment.includes(e.equipmentSlug);
  const pool = library.filter((e) => allowed(e) && LEVEL[e.difficulty] <= level && !input.avoided.includes(e.slug));
  // Without anything to pull on there are no rows or pull-downs, so upper-body or pulling days would be almost empty.
  // When the split was left to the generator, whole-body sessions make far better use of the few exercises available.
  if (input.split === "auto" && split !== "full_body" && !pool.some((e) => e.movementPattern === "vertical_pull" || e.movementPattern === "horizontal_pull")) {
    split = "full_body";
    reasons[0] = `With the equipment you have there are no pulling exercises to build separate upper-body days around, so each of your ${input.days} sessions covers the whole body instead.`;
  }
  const perSession = exercisesPerSession(input.sessionMinutes, input.goal);
  const dose = DOSE[input.goal];
  const usedThisWeek = new Map<string, number>();
  const missing = new Set<string>();

  const days: DraftDay[] = templatesFor(split, input.days).map((template, dayIndex) => {
    // Take the first slots that fit the session; make room for prioritised muscle groups further down the list.
    const taken = template.slots.slice(0, perSession);
    const rest = template.slots.slice(perSession);
    for (const extra of rest) {
      if (!input.priorities.includes(extra.category)) continue;
      const swapAt = taken.findLastIndex((s) => !input.priorities.includes(s.category) && s.mechanics !== "compound");
      if (swapAt >= 0) taken[swapAt] = extra;
    }

    const usedToday = new Set<string>();
    const exercises: DraftExercise[] = [];
    for (const s of taken) {
      let candidates = pool.filter((e) => e.categorySlug === s.category && s.patterns.includes(e.movementPattern) && !usedToday.has(e.id));
      if (s.mechanics) {
        const strict = candidates.filter((e) => e.mechanics === s.mechanics);
        if (strict.length) candidates = strict;
      }
      if (candidates.length === 0) {
        missing.add(s.label);
        continue;
      }
      const score = (e: LibraryExercise) =>
        s.patterns.indexOf(e.movementPattern) * 10 +
        (usedThisWeek.get(e.id) ?? 0) * 25 +
        (input.preferred.includes(e.slug) ? -100 : 0) +
        (input.goal === "strength" && e.equipmentSlug === "barbell" && e.mechanics === "compound" ? -5 : 0) +
        (level - LEVEL[e.difficulty]) * (input.experience === "beginner" ? 0 : 2);
      candidates.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));
      const pick = candidates[0];
      usedToday.add(pick.id);
      usedThisWeek.set(pick.id, (usedThisWeek.get(pick.id) ?? 0) + 1);
      const d = pick.mechanics === "compound" ? dose.compound : dose.isolation;
      const bonus = input.priorities.includes(pick.categorySlug) ? 1 : 0;
      exercises.push({ exerciseId: pick.id, slug: pick.slug, name: pick.name, categorySlug: pick.categorySlug, sets: Math.min(5, d.sets[level] + bonus), repsMin: d.reps[0], repsMax: d.reps[1], restSeconds: d.rest });
    }
    // Keep the session inside the time the member has.
    while (exercises.length > 3 && estimateMinutes(exercises) > input.sessionMinutes * 1.1) exercises.pop();
    return { name: template.name, weekday: WEEKDAY_SPREAD[input.days]?.[dayIndex] ?? null, exercises };
  });

  const weeklySets: Record<string, number> = {};
  for (const day of days) for (const e of day.exercises) weeklySets[e.categorySlug] = (weeklySets[e.categorySlug] ?? 0) + e.sets;

  reasons.push(`Your main goal is ${GOAL_LABELS[input.goal].toLowerCase()}, so the plan uses ${dose.summary}.`);
  reasons.push(
    input.experience === "beginner"
      ? "You are a beginner, so the plan uses beginner-friendly exercises and a modest number of sets while you learn the movements."
      : input.experience === "intermediate"
        ? "You have intermediate experience, so the plan includes free-weight compound lifts and a moderate number of sets."
        : "You have advanced experience, so the plan includes the most demanding lifts in the library and more sets on the main exercises.",
  );
  reasons.push(`Sessions are planned for about ${input.sessionMinutes} minutes, which fits up to ${perSession} exercises including rest between sets.`);
  reasons.push(input.equipment.length === 0 ? "You have a fully equipped gym, so every exercise in the library was available." : "Only exercises that use the equipment you selected (plus bodyweight exercises) were considered.");
  if (input.priorities.length) reasons.push(`You prioritised ${input.priorities.map((p) => CATEGORY_LABELS[p] ?? p).join(" and ").toLowerCase()}: those exercises get one extra set, and they take the place of other accessory work where the session is full.`);
  if (input.preferred.length) reasons.push("Exercises you marked as preferred were chosen first wherever they fit.");
  if (input.avoided.length) reasons.push("Exercises you asked to avoid were left out.");
  if (input.hasLimitations) warnings.push("You mentioned a training limitation. The generator cannot assess it and did not change the plan because of it. Replace or remove any exercise that is not right for you, and ask a qualified healthcare professional if you are unsure.");
  if (missing.size) warnings.push(`The library has no suitable exercise for ${[...missing].join(", ")} with your equipment and experience level, so those places were left empty. You can add exercises yourself.`);
  if (days.some((d) => d.exercises.length < 3)) warnings.push("Some days have very few exercises, because few exercises in the library fit your equipment, experience level and the exercises you asked to avoid. Add exercises yourself, or change your answers and create a new plan.");
  const longest = Math.max(0, ...days.map((d) => estimateMinutes(d.exercises)));
  if (longest > input.sessionMinutes * 1.1) warnings.push(`The longest session is estimated at about ${Math.round(longest / 5) * 5} minutes, which is more than the ${input.sessionMinutes} minutes you asked for. A session is never cut below three exercises; shorten the rest periods or remove an exercise if you need to.`);

  return { name: `${SPLIT_LABELS[split]} · ${input.days} ${input.days === 1 ? "day" : "days"}`, split, days, explanation: { reasons, progression: progressionAdvice(input.goal), weeklySets, warnings } };
}

function progressionAdvice(goal: GeneratorInput["goal"]): string[] {
  return [
    "Start with weights you can lift for the lowest number of repetitions in the range with good technique and one or two repetitions to spare.",
    "When you reach the top of the repetition range on every set, add the smallest weight increase available at the next session and work back up.",
    goal === "strength" ? "On the main lifts, progress in small steps and keep every repetition technically sound; do not grind out failed repetitions." : "Change one thing at a time: more repetitions first, then more weight. Extra sets are the last thing to add.",
    "If progress stalls for several weeks or you feel run down, an easier week with fewer sets often helps.",
    "This plan is a starting point, not a guarantee. Results depend on consistency, sleep, nutrition and individual response.",
  ];
}

/** Default sets, repetitions and rest for an exercise added by hand. */
export function defaultDose(goal: GeneratorInput["goal"] | null, experience: GeneratorInput["experience"] | null, mechanics: string) {
  const d = DOSE[goal ?? "general_fitness"][mechanics === "compound" ? "compound" : "isolation"];
  return { sets: d.sets[LEVEL[experience ?? "beginner"]], repsMin: d.reps[0], repsMax: d.reps[1], restSeconds: d.rest };
}
