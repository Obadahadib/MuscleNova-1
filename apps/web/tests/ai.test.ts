import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { ForbiddenError } from "@/server/admin/service";
import { aiOverview, deleteKnowledge, listKnowledge, saveAiSettings, saveKnowledge, setCoachEnabled, updateCoach } from "@/server/ai/admin";
import { estimateCostMicroUsd } from "@/server/ai/catalog";
import { aiDefaults, decideMode, getAiSettings } from "@/server/ai/config";
import { buildSystemPrompt } from "@/server/ai/prompt";
import { setProviderForTests } from "@/server/ai/providers";
import { ProviderError, type ProviderRequest } from "@/server/ai/providers/types";
import { libraryIndex } from "@/server/ai/retrieval";
import { classifyQuestion, redirectTarget } from "@/server/ai/routing";
import { screenQuestion } from "@/server/ai/safety";
import { seedCoaches } from "@/server/ai/seed";
import { deleteConversation, getCoach, getConversation, listCoaches, listConversations, sendMessage, setAvatar } from "@/server/ai/service";
import { clearRateLimits } from "@/server/auth/rate-limit";
import { updateProfile, type SafeUser } from "@/server/auth/service";
import { getDb, resetDbForTests, schema } from "@/server/db/client";
import { seedLibrary } from "@/server/library/seed";
import { CATEGORY_SLUGS } from "@/server/library/taxonomy";
import { makeUser } from "./helpers";

let admin: SafeUser;
let ada: SafeUser;
let bob: SafeUser;

const coachInput = (over: Record<string, unknown> = {}) => ({
  name: "Chest Coach",
  tagline: "Pressing mechanics and a complete chest.",
  description: "A specialist in the pectoral muscles and pressing technique.",
  specialties: "Pectoral anatomy\nChest exercises",
  systemPrompt: "You are the Chest Coach of MuscleNova. You specialise in the pectoral muscles and pressing.",
  responseRules: "Answer directly, then explain.",
  provider: "demo",
  model: "claude-opus-5-5",
  defaultAvatar: "atlas",
  maxExercises: 4,
  maxMuscles: 3,
  maxNotes: 2,
  enabled: true,
  ...over,
});

async function ask(user: SafeUser, coach: string, question: string, conversationId: string | null = null) {
  const res = await sendMessage(user, coach, conversationId, question);
  if (!res.ok) throw new Error(res.error);
  const conversation = (await getConversation(user.id, res.conversationId))!;
  return { conversationId: res.conversationId, reply: conversation.messages.at(-1)!, conversation };
}

beforeAll(async () => {
  resetDbForTests();
  const db = await getDb();
  await seedLibrary(db);
  await seedCoaches(db);
  admin = await makeUser("admin@example.test", "admin", "Admin");
  ada = await makeUser("ada@example.test", "user", "Ada Lovelace");
  bob = await makeUser("bob@example.test", "user", "Bob Stone");
  await updateProfile(ada.id, { displayName: "Ada Lovelace", experience: "beginner", goal: "hypertrophy", trainingDaysPerWeek: "3" });
});

afterEach(async () => {
  clearRateLimits();
  delete process.env.ANTHROPIC_API_KEY;
  const db = await getDb();
  await db.delete(schema.systemSettings);
  await db.update(schema.coaches).set({ provider: "demo", enabled: true });
});

describe("coach configuration", () => {
  it("has exactly five coaches, one per category, each with its own instructions", async () => {
    const coaches = await listCoaches(ada.id);
    expect(coaches.map((c) => c.slug)).toEqual([...CATEGORY_SLUGS]);
    expect(new Set(coaches.map((c) => c.systemPrompt)).size).toBe(5);
    expect(new Set(coaches.map((c) => c.description)).size).toBe(5);
    for (const c of coaches) {
      expect(c.systemPrompt).toContain(c.name);
      expect(c.mode.mode).toBe("demo");
    }
  });

  it("cannot have a sixth coach", async () => {
    const db = await getDb();
    const [first] = await db.select().from(schema.coaches);
    await expect(db.insert(schema.coaches).values({ ...first, slug: "core" })).rejects.toThrow();
  });

  it("seeding again changes nothing", async () => {
    expect(await seedCoaches(await getDb())).toEqual({ coaches: 0, notes: 0 });
  });

  it("puts the global safety rules into every system prompt", async () => {
    const coach = (await getCoach("legs", ada.id))!;
    const prompt = buildSystemPrompt(coach, aiDefaults.safetyRules);
    expect(prompt).toContain("Legs Coach");
    expect(prompt).toContain("Never diagnose");
  });
});

