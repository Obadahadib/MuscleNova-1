/**
 * Demo provider. It is NOT an AI model: it assembles a reply from the
 * MuscleNova library and the coach's knowledge notes using fixed rules.
 * Every reply it produces is stored and displayed as a demo response.
 */
import { describeMember } from "../prompt";
import type { KnowledgeExercise } from "../retrieval";
import { normalise } from "../safety";
import type { CoachProvider, ProviderReply, ProviderRequest } from "./types";

const has = (text: string, words: string[]) => words.some((w) => text.includes(` ${w} `));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (items: string[]) => items.map((i) => `- ${i}`).join("\n");

function technique(e: KnowledgeExercise): string {
  return [
    `**${e.name}** — ${e.difficulty}, ${e.mechanics}, ${e.equipment.toLowerCase()}. Main muscle: ${e.primaryMuscle}.`,
    e.description,
    `**Starting position**\n${e.startingPosition}`,
    `**Execution**\n${e.execution.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
    `**Breathing**\n${e.breathing}`,
    e.commonMistakes.length ? `**Common mistakes**\n${list(e.commonMistakes)}` : "",
    e.safety.length ? `**Safety**\n${list(e.safety)}` : "",
    `**Suggested volume**\n${e.recommendedSets} sets of ${e.recommendedReps}, resting ${e.restInterval}. This is general guidance, not a personal prescription.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

function compare(items: KnowledgeExercise[]): string {
  const rows = items.map((e) =>
    [`**${e.name}**`, list([`Main muscle: ${e.primaryMuscle}`, `Also works: ${e.secondaryMuscles.join(", ") || "—"}`, `Equipment: ${e.equipment}`, `Difficulty: ${cap(e.difficulty)}`, `Type: ${cap(e.mechanics)}`, `Suggested: ${e.recommendedSets} sets of ${e.recommendedReps}`])].join("\n"),
  );
  return [`Here is how they compare, using the MuscleNova exercise library:`, ...rows, `Neither is "better" in general. Choose the one that suits your equipment and level and that you can perform with good technique, or use both.`].join("\n\n");
}

export const demoProvider: CoachProvider = {
  id: "demo",
  async generate(req: ProviderRequest): Promise<ProviderReply> {
    const { coach, knowledge, member } = req;
    const text = normalise(req.question);
    const area = coach.slug;
    const meta: NonNullable<ProviderReply["meta"]> = {};
    let body: string;

    const named = knowledge.namedExercises;
    const level = member.profile?.experience ?? null;
    const allowed = level === "beginner" ? ["beginner"] : level === "intermediate" ? ["beginner", "intermediate"] : ["beginner", "intermediate", "advanced"];
    const wantsList = has(text, ["recommend", "recommendation", "recommendations", "suggest", "best", "exercises", "which exercise", "what exercise", "what should", "routine", "workout", "program", "programme", "plan"]);

    const wantsResearch = has(text, ["research", "study", "studies", "article", "articles", "evidence", "science", "scientific", "paper", "papers"]);

    if (named.length >= 2) {
      body = compare(named.slice(0, 4));
      meta.exercises = named.slice(0, 4).map((e) => ({ slug: e.slug, name: e.name }));
    } else if (named.length === 1) {
      body = technique(named[0]);
      meta.exercises = [{ slug: named[0].slug, name: named[0].name }];
    } else if (wantsResearch) {
      const picks = knowledge.articles.length ? knowledge.articles : knowledge.areaArticles;
      if (picks.length === 0) {
        body = "MuscleNova's research library has no published articles on that at the moment, and I won't make up studies or references. You can browse everything that is available on the Research page.";
      } else {
        body = [
          knowledge.articles.length ? `These articles in MuscleNova's research library match your question:` : `I couldn't match your question to a specific article, so here are some from MuscleNova's research library that are relevant to ${area} training:`,
          ...picks.map((a) => `**${a.title}**
${a.journal}${a.year ? `, ${a.year}` : ""}
${a.summary}`),
          `Open an article below for its key findings, limitations and a link to the original publication. The summaries are MuscleNova's own, written from the published abstracts, and have not been expert-reviewed. I only point to studies that are in the library.`,
        ].join("\n\n");
        meta.articles = picks.map((a) => ({ slug: a.slug, title: a.title }));
      }
    } else if (knowledge.notes.length > 0 && !(wantsList && knowledge.muscles.length > 0)) {
      body = knowledge.notes.map((n) => `**${n.title}**\n${n.content}`).join("\n\n");
      if (knowledge.relatedExercises.length) meta.exercises = knowledge.relatedExercises.map((e) => ({ slug: e.slug, name: e.name }));
    } else if (knowledge.relatedExercises.length > 0 && !wantsList) {
      const e = knowledge.relatedExercises[0];
      body = `The closest match in the MuscleNova library is the ${e.name}.\n\n${technique(e)}`;
      meta.exercises = [{ slug: e.slug, name: e.name }];
    } else if (wantsList) {
      const targetNames = knowledge.muscles.map((m) => m.name);
      const pool = knowledge.categoryExercises.filter((e) => allowed.includes(e.difficulty));
      const focused = targetNames.length ? pool.filter((e) => targetNames.includes(e.primaryMuscle) || e.secondaryMuscles.some((s) => targetNames.includes(s))) : pool;
      const picks = (focused.length ? focused : pool).sort((a, b) => (a.mechanics === b.mechanics ? 0 : a.mechanics === "compound" ? -1 : 1)).slice(0, 5);
      body = [
        `Here are ${area} exercises from the MuscleNova library${targetNames.length ? ` for ${targetNames[0].toLowerCase()}` : ""}, chosen for your profile (${describeMember(member)}):`,
        list(picks.map((e) => `**${e.name}** — ${e.mechanics}, ${e.equipment.toLowerCase()}, targets ${e.primaryMuscle.toLowerCase()}. ${e.recommendedSets} sets of ${e.recommendedReps}.`)),
        `Open any of them below for step-by-step technique. To turn exercises into a weekly plan, use the plan generator on the Workouts page. It builds plans by fixed rules from your questionnaire answers.`,
      ].join("\n\n");
      meta.exercises = picks.map((e) => ({ slug: e.slug, name: e.name }));
    } else if (knowledge.muscles.length > 0) {
      const m = knowledge.muscles[0];
      body = [
        `**${m.name}**`,
        `**Where it is**\n${m.location}`,
        `**What it does**\n${m.function}`,
        m.movements.length ? `**Main movements**\n${list(m.movements)}` : "",
        `**Training notes**\n${m.trainingNotes}`,
        m.commonMistakes.length ? `**Common mistakes**\n${list(m.commonMistakes)}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      meta.muscles = knowledge.muscles.slice(0, 3).map((x) => ({ slug: x.slug, name: x.name }));
    } else if (has(text, ["hi", "hello", "hey", "help", "who are you", "what can you do"]) || text.trim().length < 4) {
      body = `Hi ${member.firstName}, I'm the ${coach.name}. ${coach.description}\n\nAsk me about ${coach.specialties.slice(0, 4).join(", ").toLowerCase()}, or anything else about training your ${area}.`;
    } else {
      body = [
        `I don't have a prepared answer for that. In demo mode I can only answer from MuscleNova's library, so I can't reason about new questions the way a live AI coach would.`,
        `Things I can help with now:`,
        list([`The anatomy of a specific ${area} muscle`, `How to perform a named ${area} exercise`, `Exercise recommendations for your level`, `Comparing two ${area} exercises`, `Progressive overload, hypertrophy, recovery and programming basics`]),
      ].join("\n\n");
    }
    // Any other answer still points to matching research, as links only.
    if (!meta.articles && knowledge.articles.length > 0) meta.articles = knowledge.articles.slice(0, 2).map((a) => ({ slug: a.slug, title: a.title }));
    return { text: body, model: "predefined", inputTokens: 0, outputTokens: 0, meta };
  },
};
