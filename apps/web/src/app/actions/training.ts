"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/session";
import { deleteNutritionData } from "@/server/nutrition/log";
import { activatePlan, addDay, addExercise, createEmptyPlan, deleteDay, deletePlan, duplicatePlan, generatePlan, listPlans, moveExercise, removeExercise, renamePlan, replaceExercise, updateDay, updateExercise } from "@/server/training/plans";
import { saveOnboarding } from "@/server/training/profile";
import { deleteMeasurement, deleteTrainingData, saveMeasurement } from "@/server/training/progress";
import { addSessionExercise, completeSession, deleteSession, removeSessionExercise, saveSets, startSession } from "@/server/training/sessions";

function go(path: string, params: Record<string, string> = {}, hash = ""): never {
  const query = new URLSearchParams(params).toString();
  redirect(`${path}${query ? `?${query}` : ""}${hash}`);
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const all = (fd: FormData, k: string) => fd.getAll(k).map(String).filter(Boolean);
const planPath = (id: string) => `/app/workouts/plans/${id}`;
const refresh = () => revalidatePath("/app", "layout");

/* ---------- Questionnaire ---------- */

export async function saveOnboardingAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const res = await saveOnboarding(user.id, {
    dateOfBirth: str(fd, "dateOfBirth"),
    heightCm: str(fd, "heightCm"),
    weightKg: str(fd, "weightKg"),
    experience: str(fd, "experience"),
    goal: str(fd, "goal"),
    trainingDaysPerWeek: str(fd, "trainingDaysPerWeek"),
    sessionMinutes: str(fd, "sessionMinutes"),
    location: str(fd, "location"),
    equipment: all(fd, "equipment"),
    preferredExercises: all(fd, "preferredExercises"),
    avoidedExercises: all(fd, "avoidedExercises"),
    limitations: str(fd, "limitations"),
    preferredSplit: str(fd, "preferredSplit"),
    priorities: all(fd, "priorities"),
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  // The first time through, go straight on to a plan. Afterwards, saving answers changes nothing else.
  if ((await listPlans(user.id)).length === 0) {
    const plan = await generatePlan(user.id);
    if (plan.ok) go(planPath(plan.planId), { notice: "Your answers are saved and your first plan is ready." });
  }
  go("/app/workouts", { notice: "Your answers are saved. Generate a new plan to use them." });
}

/* ---------- Plans ---------- */

export async function generatePlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const res = await generatePlan(user.id, { days: str(fd, "days") || undefined, split: str(fd, "split") || undefined });
  refresh();
  if (!res.ok) go("/app/workouts", { error: res.error });
  go(planPath(res.planId), { notice: "New plan created and set as your active plan." });
}

export async function createEmptyPlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const res = await createEmptyPlan(user.id, str(fd, "name"));
  refresh();
  if (!res.ok) go("/app/workouts", { error: res.error });
  go(planPath(res.planId), { notice: "Empty plan created. Add exercises to each day." });
}

export async function renamePlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await renamePlan(user.id, id, str(fd, "name"));
  refresh();
  go(planPath(id), res.ok ? { notice: "Plan renamed." } : { error: res.error });
}

export async function deletePlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  if (fd.get("confirm") !== "on") go(planPath(id), { error: "Tick the confirmation box to delete this plan." });
  const res = await deletePlan(user.id, id);
  refresh();
  go("/app/workouts", res.ok ? { notice: "Plan deleted. Workouts you logged with it are kept." } : { error: res.error });
}

export async function duplicatePlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await duplicatePlan(user.id, id);
  refresh();
  if (!res.ok) go(planPath(id), { error: res.error });
  go(planPath(res.planId), { notice: "This is a copy. Changes here do not affect the original." });
}

export async function activatePlanAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await activatePlan(user.id, id);
  refresh();
  go(planPath(id), res.ok ? { notice: "This is now your active plan." } : { error: res.error });
}

export async function addDayAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "planId");
  const res = await addDay(user.id, id);
  refresh();
  go(planPath(id), res.ok ? { notice: "Day added." } : { error: res.error });
}

async function dayResult(res: { ok: true; planId: string } | { ok: false; error: string }, notice: string, fallbackPlanId: string, dayId?: string): Promise<never> {
  refresh();
  if (!res.ok) go(fallbackPlanId ? planPath(fallbackPlanId) : "/app/workouts", { error: res.error }, dayId ? `#day-${dayId}` : "");
  go(planPath(res.planId), { notice }, dayId ? `#day-${dayId}` : "");
}

export async function updateDayAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const dayId = str(fd, "dayId");
  await dayResult(await updateDay(user.id, dayId, { name: str(fd, "name"), weekday: str(fd, "weekday") }), "Day saved.", str(fd, "planId"), dayId);
}

