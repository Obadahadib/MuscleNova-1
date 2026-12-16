/** Administrator controls for the AI coaches. Every function re-checks the role. */
import { count, desc, eq, gte, sql, sum } from "drizzle-orm";
import { z } from "zod";
import { COACH_AVATAR_IDS } from "@/lib/coach-avatars";
import { assertAdmin } from "../admin/service";
import type { Result, SafeUser } from "../auth/service";
import { getDb, schema } from "../db/client";
import { CATEGORY_SLUGS } from "../library/taxonomy";
import { LIVE_PROVIDERS, MODEL_IDS, PROVIDER_IDS } from "./catalog";
import { aiDefaults, type AiSettings, getAiSettings, monthSpendMicroUsd, providerKeyConfigured, startOfMonth, writeAiSettings } from "./config";

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}
const lines = (text: string) => text.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

const coachSchema = z.object({
  name: z.string().trim().min(2, "Give the coach a name.").max(60),
  tagline: z.string().trim().min(2, "Add a short tagline.").max(140),
  description: z.string().trim().min(10, "Describe the coach in a sentence or two.").max(600),
  specialties: z.string().transform(lines).pipe(z.array(z.string().max(60)).min(1, "List at least one specialty.").max(16)),
  systemPrompt: z.string().trim().min(40, "The instructions are too short to be useful.").max(8000),
  responseRules: z.string().trim().min(10, "Add at least one response rule.").max(4000),
  provider: z.enum(PROVIDER_IDS),
  model: z.string().refine((m) => MODEL_IDS.includes(m), "Choose a model from the list."),
  defaultAvatar: z.enum(COACH_AVATAR_IDS as [string, ...string[]]),
  maxExercises: int(1, 8),
  maxMuscles: int(1, 8),
  maxNotes: int(0, 6),
  enabled: z.boolean(),
});

export async function updateCoach(actor: SafeUser, slug: string, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = coachSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const { maxExercises, maxMuscles, maxNotes, ...rest } = parsed.data;
  const db = await getDb();
  const rows = await db.update(schema.coaches).set({ ...rest, retrieval: { maxExercises, maxMuscles, maxNotes }, updatedAt: new Date() }).where(eq(schema.coaches.slug, slug)).returning({ slug: schema.coaches.slug });
  if (rows.length === 0) return { ok: false, error: "That coach does not exist." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "coach.update", target: slug, meta: { provider: rest.provider, model: rest.model, enabled: rest.enabled } });
  return { ok: true };
}

/** The immediate off switch for one coach. */
export async function setCoachEnabled(actor: SafeUser, slug: string, enabled: boolean): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const rows = await db.update(schema.coaches).set({ enabled, updatedAt: new Date() }).where(eq(schema.coaches.slug, slug)).returning({ slug: schema.coaches.slug });
  if (rows.length === 0) return { ok: false, error: "That coach does not exist." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: enabled ? "coach.enable" : "coach.disable", target: slug });
  return { ok: true };
}

const settingsSchema = z.object({
  liveEnabled: z.boolean(),
  dailyMessagesPerUser: int(1, 500),
  monthlyBudgetUsd: z.coerce.number().min(0, "The budget cannot be negative.").max(10_000),
  maxOutputTokens: int(500, 16_000),
  historyTurns: int(0, 40),
  safetyRules: z.string().trim().min(20, "Safety rules cannot be left empty.").max(4000),
  extraSafetyTerms: z.string().trim().max(1000),
});

export async function saveAiSettings(actor: SafeUser, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const before = await getAiSettings();
  await writeAiSettings(parsed.data satisfies AiSettings, actor.id);
  const db = await getDb();
  await db.insert(schema.auditLog).values({
    actorId: actor.id,
    action: parsed.data.liveEnabled !== before.liveEnabled ? (parsed.data.liveEnabled ? "ai.live.enable" : "ai.live.disable") : "ai.settings.update",
    target: "ai",
    meta: { liveEnabled: parsed.data.liveEnabled, monthlyBudgetUsd: parsed.data.monthlyBudgetUsd, dailyMessagesPerUser: parsed.data.dailyMessagesPerUser },
  });
  return { ok: true };
}

