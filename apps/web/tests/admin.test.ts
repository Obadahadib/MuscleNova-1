import { beforeEach, describe, expect, it } from "vitest";
import { ForbiddenError, getOverview, listOutbox, listUsers, setUserRole, setUserStatus } from "@/server/admin/service";
import { createSession, getSessionUser } from "@/server/auth/service";
import { getSettings, setSetting } from "@/server/settings";
import { freshDatabase, makeUser } from "./helpers";

beforeEach(freshDatabase);

describe("admin permissions", () => {
  it("refuses every admin operation to regular users and trainers", async () => {
    const user = await makeUser("user@example.com");
    const trainer = await makeUser("trainer@example.com", "trainer");
    for (const actor of [user, trainer]) {
      await expect(getOverview(actor)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(listUsers(actor)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(listOutbox(actor)).rejects.toBeInstanceOf(ForbiddenError);
      await expect(setUserRole(actor, actor.id, "admin")).rejects.toBeInstanceOf(ForbiddenError);
      await expect(setUserStatus(actor, user.id, "suspended")).rejects.toBeInstanceOf(ForbiddenError);
    }
  });

  it("refuses a suspended administrator", async () => {
    const admin = await makeUser("admin@example.com", "admin");
    await expect(getOverview({ ...admin, status: "suspended" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("user management", () => {
  it("lists and searches users", async () => {
    const admin = await makeUser("admin@example.com", "admin", "Site Admin");
    await makeUser("ada@example.com", "user", "Ada Lovelace");
    await makeUser("bob@example.com", "user", "Bob");
    expect(await listUsers(admin)).toHaveLength(3);
    expect((await listUsers(admin, "lovelace")).map((u) => u.email)).toEqual(["ada@example.com"]);
    expect(await listUsers(admin, "%")).toHaveLength(0);
  });

  it("changes roles but never the admin's own, and reports counts", async () => {
    const admin = await makeUser("admin@example.com", "admin");
    const ada = await makeUser("ada@example.com");
    expect((await setUserRole(admin, ada.id, "trainer")).ok).toBe(true);
    expect((await setUserRole(admin, admin.id, "user")).ok).toBe(false);
    const overview = await getOverview(admin);
    expect(overview.totalUsers).toBe(2);
    expect(overview.byRole).toEqual({ admin: 1, trainer: 1 });
    expect(overview.recentAudit[0].action).toBe("user.role");
  });

  it("suspending a user ends their sessions immediately", async () => {
    const admin = await makeUser("admin@example.com", "admin");
    const ada = await makeUser("ada@example.com");
    const { token } = await createSession(ada.id);
    expect((await setUserStatus(admin, ada.id, "suspended")).ok).toBe(true);
    expect(await getSessionUser(token)).toBeNull();
    expect((await setUserStatus(admin, admin.id, "suspended")).ok).toBe(false);
  });
});

describe("settings", () => {
  it("returns defaults, then stored values", async () => {
    const admin = await makeUser("admin@example.com", "admin");
    expect((await getSettings()).registrationOpen).toBe(true);
    await setSetting("siteTagline", "New tagline", admin.id);
    await setSetting("registrationOpen", false, admin.id);
    const s = await getSettings();
    expect(s.siteTagline).toBe("New tagline");
    expect(s.registrationOpen).toBe(false);
  });
});
