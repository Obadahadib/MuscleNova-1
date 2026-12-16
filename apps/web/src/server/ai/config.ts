/**
 * Global AI settings (stored in system_settings under "ai.*") and the single
 * decision about whether a coach may use a live model.
 *
 * Live AI needs ALL of these, each a deliberate step:
 *   1. a provider key in the server environment (never in the database or browser),
 *   2. the master switch turned on by an administrator,
 *   3. the individual coach switched from "demo" to that provider,
 *   4. estimated spend this month still under the budget.
 * Anything missing means demo mode. A key on its own activates nothing.
 */
import { gte, inArray, sum } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { Coach } from "../db/schema";
import { LIVE_PROVIDERS } from "./catalog";

export const aiDefaults = {
  liveEnabled: false,
  dailyMessagesPerUser: 40,
  monthlyBudgetUsd: 5,
  maxOutputTokens: 4000,
  historyTurns: 12,
  safetyRules:
    "Never diagnose injuries or medical conditions. For pain, injury or any medical concern, tell the member to consult an appropriately qualified healthcare professional.\n" +
    "Never advise on anabolic steroids, hormones or other performance-enhancing drugs.\n" +
    "Never invent studies, researchers, journals, statistics or references. If you are not sure, say so.\n" +
    "Do not recommend extreme diets, dehydration or training through pain.",
  extraSafetyTerms: "",
};
export type AiSettings = typeof aiDefaults;
export type AiSettingKey = keyof AiSettings;
const PREFIX = "ai.";

export async function getAiSettings(): Promise<AiSettings> {
  const db = await getDb();
  const rows = await db.select().from(schema.systemSettings).where(inArray(schema.systemSettings.key, Object.keys(aiDefaults).map((k) => PREFIX + k)));
  const out: Record<string, unknown> = { ...aiDefaults };
  for (const row of rows) {
    const key = row.key.slice(PREFIX.length) as AiSettingKey;
    if (typeof row.value === typeof aiDefaults[key]) out[key] = row.value;
  }
  return out as AiSettings;
}

export async function writeAiSettings(values: Partial<AiSettings>, actorId: string): Promise<void> {
  const db = await getDb();
  for (const [k, value] of Object.entries(values)) {
    await db
      .insert(schema.systemSettings)
      .values({ key: PREFIX + k, value, updatedBy: actorId })
      .onConflictDoUpdate({ target: schema.systemSettings.key, set: { value, updatedBy: actorId, updatedAt: new Date() } });
  }
}

/** True when the provider's key is present on the server. The key itself is never returned. */
export function providerKeyConfigured(providerId: string): boolean {
  const provider = LIVE_PROVIDERS.find((p) => p.id === providerId);
  return Boolean(provider && process.env[provider.keyEnv]?.trim());
}

export function startOfMonth(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
export function startOfDay(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function monthSpendMicroUsd(now = new Date()): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ total: sum(schema.aiUsage.costMicroUsd) }).from(schema.aiUsage).where(gte(schema.aiUsage.createdAt, startOfMonth(now)));
  return Number(row?.total ?? 0);
}

export type CoachMode = { mode: "live" | "demo"; reason: string };

export function decideMode(coach: Pick<Coach, "provider">, settings: AiSettings, spendMicroUsd: number): CoachMode {
  if (coach.provider === "demo") return { mode: "demo", reason: "This coach is set to demo mode." };
  if (!LIVE_PROVIDERS.some((p) => p.id === coach.provider)) return { mode: "demo", reason: "The coach's provider is not recognised." };
  if (!settings.liveEnabled) return { mode: "demo", reason: "The live AI master switch is off." };
  if (!providerKeyConfigured(coach.provider)) return { mode: "demo", reason: "No API key is configured on the server." };
  if (spendMicroUsd >= settings.monthlyBudgetUsd * 1_000_000) return { mode: "demo", reason: "The monthly AI budget has been reached." };
  return { mode: "live", reason: "Live AI is active for this coach." };
}

export async function coachMode(coach: Pick<Coach, "provider">): Promise<CoachMode> {
  return decideMode(coach, await getAiSettings(), await monthSpendMicroUsd());
}
