import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/server/db/client";
import { hashPassword, sha256, verifyPassword } from "@/server/auth/crypto";
import { rateLimit } from "@/server/auth/rate-limit";
import {
  authenticate,
  changePassword,
  createSession,
  deleteAccount,
  exportUserData,
  getProfile,
  getSessionUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
  revokeSession,
  updateProfile,
  verifyEmail,
} from "@/server/auth/service";
import { setSetting } from "@/server/settings";
import { freshDatabase, makeUser, PASSWORD } from "./helpers";

beforeEach(freshDatabase);

async function lastMailToken(kind: string): Promise<string> {
  const db = await getDb();
  const rows = await db.select().from(schema.emailOutbox).where(eq(schema.emailOutbox.kind, kind));
  const match = rows.at(-1)?.body.match(/token=([\w-]+)/);
  if (!match) throw new Error("no token mail of kind " + kind);
  return match[1];
}

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const hash = await hashPassword("s3cret-password");
    expect(hash).not.toContain("s3cret-password");
    expect(await verifyPassword("s3cret-password", hash)).toBe(true);
    expect(await verifyPassword("s3cret-passworD", hash)).toBe(false);
    expect(await verifyPassword("x", "not-a-hash")).toBe(false);
  });
});

describe("registration", () => {
  it("creates a user with a profile, a hashed password and a verification mail", async () => {
    const res = await registerUser({ email: "  Ada@Example.com ", password: PASSWORD, displayName: "Ada" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.user.email).toBe("ada@example.com");
    expect(res.user.role).toBe("user");
    expect("passwordHash" in res.user).toBe(false);
    const db = await getDb();
    const [row] = await db.select().from(schema.users);
    expect(row.passwordHash.startsWith("scrypt$")).toBe(true);
    expect(await getProfile(res.user.id)).not.toBeNull();
    expect(await lastMailToken("email_verify")).toBeTruthy();
  });

  it("rejects duplicate emails regardless of letter case", async () => {
    await makeUser("ada@example.com");
    const res = await registerUser({ email: "ADA@example.com", password: PASSWORD, displayName: "Ada 2" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.fields?.email).toMatch(/already exists/);
  });

  it("rejects weak passwords and invalid emails", async () => {
    const res = await registerUser({ email: "nope", password: "short", displayName: "A" });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(Object.keys(res.fields ?? {}).sort()).toEqual(["displayName", "email", "password"]);
  });

  it("cannot self-assign a role through input", async () => {
    const res = await registerUser({ email: "eve@example.com", password: PASSWORD, displayName: "Eve", role: "admin" });
    expect(res.ok && res.user.role).toBe("user");
  });

  it("is refused when an administrator has closed registration", async () => {
    const admin = await makeUser("admin@example.com", "admin");
    await setSetting("registrationOpen", false, admin.id);
    const res = await registerUser({ email: "late@example.com", password: PASSWORD, displayName: "Late" });
    expect(res.ok).toBe(false);
  });
});

describe("login and sessions", () => {
  it("accepts correct credentials and rejects wrong ones with the same message", async () => {
    await makeUser("ada@example.com");
    expect((await authenticate({ email: "ada@example.com", password: PASSWORD })).ok).toBe(true);
    const wrong = await authenticate({ email: "ada@example.com", password: "wrong-password-1" });
    const unknown = await authenticate({ email: "nobody@example.com", password: "wrong-password-1" });
    expect(wrong.ok).toBe(false);
    expect(unknown.ok).toBe(false);
    if (!wrong.ok && !unknown.ok) expect(wrong.error).toBe(unknown.error);
  });

  it("stores only a hash of the session token and resolves it to the user", async () => {
    const user = await makeUser("ada@example.com");
    const { token } = await createSession(user.id, "vitest");
    const db = await getDb();
    const [row] = await db.select().from(schema.sessions);
    expect(row.tokenHash).toBe(sha256(token));
    expect(row.tokenHash).not.toBe(token);
    expect((await getSessionUser(token))?.id).toBe(user.id);
    expect(await getSessionUser("forged-token")).toBeNull();
    expect(await getSessionUser(undefined)).toBeNull();
  });

  it("ignores expired and revoked sessions", async () => {
    const user = await makeUser("ada@example.com");
    const a = await createSession(user.id);
    const db = await getDb();
    await db.update(schema.sessions).set({ expiresAt: new Date(Date.now() - 1000) });
    expect(await getSessionUser(a.token)).toBeNull();
    const b = await createSession(user.id);
    await revokeSession(b.token);
    expect(await getSessionUser(b.token)).toBeNull();
  });
});

describe("email verification", () => {
  it("verifies once and then the link is dead", async () => {
    const user = await makeUser("ada@example.com");
    const token = await lastMailToken("email_verify");
    expect((await verifyEmail(token)).ok).toBe(true);
    expect((await verifyEmail(token)).ok).toBe(false);
    const db = await getDb();
    const [row] = await db.select().from(schema.users).where(eq(schema.users.id, user.id));
    expect(row.emailVerifiedAt).toBeInstanceOf(Date);
  });
});

describe("password reset", () => {
  it("sends no mail for unknown addresses", async () => {
    await requestPasswordReset("nobody@example.com");
    const db = await getDb();
    expect(await db.select().from(schema.emailOutbox)).toHaveLength(0);
  });

  it("resets the password once, signs out every session, and rejects reuse", async () => {
    const user = await makeUser("ada@example.com");
    const session = await createSession(user.id);
    await requestPasswordReset("Ada@example.com");
    const token = await lastMailToken("password_reset");
    expect((await resetPassword(token, "weak")).ok).toBe(false);
    expect((await resetPassword(token, "brand-new-pass-99")).ok).toBe(true);
    expect((await resetPassword(token, "another-pass-100")).ok).toBe(false);
    expect(await getSessionUser(session.token)).toBeNull();
    expect((await authenticate({ email: "ada@example.com", password: PASSWORD })).ok).toBe(false);
    expect((await authenticate({ email: "ada@example.com", password: "brand-new-pass-99" })).ok).toBe(true);
  });

  it("rejects expired reset links", async () => {
    await makeUser("ada@example.com");
    await requestPasswordReset("ada@example.com");
    const token = await lastMailToken("password_reset");
    const db = await getDb();
    await db.update(schema.authTokens).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await resetPassword(token, "brand-new-pass-99")).ok).toBe(false);
  });
});

