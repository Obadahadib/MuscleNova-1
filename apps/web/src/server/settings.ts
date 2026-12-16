import { eq } from "drizzle-orm";
import { getDb, schema } from "./db/client";

/** Platform settings editable from the admin dashboard, with their defaults. */
export const settingDefaults = {
  siteTagline: "Train smarter. Grow stronger. Backed by science.",
  registrationOpen: true,
  supportEmail: "",
} as const;

export type SettingKey = keyof typeof settingDefaults;
export type Settings = { -readonly [K in SettingKey]: (typeof settingDefaults)[K] extends boolean ? boolean : string };

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.select().from(schema.systemSettings);
  const out: Record<string, unknown> = { ...settingDefaults };
  for (const row of rows) {
    if (row.key in settingDefaults && typeof row.value === typeof settingDefaults[row.key as SettingKey]) out[row.key] = row.value;
  }
  return out as Settings;
}

export async function setSetting<K extends SettingKey>(key: K, value: Settings[K], actorId: string): Promise<void> {
  const db = await getDb();
  await db
    .insert(schema.systemSettings)
    .values({ key, value, updatedBy: actorId })
    .onConflictDoUpdate({ target: schema.systemSettings.key, set: { value, updatedBy: actorId, updatedAt: new Date() } });
  await db.insert(schema.auditLog).values({ actorId, action: "settings.update", target: key, meta: { value } });
}

export async function getSetting<K extends SettingKey>(key: K): Promise<Settings[K]> {
  const db = await getDb();
  const [row] = await db.select().from(schema.systemSettings).where(eq(schema.systemSettings.key, key));
  if (row && typeof row.value === typeof settingDefaults[key]) return row.value as Settings[K];
  return settingDefaults[key] as Settings[K];
}