export async function deleteDayAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  await dayResult(await deleteDay(user.id, str(fd, "dayId")), "Day removed.", str(fd, "planId"));
}

export async function addExerciseAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const dayId = str(fd, "dayId");
  await dayResult(await addExercise(user.id, dayId, str(fd, "exerciseId")), "Exercise added.", str(fd, "planId"), dayId);
}

export async function updateExerciseAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const dayId = str(fd, "dayId");
  const id = str(fd, "id");
  const replacement = str(fd, "exerciseId");
  if (replacement && replacement !== str(fd, "currentExerciseId")) {
    const swapped = await replaceExercise(user.id, id, replacement);
    if (!swapped.ok) await dayResult(swapped, "", str(fd, "planId"), dayId);
  }
  await dayResult(await updateExercise(user.id, id, { sets: str(fd, "sets"), repsMin: str(fd, "repsMin"), repsMax: str(fd, "repsMax"), restSeconds: str(fd, "restSeconds") }), "Exercise saved.", str(fd, "planId"), dayId);
}

export async function removeExerciseAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const dayId = str(fd, "dayId");
  await dayResult(await removeExercise(user.id, str(fd, "id")), "Exercise removed.", str(fd, "planId"), dayId);
}

export async function moveExerciseAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const dayId = str(fd, "dayId");
  await dayResult(await moveExercise(user.id, str(fd, "id"), str(fd, "direction") === "up" ? "up" : "down"), "Order changed.", str(fd, "planId"), dayId);
}

/* ---------- Workouts ---------- */

const sessionPath = (id: string) => `/app/workouts/session/${id}`;

export async function startSessionAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const res = await startSession(user.id, str(fd, "dayId") || null);
  refresh();
  if (!res.ok) go(str(fd, "planId") ? planPath(str(fd, "planId")) : "/app/workouts", { error: res.error });
  go(sessionPath(res.sessionId));
}

export async function saveSetsAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const weights = fd.getAll("weightKg").map(String);
  const reps = fd.getAll("reps").map(String);
  const res = await saveSets(user.id, str(fd, "sessionExerciseId"), weights.map((weightKg, i) => ({ weightKg, reps: reps[i] ?? "" })));
  if (!res.ok) return { error: res.error };
  refresh();
  return { success: res.saved === 0 ? "Sets cleared." : `${res.saved} ${res.saved === 1 ? "set" : "sets"} saved.` };
}

export async function addSessionExerciseAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "sessionId");
  const res = await addSessionExercise(user.id, id, str(fd, "exerciseId"));
  refresh();
  go(sessionPath(id), res.ok ? {} : { error: res.error });
}

export async function removeSessionExerciseAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const res = await removeSessionExercise(user.id, str(fd, "sessionExerciseId"));
  refresh();
  go(sessionPath(str(fd, "sessionId")), res.ok ? {} : { error: res.error });
}

export async function completeSessionAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "sessionId");
  const res = await completeSession(user.id, id, str(fd, "notes"));
  refresh();
  go(sessionPath(id), res.ok ? { notice: "Workout saved. Well done." } : { error: res.error });
}

export async function deleteSessionAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, "sessionId");
  if (fd.get("confirm") !== "on") go(sessionPath(id), { error: "Tick the confirmation box to delete this workout." });
  const res = await deleteSession(user.id, id);
  refresh();
  go("/app/workouts", res.ok ? { notice: "Workout deleted." } : { error: res.error });
}

/* ---------- Progress ---------- */

export async function saveMeasurementAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const res = await saveMeasurement(user.id, { measuredOn: str(fd, "measuredOn"), weightKg: str(fd, "weightKg"), waistCm: str(fd, "waistCm"), chestCm: str(fd, "chestCm"), hipsCm: str(fd, "hipsCm"), armCm: str(fd, "armCm"), thighCm: str(fd, "thighCm") });
  if (!res.ok) return { error: res.error, fields: res.fields };
  refresh();
  return { success: "Measurement saved." };
}

export async function deleteMeasurementAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const res = await deleteMeasurement(user.id, str(fd, "id"));
  refresh();
  go("/app/progress", res.ok ? { notice: "Entry deleted." } : { error: res.error });
}

/* ---------- Privacy ---------- */

export async function deleteTrackingDataAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const what = str(fd, "what");
  if (fd.get("confirm") !== "on") go("/app/settings", { error: "Tick the confirmation box to delete these records." });
  if (what === "training") await deleteTrainingData(user.id);
  else if (what === "nutrition") await deleteNutritionData(user.id);
  else go("/app/settings", { error: "Choose what to delete." });
  refresh();
  go("/app/settings", { notice: what === "training" ? "Your workout plans, logged workouts and measurements have been deleted." : "Your food diary, meal plans and custom foods have been deleted." });
}
