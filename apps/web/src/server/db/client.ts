/**
 * Database access. One code path for two engines:
 *  - no DATABASE_URL (default): embedded PostgreSQL (PGlite) stored in ./.data/pglite — free, no install.
 *  - DATABASE_URL=memory://     : in-memory PGlite (used by automated tests).
 *  - DATABASE_URL=postgres://…  : a real PostgreSQL server (production / hosted).
 * The schema and migrations are identical in all three cases.
 */
import path from "node:path";
import fs from "node:fs";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const globalStore = globalThis as unknown as { __musclenovaDb?: Promise<Db> };

export function migrationsFolder(): string {
  if (process.env.MIGRATIONS_DIR) return process.env.MIGRATIONS_DIR;
  // apps/web -> repository root /database/migrations
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), "..", "..", "database", "migrations");
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL?.trim();

  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 10 });
    // Real Postgres is migrated explicitly with `npm run db:migrate`.
    return drizzle(pool, { schema }) as unknown as Db;
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");

  let client;
  if (url === "memory://") {
    client = new PGlite();
  } else {
    const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.PGLITE_DIR ?? ".data/pglite");
    fs.mkdirSync(dir, { recursive: true });
    client = new PGlite(dir);
  }
  const db = drizzle(client, { schema });
  // The embedded database migrates itself on start, so a fresh clone just works.
  await migrate(db, { migrationsFolder: migrationsFolder() });
  const ready = db as unknown as Db;
  // A brand-new embedded database gets the starter anatomy, exercises, coach configuration, food database, recipes, research library and supplement guide.
  if (process.env.SKIP_SEED !== "1") {
    const { libraryIsEmpty, seedLibrary } = await import("../library/seed");
    if (await libraryIsEmpty(ready)) await seedLibrary(ready);
    const { coachesAreEmpty, seedCoaches } = await import("../ai/seed");
    if (await coachesAreEmpty(ready)) await seedCoaches(ready);
    const { foodsAreEmpty, seedNutrition } = await import("../nutrition/seed");
    if (await foodsAreEmpty(ready)) await seedNutrition(ready);
    const { researchIsEmpty, seedResearch } = await import("../research/seed");
    if (await researchIsEmpty(ready)) await seedResearch(ready);
  }
  return ready;
}

export function getDb(): Promise<Db> {
  if (!globalStore.__musclenovaDb) {
    globalStore.__musclenovaDb = connect().catch((err) => {
      globalStore.__musclenovaDb = undefined;
      throw err;
    });
  }
  return globalStore.__musclenovaDb;
}

/** Test helper: drop the cached connection so the next getDb() starts clean. */
export function resetDbForTests(): void {
  globalStore.__musclenovaDb = undefined;
}

export { schema };