const noteSchema = z.object({
  coachSlug: z.union([z.enum(CATEGORY_SLUGS), z.literal("")]).transform((v) => v || null),
  title: z.string().trim().min(3, "Give the note a title.").max(120),
  keywords: z.string().transform(lines).pipe(z.array(z.string().max(40)).min(1, "Add at least one keyword, or the note will never be used.").max(30)),
  content: z.string().trim().min(20, "The note is too short.").max(4000),
  enabled: z.boolean(),
});

export async function saveKnowledge(actor: SafeUser, id: string | null, input: unknown): Promise<Result> {
  assertAdmin(actor);
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const db = await getDb();
  if (id) {
    const rows = await db.update(schema.coachKnowledge).set({ ...parsed.data, updatedAt: new Date() }).where(eq(schema.coachKnowledge.id, id)).returning({ id: schema.coachKnowledge.id });
    if (rows.length === 0) return { ok: false, error: "That note no longer exists." };
  } else {
    await db.insert(schema.coachKnowledge).values(parsed.data);
  }
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: id ? "knowledge.update" : "knowledge.create", target: parsed.data.title });
  return { ok: true };
}

export async function deleteKnowledge(actor: SafeUser, id: string): Promise<Result> {
  assertAdmin(actor);
  const db = await getDb();
  const rows = await db.delete(schema.coachKnowledge).where(eq(schema.coachKnowledge.id, id)).returning({ title: schema.coachKnowledge.title });
  if (rows.length === 0) return { ok: false, error: "That note no longer exists." };
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "knowledge.delete", target: rows[0].title });
  return { ok: true };
}

export async function listKnowledge(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  return db.select().from(schema.coachKnowledge).orderBy(sql`${schema.coachKnowledge.coachSlug} nulls first`, schema.coachKnowledge.title);
}

export async function listCoachesForAdmin(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  const rows = await db.select().from(schema.coaches);
  return rows.sort((a, b) => CATEGORY_SLUGS.indexOf(a.slug as never) - CATEGORY_SLUGS.indexOf(b.slug as never));
}

/** Status, usage and errors for the admin AI page. Reports whether a key exists, never the key. */
export async function aiOverview(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  const monthStart = startOfMonth();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [settings, spendMicroUsd, byCoach, errors, [conversations], [repliesWeek]] = await Promise.all([
    getAiSettings(),
    monthSpendMicroUsd(),
    db
      .select({
        coachSlug: schema.aiUsage.coachSlug,
        replies: count(),
        live: sql<number>`count(*) filter (where ${schema.aiUsage.provider} <> 'demo' and ${schema.aiUsage.status} = 'ok')::int`,
        errors: sql<number>`count(*) filter (where ${schema.aiUsage.status} = 'error')::int`,
        inputTokens: sum(schema.aiUsage.inputTokens),
        outputTokens: sum(schema.aiUsage.outputTokens),
        costMicroUsd: sum(schema.aiUsage.costMicroUsd),
      })
      .from(schema.aiUsage)
      .where(gte(schema.aiUsage.createdAt, monthStart))
      .groupBy(schema.aiUsage.coachSlug),
    db.select().from(schema.aiUsage).where(eq(schema.aiUsage.status, "error")).orderBy(desc(schema.aiUsage.createdAt)).limit(10),
    db.select({ n: count() }).from(schema.coachConversations),
    db.select({ n: count() }).from(schema.aiUsage).where(gte(schema.aiUsage.createdAt, weekAgo)),
  ]);
  return {
    settings,
    defaults: aiDefaults,
    spendUsd: spendMicroUsd / 1_000_000,
    providers: LIVE_PROVIDERS.map((p) => ({ id: p.id, label: p.label, keyEnv: p.keyEnv, keyConfigured: providerKeyConfigured(p.id) })),
    byCoach: byCoach.map((r) => ({ ...r, inputTokens: Number(r.inputTokens ?? 0), outputTokens: Number(r.outputTokens ?? 0), costUsd: Number(r.costMicroUsd ?? 0) / 1_000_000 })),
    errors,
    conversations: conversations.n,
    repliesThisWeek: repliesWeek.n,
  };
}
