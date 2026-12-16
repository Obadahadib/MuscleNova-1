/**
 * Creates (or promotes) the administrator account.
 *
 *   npm run admin:create
 *
 * Reads ADMIN_EMAIL, ADMIN_PASSWORD and ADMIN_NAME from .env.local.
 * Stop the dev server first when using the embedded database: it allows one
 * process at a time.
 */
import { eq } from "drizzle-orm";
import { getDb, schema } from "../src/server/db/client";
import { registerUser } from "../src/server/auth/service";
import { hashPassword } from "../src/server/auth/crypto";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const displayName = process.env.ADMIN_NAME?.trim() || "Administrator";
  if (!email || !password) {
    console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD in apps/web/.env.local first (see .env.example).");
    process.exit(1);
  }
  const db = await getDb();
  const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (existing) {
    if (existing.role === "admin") {
      await db.update(schema.users).set({ status: "active", updatedAt: new Date() }).where(eq(schema.users.id, existing.id));
      console.log(`${email} is already an administrator (password unchanged).`);
    } else {
      // Anyone could have registered this address first. Promoting it with their password would hand them the admin area,
      // so the password is replaced with ADMIN_PASSWORD and every existing sign-in is ended.
      await db.update(schema.users).set({ role: "admin", status: "active", passwordHash: await hashPassword(password), emailVerifiedAt: existing.emailVerifiedAt ?? new Date(), updatedAt: new Date() }).where(eq(schema.users.id, existing.id));
      await db.delete(schema.sessions).where(eq(schema.sessions.userId, existing.id));
      console.log(`Existing account ${email} is now an administrator. Its password was set to ADMIN_PASSWORD and it was signed out everywhere.`);
    }
  } else {
    const res = await registerUser({ email, password, displayName }, { role: "admin", skipRegistrationCheck: true });
    if (!res.ok) {
      console.error("Could not create the administrator:", res.error, res.fields ?? "");
      process.exit(1);
    }
    await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, res.user.id));
    console.log(`Administrator ${email} created.`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