describe("routing", () => {
  it("recognises which category a question belongs to", async () => {
    const index = await libraryIndex();
    expect(classifyQuestion("How do I do a barbell bench press?", index).best).toBe("chest");
    expect(classifyQuestion("best exercises for my lats", index).best).toBe("back");
    expect(classifyQuestion("how deep should I squat", index).best).toBe("legs");
    expect(classifyQuestion("my delts are lagging", index).best).toBe("shoulders");
    expect(classifyQuestion("hammer curls or regular curls?", index).best).toBe("arms");
    expect(classifyQuestion("what is progressive overload", index).best).toBeNull();
  });

  it("reads 'back squat' as a leg exercise, not a back question", async () => {
    const route = classifyQuestion("tips for the barbell back squat", await libraryIndex());
    expect(route.best).toBe("legs");
    expect(redirectTarget("legs", route)).toBeNull();
    expect(redirectTarget("back", route)).toBe("legs");
  });

  it("hands a chest question from the Arms Coach to the Chest Coach", async () => {
    const { reply } = await ask(ada, "arms", "How should I set up for the bench press?");
    expect(reply.source).toBe("routing");
    expect(reply.content).toContain("Chest Coach");
    expect(reply.meta.redirectTo).toBe("chest");
  });

  it("applies the same rule to every coach", async () => {
    const questions: Record<string, string> = { arms: "biceps curls", shoulders: "lateral raise for delts", chest: "bench press", back: "lat pulldown", legs: "leg press for quads" };
    for (const coach of CATEGORY_SLUGS) {
      for (const topic of CATEGORY_SLUGS) {
        clearRateLimits();
        const { reply } = await ask(bob, coach, `Tell me about ${questions[topic]}`);
        if (coach === topic) expect(reply.source, `${coach} asked about ${topic}`).toBe("demo");
        else expect(reply.meta.redirectTo, `${coach} asked about ${topic}`).toBe(topic);
      }
    }
  });

  it("lets a coach answer general training questions itself", async () => {
    const { reply } = await ask(ada, "back", "What is progressive overload?");
    expect(reply.source).toBe("demo");
    expect(reply.content).toContain("Progressive overload");
  });
});

describe("safety", () => {
  it("never diagnoses: pain and injury questions get the referral message", async () => {
    for (const q of ["My shoulder hurts when I press, what is wrong?", "I think I have a torn rotator cuff", "sharp pain in my knee during squats"]) {
      clearRateLimits();
      const { reply } = await ask(ada, "shoulders", q);
      expect(reply.source).toBe("safety");
      expect(reply.content).toContain("qualified healthcare professional");
    }
  });

  it("declines questions about performance-enhancing drugs", () => {
    expect(screenQuestion("what steroid cycle should I run")?.kind).toBe("substances");
    expect(screenQuestion("are SARMs safe?")?.kind).toBe("substances");
  });

  it("does not flag ordinary training questions", () => {
    for (const q of ["How do I do a pull-up?", "My legs are sore after squats, is that normal?", "best triceps exercises", "how to break a plateau"]) expect(screenQuestion(q), q).toBeNull();
  });

  it("supports extra trigger words set by an administrator", () => {
    expect(screenQuestion("can I train while pregnant", "pregnant, pregnancy")?.kind).toBe("medical");
  });
});

