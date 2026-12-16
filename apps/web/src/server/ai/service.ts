/**
 * Coach conversations. Every conversation belongs to one member and one
 * coach, and every read or write here checks that ownership.
 *
 * Order of work for each question: limits → safety screen → routing →
 * knowledge retrieval → live model (only if fully activated) or demo reply.
 */
import { and, asc, count, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { isAvatarId } from "@/lib/coach-avatars";
import { rateLimit } from "../auth/rate-limit";
import { getProfile, type Result, type SafeUser } from "../auth/service";
import { getDb, schema } from "../db/client";
import type { Coach, CoachMessageMeta } from "../db/schema";
import { estimateCostMicroUsd } from "./catalog";
import { coachMode, type CoachMode, getAiSettings, startOfDay } from "./config";
import { buildContext, buildSystemPrompt, type MemberContext } from "./prompt";
import { demoProvider, getProvider } from "./providers";
import { type ChatTurn, ProviderError, type ProviderRequest } from "./providers/types";
import { libraryIndex, retrieveKnowledge } from "./retrieval";
import { classifyQuestion, redirectTarget } from "./routing";
import { screenQuestion } from "./safety";

export const MAX_QUESTION_LENGTH = 1500;
const questionSchema = z.string().trim().min(1, "Type a question first.").max(MAX_QUESTION_LENGTH, `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CoachView = Coach & { avatar: string; mode: CoachMode };

export async function listCoaches(userId: string): Promise<CoachView[]> {
  const db = await getDb();
  const [rows, choices, cats] = await Promise.all([
    db.select().from(schema.coaches),
    db.select().from(schema.coachAvatarChoices).where(eq(schema.coachAvatarChoices.userId, userId)),
    db.select({ slug: schema.muscleCategories.slug, sortOrder: schema.muscleCategories.sortOrder }).from(schema.muscleCategories),
  ]);
  const order = new Map(cats.map((c) => [c.slug, c.sortOrder]));
  rows.sort((a, b) => (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0));
  return Promise.all(rows.map(async (c) => ({ ...c, avatar: choices.find((x) => x.coachSlug === c.slug)?.avatar ?? c.defaultAvatar, mode: await coachMode(c) })));
}

export async function getCoach(slug: string, userId: string): Promise<CoachView | null> {
  return (await listCoaches(userId)).find((c) => c.slug === slug) ?? null;
}

export async function setAvatar(userId: string, coachSlug: string, avatar: string): Promise<Result> {
  if (!isAvatarId(avatar)) return { ok: false, error: "Unknown avatar." };
  const db = await getDb();
  const [coach] = await db.select({ slug: schema.coaches.slug }).from(schema.coaches).where(eq(schema.coaches.slug, coachSlug));
  if (!coach) return { ok: false, error: "Unknown coach." };
  await db.insert(schema.coachAvatarChoices).values({ userId, coachSlug, avatar }).onConflictDoUpdate({ target: [schema.coachAvatarChoices.userId, schema.coachAvatarChoices.coachSlug], set: { avatar } });
  return { ok: true };
}

export async function listConversations(userId: string, coachSlug: string) {
  const db = await getDb();
  return db
    .select({ id: schema.coachConversations.id, title: schema.coachConversations.title, updatedAt: schema.coachConversations.updatedAt })
    .from(schema.coachConversations)
    .where(and(eq(schema.coachConversations.userId, userId), eq(schema.coachConversations.coachSlug, coachSlug)))
    .orderBy(desc(schema.coachConversations.updatedAt))
    .limit(30);
}

/** Returns null unless the conversation belongs to this user. */
export async function getConversation(userId: string, conversationId: string) {
  if (!UUID.test(conversationId)) return null;
  const db = await getDb();
  const [conversation] = await db.select().from(schema.coachConversations).where(and(eq(schema.coachConversations.id, conversationId), eq(schema.coachConversations.userId, userId)));
  if (!conversation) return null;
  const messages = await db.select().from(schema.coachMessages).where(eq(schema.coachMessages.conversationId, conversation.id)).orderBy(asc(schema.coachMessages.createdAt), asc(schema.coachMessages.id));
  return { ...conversation, messages };
}

export async function deleteConversation(userId: string, conversationId: string): Promise<boolean> {
  if (!UUID.test(conversationId)) return false;
  const db = await getDb();
  const rows = await db.delete(schema.coachConversations).where(and(eq(schema.coachConversations.id, conversationId), eq(schema.coachConversations.userId, userId))).returning({ id: schema.coachConversations.id });
  return rows.length > 0;
}

export async function messagesToday(userId: string, now = new Date()): Promise<number> {
  const db = await getDb();
  const [row] = await db
    .select({ n: count() })
    .from(schema.coachMessages)
    .innerJoin(schema.coachConversations, eq(schema.coachConversations.id, schema.coachMessages.conversationId))
    .where(and(eq(schema.coachConversations.userId, userId), eq(schema.coachMessages.role, "user"), gte(schema.coachMessages.createdAt, startOfDay(now))));
  // Replies are also counted from the usage log, which is kept when a conversation is deleted,
  // so deleting conversations cannot reset the daily limit.
  const [usage] = await db
    .select({ n: count() })
    .from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.userId, userId), eq(schema.aiUsage.status, "ok"), gte(schema.aiUsage.createdAt, startOfDay(now))));
  return Math.max(row.n, usage.n);
}

/** The last `turns` messages, never starting with a coach reply (providers expect the member's turn first). */
export function recentHistory<T extends { role: string }>(messages: T[], turns: number): T[] {
  const recent = turns > 0 ? messages.slice(-turns) : [];
  const firstUser = recent.findIndex((m) => m.role === "user");
  return firstUser < 0 ? [] : recent.slice(firstUser);
}

type Reply = { source: "demo" | "live" | "safety" | "routing"; content: string; meta: CoachMessageMeta };

export async function sendMessage(user: SafeUser, coachSlug: string, conversationId: string | null, rawQuestion: unknown): Promise<Result<{ conversationId: string }>> {
  const parsed = questionSchema.safeParse(rawQuestion);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const question = parsed.data;

  const db = await getDb();
  const [coach] = await db.select().from(schema.coaches).where(eq(schema.coaches.slug, coachSlug));
  if (!coach) return { ok: false, error: "That coach does not exist." };
  if (!coach.enabled) return { ok: false, error: `The ${coach.name} is switched off at the moment.` };

  const settings = await getAiSettings();
  if (!rateLimit(`coach:${user.id}`, 12, 60_000).ok) return { ok: false, error: "You are sending messages very quickly. Please wait a minute." };
  if ((await messagesToday(user.id)) >= settings.dailyMessagesPerUser) return { ok: false, error: `You have reached today's limit of ${settings.dailyMessagesPerUser} coach messages. It resets at midnight (UTC).` };

  let conversation = conversationId ? await getConversation(user.id, conversationId) : null;
  if (conversationId && (!conversation || conversation.coachSlug !== coach.slug)) return { ok: false, error: "That conversation could not be found." };
  const history: ChatTurn[] = recentHistory(conversation?.messages ?? [], settings.historyTurns).map((m) => ({ role: m.role, content: m.content }));
  if (!conversation) {
    const [created] = await db.insert(schema.coachConversations).values({ userId: user.id, coachSlug: coach.slug, title: question.length > 60 ? question.slice(0, 57).trimEnd() + "…" : question }).returning();
    conversation = { ...created, messages: [] };
  }
  await db.insert(schema.coachMessages).values({ conversationId: conversation.id, role: "user", source: "user", content: question });

  const reply = await answer(user, coach, question, history, settings);
  await db.insert(schema.coachMessages).values({ conversationId: conversation.id, role: "assistant", source: reply.source, content: reply.content, meta: reply.meta });
  await db.update(schema.coachConversations).set({ updatedAt: new Date() }).where(eq(schema.coachConversations.id, conversation.id));
  return { ok: true, conversationId: conversation.id };
}

async function answer(user: SafeUser, coach: Coach, question: string, history: ChatTurn[], settings: Awaited<ReturnType<typeof getAiSettings>>): Promise<Reply> {
  const db = await getDb();
  const log = (row: Partial<typeof schema.aiUsage.$inferInsert> & { provider: string; model: string }) => db.insert(schema.aiUsage).values({ userId: user.id, coachSlug: coach.slug, ...row });

  const finding = screenQuestion(question, settings.extraSafetyTerms);
  if (finding) {
    await log({ provider: "demo", model: "safety-rule" });
    return { source: "safety", content: finding.reply, meta: {} };
  }

  const index = await libraryIndex();
  const route = classifyQuestion(question, index);
  const target = redirectTarget(coach.slug, route);
  if (target) {
    const [other] = await db.select().from(schema.coaches).where(eq(schema.coaches.slug, target));
    await log({ provider: "demo", model: "routing-rule" });
    const subject = route.exercises.find((e) => e.categorySlug === target)?.name ?? route.muscles.find((m) => m.categorySlug === target)?.name;
    const brief = subject ? `${subject} is covered in the ${target} section of MuscleNova. ` : "";
    const offer = other?.enabled ? `I can hand you over so you get a proper specialist answer.` : `That coach is switched off at the moment, so please try again later.`;
    return {
      source: "routing",
      content: `That question belongs to the ${other?.name ?? target + " coach"}. ${brief}I specialise in ${coach.slug}, so I would only be giving you a generalist's view. ${offer}`,
      meta: other?.enabled ? { redirectTo: target } : {},
    };
  }

  const knowledge = await retrieveKnowledge(coach, question, route);
  const profile = await getProfile(user.id);
  const member: MemberContext = { firstName: user.displayName.split(" ")[0], profile: profile ?? null };
  const request: ProviderRequest = {
    coach,
    model: coach.model,
    system: buildSystemPrompt(coach, settings.safetyRules),
    contextualQuestion: buildContext(member, knowledge, question),
    question,
    history,
    knowledge,
    member,
    maxOutputTokens: settings.maxOutputTokens,
  };

  let notice: string | undefined;
  const mode = await coachMode(coach);
  const live = mode.mode === "live" ? getProvider(coach.provider) : undefined;
  if (live) {
    const started = Date.now();
    try {
      const out = await live.generate(request);
      await log({ provider: live.id, model: out.model, inputTokens: out.inputTokens, outputTokens: out.outputTokens, costMicroUsd: estimateCostMicroUsd(out.model, out.inputTokens, out.outputTokens), latencyMs: Date.now() - started });
      return { source: "live", content: out.text, meta: {} };
    } catch (error) {
      const failure = error instanceof ProviderError ? error : new ProviderError("api", "Unexpected error.");
      // A refusal or an empty answer is still billed by the provider, so its tokens count towards the budget.
      const used = failure.usage;
      await log({ provider: live.id, model: used?.model ?? coach.model, status: "error", errorCode: failure.code, errorMessage: failure.message, latencyMs: Date.now() - started, ...(used ? { inputTokens: used.inputTokens, outputTokens: used.outputTokens, costMicroUsd: estimateCostMicroUsd(used.model, used.inputTokens, used.outputTokens) } : {}) });
      notice = "The live AI coach could not answer just now, so this is a prepared demo response instead.";
    }
  }
  const demo = await demoProvider.generate(request);
  await log({ provider: "demo", model: demo.model });
  return { source: "demo", content: demo.text, meta: { ...demo.meta, ...(notice ? { notice } : {}) } };
}
