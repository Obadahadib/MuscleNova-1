import { resetDbForTests } from "@/server/db/client";
import { clearRateLimits } from "@/server/auth/rate-limit";
import { registerUser } from "@/server/auth/service";
import type { Role } from "@/server/db/schema";

/** Each test gets a brand-new in-memory database with all migrations applied. */
export function freshDatabase(): void {
  resetDbForTests();
  clearRateLimits();
}

export const PASSWORD = "correct-horse-42";

export async function makeUser(email: string, role: Role = "user", displayName = "Test User") {
  const res = await registerUser({ email, password: PASSWORD, displayName }, { role });
  if (!res.ok) throw new Error("makeUser failed: " + JSON.stringify(res));
  return res.user;
}
