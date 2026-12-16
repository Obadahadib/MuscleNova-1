/**
 * Applies database migrations.
 *
 *   npm run db:migrate
 *
 * With a PostgreSQL DATABASE_URL this migrates that server. Without one, the
 * embedded database migrates itself whenever the app starts, and this script
 * simply does the same on demand.
 */
import { getDb, migrationsFolder } from "../src/server/db/client";

async function main() {
  const url = process.env.DATABASE_URL?.trim();
  if (url && /^postgres(ql)?:\/\//.test(url)) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url });
    await migrate(drizzle(pool), { migrationsFolder: migrationsFolder() });
    await pool.end();
    console.log("PostgreSQL migrations applied.");
  } else {
    await getDb();
    console.log("Embedded database is up to date.");
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