describe("account management", () => {
  it("changes the password only with the current one", async () => {
    const user = await makeUser("ada@example.com");
    expect((await changePassword(user.id, "wrong-password-1", "brand-new-pass-99")).ok).toBe(false);
    expect((await changePassword(user.id, PASSWORD, "brand-new-pass-99")).ok).toBe(true);
    expect((await authenticate({ email: "ada@example.com", password: "brand-new-pass-99" })).ok).toBe(true);
  });

  it("validates and saves the profile", async () => {
    const user = await makeUser("ada@example.com");
    const bad = await updateProfile(user.id, { displayName: "Ada", heightCm: "999", weightKg: "70" });
    expect(bad.ok).toBe(false);
    const good = await updateProfile(user.id, { displayName: "Ada L.", heightCm: "168", weightKg: "61.5", experience: "intermediate", goal: "hypertrophy", trainingDaysPerWeek: "4", dateOfBirth: "", bio: "" });
    expect(good.ok).toBe(true);
    const profile = await getProfile(user.id);
    expect(Number(profile?.heightCm)).toBe(168);
    expect(Number(profile?.weightKg)).toBe(61.5);
    expect(profile?.goal).toBe("hypertrophy");
  });

  it("exports the user's own data without the password hash", async () => {
    const user = await makeUser("ada@example.com");
    const data = await exportUserData(user.id);
    expect(data?.account.email).toBe("ada@example.com");
    expect(JSON.stringify(data)).not.toContain("scrypt$");
  });

  it("deletes the account and everything attached to it", async () => {
    const user = await makeUser("ada@example.com");
    const { token } = await createSession(user.id);
    expect((await deleteAccount(user.id, "wrong-password-1")).ok).toBe(false);
    expect((await deleteAccount(user.id, PASSWORD)).ok).toBe(true);
    const db = await getDb();
    expect(await db.select().from(schema.users)).toHaveLength(0);
    expect(await db.select().from(schema.profiles)).toHaveLength(0);
    expect(await db.select().from(schema.sessions)).toHaveLength(0);
    expect(await getSessionUser(token)).toBeNull();
  });

  it("refuses to delete the only administrator", async () => {
    const admin = await makeUser("admin@example.com", "admin");
    expect((await deleteAccount(admin.id, PASSWORD)).ok).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and recovers after the window", () => {
    for (let i = 0; i < 5; i++) expect(rateLimit("k", 5, 1000, 0).ok).toBe(true);
    const blocked = rateLimit("k", 5, 1000, 10);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);
    expect(rateLimit("k", 5, 1000, 1001).ok).toBe(true);
  });
});