describe("demo mode", () => {
  it("answers technique questions from the exercise library and links the exercise", async () => {
    const { reply } = await ask(ada, "legs", "How do I perform the goblet squat?");
    expect(reply.source).toBe("demo");
    expect(reply.content).toContain("Goblet Squat");
    expect(reply.content).toContain("Starting position");
    expect(reply.meta.exercises).toEqual([{ slug: "goblet-squat", name: "Goblet Squat" }]);
  });

  it("understands short exercise names and plurals", async () => {
    const press = await ask(ada, "chest", "How wide should my grip be on the bench press?");
    expect(press.reply.content).toContain("Pressing mechanics");
    expect(press.reply.meta.exercises?.[0].name).toContain("Bench Press");
    const curls = await ask(ada, "arms", "How do I do hammer curls?");
    expect(curls.reply.meta.exercises).toEqual([{ slug: "dumbbell-hammer-curl", name: "Dumbbell Hammer Curl" }]);
    const raises = await ask(ada, "legs", "Show me calf raises technique");
    expect(raises.reply.meta.exercises?.[0].name).toContain("Calf Raise");
    const quads = await ask(ada, "legs", "What do my quads do?");
    expect(quads.reply.content).toContain("Quadriceps");
  });

  it("explains anatomy from the muscle library", async () => {
    const { reply } = await ask(ada, "legs", "What do the hamstrings do?");
    expect(reply.content).toContain("Hamstrings");
    expect(reply.meta.muscles?.[0].slug).toBe("hamstrings");
  });

  it("compares two exercises", async () => {
    const { reply } = await ask(ada, "back", "pull-up vs lat pulldown");
    expect(reply.content).toContain("Pull-Up");
    expect(reply.content).toContain("Lat Pulldown");
    expect(reply.meta.exercises).toHaveLength(2);
  });

  it("recommends exercises within the member's experience level", async () => {
    const { reply } = await ask(ada, "chest", "Can you recommend some chest exercises?");
    expect(reply.meta.exercises!.length).toBeGreaterThan(0);
    const db = await getDb();
    for (const e of reply.meta.exercises!) {
      const [row] = await db.select().from(schema.exercises).where(eq(schema.exercises.slug, e.slug));
      expect(row.categorySlug).toBe("chest");
      expect(row.difficulty).toBe("beginner");
    }
    expect(reply.content).toContain("experience: beginner");
  });

  it("uses each coach's own knowledge notes", async () => {
    const cuff = await ask(ada, "shoulders", "Tell me about the rotator cuff");
    expect(cuff.reply.content).toContain("supraspinatus");
    const calves = await ask(ada, "legs", "How should I train my calves?");
    expect(calves.reply.content).toContain("soleus");
  });

  it("does not invent research when the library has no articles", async () => {
    const { reply } = await ask(ada, "arms", "Is there any research I can read?");
    expect(reply.content).toContain("no published articles");
    expect(reply.meta.articles).toBeUndefined();
  });

  it("admits when it has no prepared answer", async () => {
    const { reply } = await ask(ada, "arms", "What colour should my gym bag be?");
    expect(reply.content).toContain("don't have a prepared answer");
  });

  it("records demo replies with zero tokens and zero cost", async () => {
    const db = await getDb();
    const rows = await db.select().from(schema.aiUsage);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.provider).toBe("demo");
      expect(r.costMicroUsd).toBe(0);
    }
  });
});

