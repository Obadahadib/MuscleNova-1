"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form-state";
import { deleteKnowledge, saveAiSettings, saveKnowledge, setCoachEnabled, updateCoach } from "@/server/ai/admin";
import { deleteConversation, sendMessage, setAvatar } from "@/server/ai/service";
import { requireAdmin, requireUser } from "@/server/auth/session";

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

function go(path: string, params: Record<string, string> = {}, hash = ""): never {
  const query = new URLSearchParams(params).toString();
  redirect(`${path}${query ? `?${query}` : ""}${hash}`);
}

/** The chat box. */
export async function sendMessageAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const coach = text(formData, "coach");
  const res = await sendMessage(user, coach, text(formData, "conversationId") || null, text(formData, "question"));
  if (!res.ok) return { error: res.error };
  go(`/app/coaches/${coach}`, { c: res.conversationId }, "#latest");
}

/** Suggested questions and coach hand-overs: starts a new conversation with the given coach. */
export async function askCoachAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const coach = text(formData, "coach");
  const res = await sendMessage(user, coach, null, text(formData, "question"));
  if (!res.ok) go(`/app/coaches/${coach}`, { error: res.error });
  go(`/app/coaches/${coach}`, { c: res.conversationId }, "#latest");
}

export async function setAvatarAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await setAvatar(user.id, text(formData, "coach"), text(formData, "avatar"));
  revalidatePath("/app", "layout");
}

export async function deleteConversationAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  await deleteConversation(user.id, text(formData, "conversationId"));
  go(`/app/coaches/${text(formData, "coach")}`);
}

/* ---------- Admin ---------- */

export async function saveCoachAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const slug = text(formData, "slug");
  const res = await updateCoach(admin, slug, {
    name: text(formData, "name"),
    tagline: text(formData, "tagline"),
    description: text(formData, "description"),
    specialties: text(formData, "specialties"),
    systemPrompt: text(formData, "systemPrompt"),
    responseRules: text(formData, "responseRules"),
    provider: text(formData, "provider"),
    model: text(formData, "model"),
    defaultAvatar: text(formData, "defaultAvatar"),
    maxExercises: text(formData, "maxExercises"),
    maxMuscles: text(formData, "maxMuscles"),
    maxNotes: text(formData, "maxNotes"),
    enabled: formData.get("enabled") === "on",
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  revalidatePath("/app", "layout");
  go("/admin/ai", { notice: "Coach saved." });
}

export async function setCoachEnabledAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const enabled = text(formData, "enabled") === "true";
  const res = await setCoachEnabled(admin, text(formData, "slug"), enabled);
  revalidatePath("/app", "layout");
  go("/admin/ai", res.ok ? { notice: enabled ? "Coach switched on." : "Coach switched off." } : { error: res.error });
}

export async function saveAiSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const res = await saveAiSettings(admin, {
    liveEnabled: formData.get("liveEnabled") === "on",
    dailyMessagesPerUser: text(formData, "dailyMessagesPerUser"),
    monthlyBudgetUsd: text(formData, "monthlyBudgetUsd"),
    maxOutputTokens: text(formData, "maxOutputTokens"),
    historyTurns: text(formData, "historyTurns"),
    safetyRules: text(formData, "safetyRules"),
    extraSafetyTerms: text(formData, "extraSafetyTerms"),
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  revalidatePath("/app", "layout");
  revalidatePath("/admin", "layout");
  return { success: "AI settings saved." };
}

export async function saveKnowledgeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = text(formData, "id") || null;
  const res = await saveKnowledge(admin, id, {
    coachSlug: text(formData, "coachSlug"),
    title: text(formData, "title"),
    keywords: text(formData, "keywords"),
    content: text(formData, "content"),
    enabled: formData.get("enabled") === "on",
  });
  if (!res.ok) return { error: res.error, fields: res.fields };
  go("/admin/ai/knowledge", { notice: id ? "Note saved." : "Note added." });
}

export async function deleteKnowledgeAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (formData.get("confirm") !== "on") go("/admin/ai/knowledge", { error: "Tick the box to confirm before deleting." });
  const res = await deleteKnowledge(admin, text(formData, "id"));
  go("/admin/ai/knowledge", res.ok ? { notice: "Note deleted." } : { error: res.error });
}
