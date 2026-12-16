/**
 * Builds what a live model is sent. The system prompt is stable per coach
 * (so the provider can cache it); the member's profile and the retrieved
 * library content travel with the question instead.
 */
import type { Coach, Profile } from "../db/schema";
import type { Knowledge } from "./retrieval";

export type MemberContext = { firstName: string; profile: Pick<Profile, "experience" | "goal" | "trainingDaysPerWeek"> | null };

const goalLabels: Record<string, string> = { hypertrophy: "muscle hypertrophy", strength: "strength", general_fitness: "general fitness", maintenance: "muscle maintenance", consistency: "training consistency" };

export function describeMember(member: MemberContext): string {
  const p = member.profile;
  const parts = [
    p?.experience ? `experience: ${p.experience}` : null,
    p?.goal ? `main goal: ${goalLabels[p.goal] ?? p.goal}` : null,
    p?.trainingDaysPerWeek ? `trains ${p.trainingDaysPerWeek} day(s) per week` : null,
  ].filter(Boolean);
  return parts.length ? parts.join("; ") : "no training details in the profile yet";
}

export function buildSystemPrompt(coach: Pick<Coach, "systemPrompt" | "responseRules">, safetyRules: string): string {
  return [coach.systemPrompt.trim(), "## How to respond", coach.responseRules.trim(), "## Safety rules (these always apply)", safetyRules.trim()].join("\n\n");
}

export function buildContext(member: MemberContext, knowledge: Knowledge, question: string): string {
  const lines: string[] = [];
  lines.push("<member_profile>", `First name: ${member.firstName}. ${describeMember(member)}.`, "</member_profile>", "", "<musclenova_library>");
  for (const m of knowledge.muscles) lines.push(`Muscle: ${m.name}. Location: ${m.location} Function: ${m.function} Training notes: ${m.trainingNotes}`);
  for (const e of [...knowledge.namedExercises, ...knowledge.relatedExercises]) {
    lines.push(
      `Exercise: ${e.name} (${e.difficulty}, ${e.mechanics}, ${e.equipment}). Primary muscle: ${e.primaryMuscle}. ${e.description} Start: ${e.startingPosition} Steps: ${e.execution.join(" ")} Breathing: ${e.breathing} Common mistakes: ${e.commonMistakes.join("; ")}. Safety: ${e.safety.join("; ")}. Suggested: ${e.recommendedSets} sets of ${e.recommendedReps}, rest ${e.restInterval}.`,
    );
  }
  if (knowledge.categoryExercises.length) lines.push(`Other exercises in the library for this area: ${knowledge.categoryExercises.map((e) => `${e.name} (${e.difficulty}, targets ${e.primaryMuscle})`).join("; ")}.`);
  for (const n of knowledge.notes) lines.push(`Note — ${n.title}: ${n.content}`);
  for (const a of knowledge.articles) {
    lines.push(`Research article in the MuscleNova library (the only studies you may mention): "${a.title}" (${a.journal}${a.year ? `, ${a.year}` : ""}; ${a.researchType.replace(/_/g, " ")}). Summary: ${a.summary} Key findings: ${a.keyFindings.join(" ")}`);
  }
  lines.push("</musclenova_library>", "", "<question>", question, "</question>");
  return lines.join("\n");
}