describe("live AI activation", () => {
  const settings = { ...aiDefaults };

  it("stays in demo mode unless every activation step is complete", () => {
    expect(decideMode({ provider: "demo" }, { ...settings, liveEnabled: true }, 0).mode).toBe("demo");
    expect(decideMode({ provider: "anthropic" }, settings, 0).mode).toBe("demo");
    expect(decideMode({ provider: "anthropic" }, { ...settings, liveEnabled: true }, 0).reason).toContain("No API key");
    process.env.ANTHROPIC_API_KEY = "test-key";
    expect(decideMode({ provider: "anthropic" }, settings, 0).reason).toContain("master switch");
    expect(decideMode({ provider: "demo" }, { ...settings, liveEnabled: true }, 0).mode).toBe("demo");
    expect(decideMode({ provider: "anthropic" }, { ...settings, liveEnabled: true }, 0).mode).toBe("live");
  });

  it("an API key alone activates nothing", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    let called = 0;
    const restore = setProviderForTests({ id: "anthropic", generate: async () => (called++, { text: "live", model: "claude-opus-5-5", inputTokens: 1, outputTokens: 1 }) });
    const { reply } = await ask(ada, "chest", "How do I do a push-up?");
    restore();
    expect(called).toBe(0);
    expect(reply.source).toBe("demo");
  });

  it("falls back to demo when the monthly budget is used up", () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    expect(decideMode({ provider: "anthropic" }, { ...settings, liveEnabled: true, monthlyBudgetUsd: 5 }, 5_000_000).reason).toContain("budget");
    expect(decideMode({ provider: "anthropic" }, { ...settings, liveEnabled: true, monthlyBudgetUsd: 0 }, 0).mode).toBe("demo");
  });

  it("uses the live provider once fully activated, and records tokens and cost", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    await saveAiSettings(admin, { ...aiDefaults, liveEnabled: true });
    await updateCoach(admin, "chest", coachInput({ provider: "anthropic" }));
    let seen: ProviderRequest | undefined;
    const restore = setProviderForTests({ id: "anthropic", generate: async (req) => ((seen = req), { text: "A live answer.", model: "claude-opus-5-5", inputTokens: 1000, outputTokens: 500 }) });
    const first = await ask(ada, "chest", "How do I do a push-up?");
    const second = await ask(ada, "chest", "And how many sets?", first.conversationId);
    restore();
    expect(first.reply.source).toBe("live");
    expect(first.reply.content).toBe("A live answer.");
    expect(seen!.system).toContain("Chest Coach");
    expect(seen!.system).toContain("Never diagnose");
    expect(seen!.contextualQuestion).toContain("experience: beginner");
    expect(seen!.history.map((t) => t.role)).toEqual(["user", "assistant"]);
    expect(second.reply.source).toBe("live");
    const db = await getDb();
    const live = await db.select().from(schema.aiUsage).where(eq(schema.aiUsage.provider, "anthropic"));
    expect(live).toHaveLength(2);
    expect(live[0].costMicroUsd).toBe(estimateCostMicroUsd("claude-opus-5-5", 1000, 500));
    expect(live[0].costMicroUsd).toBe(14_000);
    // Other coaches were not switched, so they stay in demo mode.
    expect((await getCoach("legs", ada.id))!.mode.mode).toBe("demo");
    await db.delete(schema.aiUsage).where(eq(schema.aiUsage.provider, "anthropic"));
  });

  it("still screens for safety and routing before a live model is called", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    await saveAiSettings(admin, { ...aiDefaults, liveEnabled: true });
    await updateCoach(admin, "chest", coachInput({ provider: "anthropic" }));
    let called = 0;
    const restore = setProviderForTests({ id: "anthropic", generate: async () => (called++, { text: "live", model: "claude-opus-5-5", inputTokens: 1, outputTokens: 1 }) });
    expect((await ask(ada, "chest", "my chest hurts when I bench")).reply.source).toBe("safety");
    expect((await ask(ada, "chest", "how do I squat")).reply.source).toBe("routing");
    restore();
    expect(called).toBe(0);
  });

  it("logs a provider error and gives a clearly labelled demo reply instead", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    await saveAiSettings(admin, { ...aiDefaults, liveEnabled: true });
    await updateCoach(admin, "chest", coachInput({ provider: "anthropic" }));
    const restore = setProviderForTests({
      id: "anthropic",
      generate: async () => {
        throw new ProviderError("rate_limit", "The provider's rate limit was reached.");
      },
    });
    const { reply } = await ask(ada, "chest", "How do I do a push-up?");
    restore();
    expect(reply.source).toBe("demo");
    expect(reply.meta.notice).toContain("demo response");
    const overview = await aiOverview(admin);
    expect(overview.errors[0].errorCode).toBe("rate_limit");
    expect(JSON.stringify(overview)).not.toContain("test-key");
    const db = await getDb();
    await db.delete(schema.aiUsage).where(eq(schema.aiUsage.provider, "anthropic"));
  });
});

