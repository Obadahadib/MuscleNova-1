/**
 * Authentication and account logic. Pure server code with no dependency on
 * Next.js request APIs, so it is covered directly by automated tests.
 */
import { and, asc, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { Role, User } from "../db/schema";
import { appUrl, sendMail } from "../mail";
import { getSetting } from "../settings";
import { dummyHash, hashPassword, randomToken, sha256, verifyPassword } from "./crypto";
import { type FieldErrors, fieldErrors, loginSchema, passwordSchema, profileSchema, registerSchema } from "./validation";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
const VERIFY_TTL_MS = 48 * 60 * 60 * 1000;

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; fields?: FieldErrors };
export type SafeUser = Omit<User, "passwordHash">;

function safe(user: User): SafeUser {
  const { passwordHash: _omit, ...rest } = user;
  void _omit;
  return rest;
}

export async function registerUser(input: unknown, opts: { role?: Role; skipRegistrationCheck?: boolean } = {}): Promise<Result<{ user: SafeUser }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  if (!opts.skipRegistrationCheck && !(await getSetting("registrationOpen"))) {
    return { ok: false, error: "Registration is currently closed." };
  }
  const db = await getDb();
  const { email, password, displayName } = parsed.data;
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing) return { ok: false, error: "Please fix the highlighted fields.", fields: { email: "An account with this email already exists." } };

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(schema.users)
    .values({ email, passwordHash, displayName, role: opts.role ?? "user" })
    .returning();
  await db.insert(schema.profiles).values({ userId: user.id });
  await issueEmailVerification(user.id);
  return { ok: true, user: safe(user) };
}

export async function authenticate(input: unknown): Promise<Result<{ user: SafeUser }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data.email));
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await dummyHash()));
  if (!user || !valid) return { ok: false, error: "Incorrect email or password." };
  if (user.status !== "active") return { ok: false, error: "This account has been suspended. Contact support." };
  return { ok: true, user: safe(user) };
}

export async function createSession(userId: string, userAgent?: string | null): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(schema.sessions).values({ userId, tokenHash: sha256(token), expiresAt, userAgent: userAgent?.slice(0, 300) ?? null });
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, userId));
  // Opportunistic cleanup of expired sessions.
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
  return { token, expiresAt };
}

/** Resolves a session cookie token to its user. Suspended users have no valid session. */
export async function getSessionUser(token: string | undefined | null): Promise<SafeUser | null> {
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.tokenHash, sha256(token)), gt(schema.sessions.expiresAt, new Date())));
  if (!row || row.user.status !== "active") return null;
  return safe(row.user);
}

export async function revokeSession(token: string | undefined | null): Promise<void> {
  if (!token) return;
  const db = await getDb();
  await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, sha256(token)));
}

export async function revokeAllSessions(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

async function issueToken(userId: string, type: "password_reset" | "email_verify", ttlMs: number): Promise<string> {
  const db = await getDb();
  // Only one live token of each type per user.
  await db.delete(schema.authTokens).where(and(eq(schema.authTokens.userId, userId), eq(schema.authTokens.type, type)));
  const token = randomToken();
  await db.insert(schema.authTokens).values({ userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) });
  return token;
}

async function consumeToken(token: string, type: "password_reset" | "email_verify"): Promise<string | null> {
  if (!token) return null;
  const db = await getDb();
  const [row] = await db
    .update(schema.authTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(schema.authTokens.tokenHash, sha256(token)),
        eq(schema.authTokens.type, type),
        isNull(schema.authTokens.usedAt),
        gt(schema.authTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: schema.authTokens.userId });
  return row?.userId ?? null;
}

export async function issueEmailVerification(userId: string): Promise<void> {
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!user || user.emailVerifiedAt) return;
  const token = await issueToken(userId, "email_verify", VERIFY_TTL_MS);
  await sendMail({
    to: user.email,
    kind: "email_verify",
    subject: "Confirm your MuscleNova email address",
    body: `Hi ${user.displayName},\n\nConfirm your email address by opening this link (valid for 48 hours):\n${appUrl(`/verify-email?token=${token}`)}\n\nIf you did not create a MuscleNova account, ignore this message.`,
  });
}

export async function verifyEmail(token: string): Promise<Result> {
  const userId = await consumeToken(token, "email_verify");
  if (!userId) return { ok: false, error: "This verification link is invalid or has expired." };
  const db = await getDb();
  await db.update(schema.users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(schema.users.id, userId));
  return { ok: true };
}

