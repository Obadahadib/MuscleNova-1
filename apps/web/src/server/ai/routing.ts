/**
 * Coach routing: works out which of the five categories a question is about,
 * so a coach asked about another coach's area can hand the member over.
 * Pure and deterministic — it runs before any model is called.
 */
import { CATEGORY_SLUGS, type CategorySlug } from "../library/taxonomy";
import { normalise } from "./safety";

const LEXICON: Record<CategorySlug, string[]> = {
  arms: ["arm", "bicep", "biceps", "tricep", "triceps", "forearm", "brachialis", "brachioradialis", "curl", "pushdown", "skull crusher", "triceps extension", "wrist curl", "arm day"],
  shoulders: ["shoulder", "delt", "deltoid", "rotator cuff", "overhead press", "shoulder press", "military press", "lateral raise", "front raise", "face pull", "rear delt", "upright row"],
  chest: ["chest", "pec", "pectoral", "pectoralis", "bench", "bench press", "push up", "pushup", "press up", "fly", "flye", "flies", "chest dip", "incline press", "chest day"],
  back: ["back", "lat", "latissimus", "trap", "trapezius", "rhomboid", "row", "pull up", "pullup", "chin up", "pulldown", "deadlift", "erector", "spinal erector", "lower back", "upper back", "back extension", "shrug", "back day"],
  legs: ["leg", "quad", "quadricep", "quadriceps", "hamstring", "glute", "gluteus", "calf", "calves", "adductor", "abductor", "squat", "back squat", "front squat", "lunge", "leg press", "leg curl", "leg extension", "hip thrust", "romanian deadlift", "stiff leg deadlift", "calf raise", "lower body", "leg day"],
};

export type NamedItem = { slug: string; name: string; categorySlug: string };
export type RouteResult = {
  scores: Record<CategorySlug, number>;
  /** The category the question most clearly belongs to, or null for a general question. */
  best: CategorySlug | null;
  muscles: NamedItem[];
  exercises: NamedItem[];
};

type Term = { text: string; category: CategorySlug; weight: number; muscle?: NamedItem; exercise?: NamedItem };

function isCategory(value: string): value is CategorySlug {
  return (CATEGORY_SLUGS as readonly string[]).includes(value);
}

export function classifyQuestion(question: string, library: { muscles: NamedItem[]; exercises: NamedItem[] }): RouteResult {
  const terms: Term[] = [];
  for (const category of CATEGORY_SLUGS) for (const word of LEXICON[category]) terms.push({ text: word, category, weight: word.includes(" ") ? 2 : 1 });
  for (const m of library.muscles) if (isCategory(m.categorySlug)) terms.push({ text: m.name, category: m.categorySlug, weight: 3, muscle: m });
  for (const e of library.exercises) if (isCategory(e.categorySlug)) terms.push({ text: e.name, category: e.categorySlug, weight: 4, exercise: e });
  // Longest first, so "back squat" is read as a leg exercise before "back" can count for the Back Coach.
  terms.sort((a, b) => b.text.length - a.text.length || b.weight - a.weight);

  let text = normalise(question);
  const scores = Object.fromEntries(CATEGORY_SLUGS.map((c) => [c, 0])) as Record<CategorySlug, number>;
  const muscles: NamedItem[] = [];
  const exercises: NamedItem[] = [];
  for (const term of terms) {
    const base = normalise(term.text).trim();
    if (!base) continue;
    for (const form of [base, base + "s"]) {
      const needle = ` ${form} `;
      if (!text.includes(needle)) continue;
      text = text.split(needle).join("  ");
      scores[term.category] += term.weight;
      if (term.muscle) muscles.push(term.muscle);
      if (term.exercise) exercises.push(term.exercise);
    }
  }
  let best: CategorySlug | null = null;
  for (const c of CATEGORY_SLUGS) if (scores[c] > 0 && (best === null || scores[c] > scores[best])) best = c;
  return { scores, best, muscles, exercises };
}

/** The coach to hand over to, or null when this coach should answer. */
export function redirectTarget(coachSlug: string, route: RouteResult): CategorySlug | null {
  if (!isCategory(coachSlug) || route.best === null) return null;
  if (route.scores[coachSlug] > 0) return null; // The question touches this coach's own area.
  return route.best;
}