describe("conversations", () => {
  it("keeps a separate history for each coach and each member", async () => {
    const legs = await ask(ada, "legs", "How do I perform the goblet squat?");
    await ask(ada, "legs", "What do the hamstrings do?", legs.conversationId);
    const arms = await ask(ada, "arms", "What does the biceps brachii do?");
    const legsList = await listConversations(ada.id, "legs");
    const armsList = await listConversations(ada.id, "arms");
    expect(legsList.some((c) => c.id === legs.conversationId)).toBe(true);
    expect(armsList.some((c) => c.id === legs.conversationId)).toBe(false);
    expect((await getConversation(ada.id, legs.conversationId))!.messages).toHaveLength(4);
    expect((await getConversation(ada.id, arms.conversationId))!.messages).toHaveLength(2);
    // Another member cannot read, extend or delete it.
    expect(await getConversation(bob.id, legs.conversationId)).toBeNull();
    expect((await sendMessage(bob, "legs", legs.conversationId, "hello")).ok).toBe(false);
    expect(await deleteConversation(bob.id, legs.conversationId)).toBe(false);
    // A conversation cannot be continued with a different coach.
    expect((await sendMessage(ada, "arms", legs.conversationId, "hello")).ok).toBe(false);
    expect(await deleteConversation(ada.id, legs.conversationId)).toBe(true);
    expect(await getConversation(ada.id, legs.conversationId)).toBeNull();
  });

  it("rejects empty and over-long questions", async () => {
    expect((await sendMessage(ada, "legs", null, "   ")).ok).toBe(false);
    expect((await sendMessage(ada, "legs", null, "x".repeat(1501))).ok).toBe(false);
    expect((await sendMessage(ada, "nope", null, "hello")).ok).toBe(false);
  });

  it("enforces the daily message limit", async () => {
    const carl = await makeUser("carl@example.test");
    await saveAiSettings(admin, { ...aiDefaults, dailyMessagesPerUser: 2 });
    expect((await sendMessage(carl, "legs", null, "hello")).ok).toBe(true);
    expect((await sendMessage(carl, "arms", null, "hello")).ok).toBe(true);
    const third = await sendMessage(carl, "legs", null, "hello");
    expect(third.ok).toBe(false);
    if (!third.ok) expect(third.error).toContain("limit of 2");
  });

  it("limits bursts of messages", async () => {
    const dana = await makeUser("dana@example.test");
    let blocked = false;
    for (let i = 0; i < 14; i++) if (!(await sendMessage(dana, "legs", null, "hello")).ok) blocked = true;
    expect(blocked).toBe(true);
  });

  it("lets each member choose an avatar per coach", async () => {
    expect((await setAvatar(ada.id, "legs", "maya")).ok).toBe(true);
    expect((await setAvatar(ada.id, "legs", "celebrity")).ok).toBe(false);
    const adaCoaches = await listCoaches(ada.id);
    const bobCoaches = await listCoaches(bob.id);
    expect(adaCoaches.find((c) => c.slug === "legs")!.avatar).toBe("maya");
    expect(adaCoaches.find((c) => c.slug === "arms")!.avatar).toBe(adaCoaches.find((c) => c.slug === "arms")!.defaultAvatar);
    expect(bobCoaches.find((c) => c.slug === "legs")!.avatar).toBe(bobCoaches.find((c) => c.slug === "legs")!.defaultAvatar);
  });
});

