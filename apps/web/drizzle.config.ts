import { defineConfig } from "drizzle-kit";

// Generates SQL migrations from src/server/db/schema.ts into /database/migrations.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "../../database/migrations",
});
