/**
 * Adds any missing starter content (muscle categories, muscles, equipment,
 * exercises, coaches and their knowledge notes, foods, recipes, research articles, supplements). It never overwrites or deletes existing rows.
 *
 *   npm run db:seed
 *
 * The embedded database seeds itself the first time it is created, so this is
 * mainly for a PostgreSQL server. Note: starter exercises you deleted in the
 * admin area are added back by this command.
 */
import { getDb } from "../src/server/db/client";
import { seedCoaches } from "../src/server/ai/seed";
import { seedLibrary } from "../src/server/library/seed";
import { seedNutrition } from "../src/server/nutrition/seed";
import { seedResearch } from "../src/server/research/seed";

async function main() {
  const db = await getDb();
  const added = await seedLibrary(db);
  const ai = await seedCoaches(db);
  const food = await seedNutrition(db);
  const research = await seedResearch(db);
  console.log(`Seed complete: ${added.muscles} muscles, ${added.exercises} exercises, ${ai.coaches} coaches, ${ai.notes} knowledge notes, ${food.foods} foods, ${food.recipes} recipes, ${research.articles} research articles and ${research.supplements} supplements added.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
