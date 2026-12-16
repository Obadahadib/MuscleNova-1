/**
 * Adds any missing starter content (muscle categories, muscles, equipment,
 * exercises). It never overwrites or deletes existing rows.
 *
 *   npm run db:seed
 *
 * The embedded database seeds itself the first time it is created, so this is
 * mainly for a PostgreSQL server. Note: starter exercises you deleted in the
 * admin area are added back by this command.
 */
import { getDb } from "../src/server/db/client";
import { seedLibrary } from "../src/server/library/seed";

async function main() {
  const added = await seedLibrary(await getDb());
  console.log(`Seed complete: ${added.muscles} muscles and ${added.exercises} exercises added.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