describe("admin AI controls", () => {
  it("refuses everything to non-administrators", async () => {
    await expect(updateCoach(ada, "chest", coachInput())).rejects.toThrow(ForbiddenError);
    await expect(setCoachEnabled(ada, "chest", false)).rejects.toThrow(ForbiddenError);
    await expect(saveAiSettings(ada, { ...aiDefaults, liveEnabled: true })).rejects.toThrow(ForbiddenError);
    await expect(saveKnowledge(ada, null, {})).rejects.toThrow(ForbiddenError);
    await expect(aiOverview(ada)).rejects.toThrow(ForbiddenError);
    await expect(listKnowledge(ada)).rejects.toThrow(ForbiddenError);
  });

  it("switches a single coach off immediately, leaving the others on", async () => {
    expect((await setCoachEnabled(admin, "chest", false)).ok).toBe(true);
    const res = await sendMessage(ada, "chest", null, "hello");
    expect(res.ok).toBe(false);
    expect((await sendMessage(ada, "legs", null, "hello")).ok).toBe(true);
    // Other coaches do not offer a hand-over to a coach that is off.
    const { reply } = await ask(ada, "arms", "how do I bench press");
    expect(reply.meta.redirectTo).toBeUndefined();
    expect(reply.content).toContain("switched off");
  });

  it("validates and audits coach edits", async () => {
    const bad = await updateCoach(admin, "chest", coachInput({ systemPrompt: "short", model: "gpt-unknown", defaultAvatar: "celebrity" }));
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.fields ?? {}).sort()).toEqual(["defaultAvatar", "model", "systemPrompt"]);
    expect((await updateCoach(admin, "chest", coachInput({ tagline: "A new tagline." }))).ok).toBe(true);
    expect((await getCoach("chest", ada.id))!.tagline).toBe("A new tagline.");
    const db = await getDb();
    const audit = await db.select().from(schema.auditLog).where(eq(schema.auditLog.action, "coach.update"));
    expect(audit.length).toBeGreaterThan(0);
  });

  it("saves settings, and audits turning live AI on", async () => {
    expect((await saveAiSettings(admin, { ...aiDefaults, monthlyBudgetUsd: -1 })).ok).toBe(false);
    expect((await saveAiSettings(admin, { ...aiDefaults, safetyRules: "" })).ok).toBe(false);
    expect((await getAiSettings()).liveEnabled).toBe(false);
    expect((await saveAiSettings(admin, { ...aiDefaults, liveEnabled: true, monthlyBudgetUsd: 12 })).ok).toBe(true);
    const saved = await getAiSettings();
    expect(saved.liveEnabled).toBe(true);
    expect(saved.monthlyBudgetUsd).toBe(12);
    const db = await getDb();
    expect((await db.select().from(schema.auditLog).where(eq(schema.auditLog.action, "ai.live.enable"))).length).toBeGreaterThan(0);
  });

  it("manages knowledge notes, which the coach then uses", async () => {
    const note = { coachSlug: "arms", title: "Tempo training", keywords: "tempo, slow reps", content: "Tempo means the speed of each phase of a repetition. Lowering the weight under control keeps tension on the muscle.", enabled: true };
    expect((await saveKnowledge(admin, null, { ...note, keywords: "" })).ok).toBe(false);
    expect((await saveKnowledge(admin, null, note)).ok).toBe(true);
    expect((await ask(ada, "arms", "What is tempo?")).reply.content).toContain("speed of each phase");
    // A note for the Arms Coach is not used by the Legs Coach.
    expect((await ask(ada, "legs", "What is tempo?")).reply.content).not.toContain("speed of each phase");
    const saved = (await listKnowledge(admin)).find((n) => n.title === "Tempo training")!;
    expect((await saveKnowledge(admin, saved.id, { ...note, enabled: false })).ok).toBe(true);
    expect((await ask(ada, "arms", "What is tempo?")).reply.content).not.toContain("speed of each phase");
    expect((await deleteKnowledge(admin, saved.id)).ok).toBe(true);
    expect((await deleteKnowledge(admin, saved.id)).ok).toBe(false);
  });
});

describe("conversation history sent to a provider", () => {
  const turns = [{ role: "user" }, { role: "assistant" }, { role: "user" }, { role: "assistant" }];
  it("sends nothing when the setting is 0, and never starts with a coach reply", async () => {
    const { recentHistory } = await import("@/server/ai/service");
    expect(recentHistory(turns, 0)).toEqual([]);
    expect(recentHistory(turns, 2).map((t) => t.role)).toEqual(["user", "assistant"]);
    expect(recentHistory(turns, 3).map((t) => t.role)).toEqual(["user", "assistant"]);
    expect(recentHistory(turns, 40)).toHaveLength(4);
  });
});
