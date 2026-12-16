/**
 * Administration logic. Every function takes the acting user and re-checks
 * their role here, on the server — hiding a link in the UI is never the control.
 */
import { and, count, desc, eq, gte, ilike, or } from "drizzle-orm";
import { getDb, schema } from "../db/client";
import type { Role } from "../db/schema";
import type { Result, SafeUser } from "../auth/service";
import { revokeAllSessions } from "../auth/service";

export class ForbiddenError extends Error {
  constructor() {
    super("Forbidden");
  }
}

export function assertAdmin(actor: Pick<SafeUser, "role" | "status"> | null | undefined): void {
  if (!actor || actor.role !== "admin" || actor.status !== "active") throw new ForbiddenError();
}

export async function getOverview(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [[total], [newThisWeek], [activeThisWeek], [suspended], [outbox], byRole] = await Promise.all([
    db.select({ n: count() }).from(schema.users),
    db.select({ n: count() }).from(schema.users).where(gte(schema.users.createdAt, weekAgo)),
    db.select({ n: count() }).from(schema.users).where(gte(schema.users.lastLoginAt, weekAgo)),
    db.select({ n: count() }).from(schema.users).where(eq(schema.users.status, "suspended")),
    db.select({ n: count() }).from(schema.emailOutbox),
    db.select({ role: schema.users.role, n: count() }).from(schema.users).groupBy(schema.users.role),
  ]);
  const recentAudit = await db
    .select({ id: schema.auditLog.id, action: schema.auditLog.action, target: schema.auditLog.target, createdAt: schema.auditLog.createdAt, actor: schema.users.displayName })
    .from(schema.auditLog)
    .leftJoin(schema.users, eq(schema.users.id, schema.auditLog.actorId))
    .orderBy(desc(schema.auditLog.createdAt))
    .limit(8);
  return {
    totalUsers: total.n,
    newThisWeek: newThisWeek.n,
    activeThisWeek: activeThisWeek.n,
    suspended: suspended.n,
    outboxCount: outbox.n,
    byRole: Object.fromEntries(byRole.map((r) => [r.role, r.n])) as Partial<Record<Role, number>>,
    recentAudit,
  };
}

export async function listUsers(actor: SafeUser, query = "") {
  assertAdmin(actor);
  const db = await getDb();
  const q = query.trim().slice(0, 100).replace(/[%_\\]/g, "\\$&");
  const where = q ? or(ilike(schema.users.email, `%${q}%`), ilike(schema.users.displayName, `%${q}%`)) : undefined;
  return db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      displayName: schema.users.displayName,
      role: schema.users.role,
      status: schema.users.status,
      emailVerifiedAt: schema.users.emailVerifiedAt,
      lastLoginAt: schema.users.lastLoginAt,
      createdAt: schema.users.createdAt,
    })
    .from(schema.users)
    .where(where)
    .orderBy(desc(schema.users.createdAt))
    .limit(200);
}

async function activeAdminCount(): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ n: count() }).from(schema.users).where(and(eq(schema.users.role, "admin"), eq(schema.users.status, "active")));
  return row.n;
}

export async function setUserRole(actor: SafeUser, userId: string, role: Role): Promise<Result> {
  assertAdmin(actor);
  if (!schema.userRole.enumValues.includes(role)) return { ok: false, error: "Unknown role." };
  if (actor.id === userId) return { ok: false, error: "You cannot change your own role." };
  const db = await getDb();
  const [target] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!target) return { ok: false, error: "User not found." };
  if (target.role === "admin" && role !== "admin" && target.status === "active" && (await activeAdminCount()) <= 1) {
    return { ok: false, error: "At least one active administrator is required." };
  }
  await db.update(schema.users).set({ role, updatedAt: new Date() }).where(eq(schema.users.id, userId));
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "user.role", target: target.email, meta: { from: target.role, to: role } });
  return { ok: true };
}

export async function setUserStatus(actor: SafeUser, userId: string, status: "active" | "suspended"): Promise<Result> {
  assertAdmin(actor);
  if (status !== "active" && status !== "suspended") return { ok: false, error: "Unknown status." };
  if (actor.id === userId) return { ok: false, error: "You cannot suspend your own account." };
  const db = await getDb();
  const [target] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  if (!target) return { ok: false, error: "User not found." };
  await db.update(schema.users).set({ status, updatedAt: new Date() }).where(eq(schema.users.id, userId));
  if (status === "suspended") await revokeAllSessions(userId);
  await db.insert(schema.auditLog).values({ actorId: actor.id, action: "user.status", target: target.email, meta: { to: status } });
  return { ok: true };
}

export async function listOutbox(actor: SafeUser) {
  assertAdmin(actor);
  const db = await getDb();
  return db.select().from(schema.emailOutbox).orderBy(desc(schema.emailOutbox.createdAt)).limit(50);
}