/** Always succeeds from the caller's point of view, so it cannot be used to discover registered emails. */
export async function requestPasswordReset(emailInput: string): Promise<void> {
  const email = String(emailInput ?? "").trim().toLowerCase();
  if (!email) return;
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!user || user.status !== "active") return;
  const token = await issueToken(user.id, "password_reset", RESET_TTL_MS);
  await sendMail({
    to: user.email,
    kind: "password_reset",
    subject: "Reset your MuscleNova password",
    body: `Hi ${user.displayName},\n\nSet a new password with this link (valid for 1 hour, single use):\n${appUrl(`/reset-password?token=${token}`)}\n\nIf you did not ask for this, ignore this message — your password stays unchanged.`,
  });
}

export async function resetPassword(token: string, newPassword: string): Promise<Result> {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: { password: parsed.error.issues[0].message } };
  const userId = await consumeToken(token, "password_reset");
  if (!userId) return { ok: false, error: "This reset link is invalid or has expired. Request a new one." };
  const db = await getDb();
  await db.update(schema.users).set({ passwordHash: await hashPassword(parsed.data), updatedAt: new Date() }).where(eq(schema.users.id, userId));
  await revokeAllSessions(userId);
  return { ok: true };
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<Result> {
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    return { ok: false, error: "Please fix the highlighted fields.", fields: { currentPassword: "Current password is incorrect." } };
  }
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: { newPassword: parsed.error.issues[0].message } };
  await db.update(schema.users).set({ passwordHash: await hashPassword(parsed.data), updatedAt: new Date() }).where(eq(schema.users.id, userId));
  await revokeAllSessions(userId);
  return { ok: true };
}

export async function getProfile(userId: string) {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  return profile ?? null;
}

export async function updateProfile(userId: string, input: unknown): Promise<Result> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error) };
  const { displayName, heightCm, weightKg, ...rest } = parsed.data;
  const values = {
    ...rest,
    heightCm: heightCm === null ? null : String(heightCm),
    weightKg: weightKg === null ? null : String(weightKg),
    updatedAt: new Date(),
  };
  const db = await getDb();
  await db.update(schema.users).set({ displayName, updatedAt: new Date() }).where(eq(schema.users.id, userId));
  await db
    .insert(schema.profiles)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: schema.profiles.userId, set: values });
  return { ok: true };
}

/** Everything MuscleNova stores about one user, for the "Download my data" control. */
export async function exportUserData(userId: string) {
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!user) return null;
  const profile = await getProfile(userId);
  const sessions = await db
    .select({ createdAt: schema.sessions.createdAt, expiresAt: schema.sessions.expiresAt, userAgent: schema.sessions.userAgent })
    .from(schema.sessions)
    .where(eq(schema.sessions.userId, userId));
  const favourites = await db
    .select({ exercise: schema.exercises.name, savedAt: schema.exerciseFavorites.createdAt })
    .from(schema.exerciseFavorites)
    .innerJoin(schema.exercises, eq(schema.exercises.id, schema.exerciseFavorites.exerciseId))
    .where(eq(schema.exerciseFavorites.userId, userId));
  const conversations = await db
    .select({ id: schema.coachConversations.id, coach: schema.coachConversations.coachSlug, title: schema.coachConversations.title, createdAt: schema.coachConversations.createdAt })
    .from(schema.coachConversations)
    .where(eq(schema.coachConversations.userId, userId))
    .orderBy(asc(schema.coachConversations.createdAt));
  const messages = conversations.length
    ? await db
        .select({ conversationId: schema.coachMessages.conversationId, role: schema.coachMessages.role, source: schema.coachMessages.source, content: schema.coachMessages.content, createdAt: schema.coachMessages.createdAt })
        .from(schema.coachMessages)
        .where(inArray(schema.coachMessages.conversationId, conversations.map((c) => c.id)))
        .orderBy(asc(schema.coachMessages.createdAt))
    : [];
  const coachConversations = conversations.map(({ id, ...c }) => ({ ...c, messages: messages.filter((m) => m.conversationId === id).map((m) => ({ role: m.role, source: m.source, content: m.content, createdAt: m.createdAt })) }));
  return { exportedAt: new Date().toISOString(), account: safe(user), profile, sessions, favouriteExercises: favourites, coachConversations };
}

/** Permanently deletes the account; profile, sessions and tokens cascade. */
export async function deleteAccount(userId: string, password: string): Promise<Result> {
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { ok: false, error: "Please fix the highlighted fields.", fields: { password: "Password is incorrect." } };
  }
  if (user.role === "admin") {
    const admins = await db.select({ id: schema.users.id }).from(schema.users).where(and(eq(schema.users.role, "admin"), eq(schema.users.status, "active")));
    if (admins.length <= 1) return { ok: false, error: "You are the only administrator. Promote another administrator before deleting this account." };
  }
  await db.delete(schema.users).where(eq(schema.users.id, userId));
  // Stored messages are not linked to the account, so remove the ones addressed to it as well.
  await db.delete(schema.emailOutbox).where(eq(schema.emailOutbox.toEmail, user.email));
  return { ok: true };
}
