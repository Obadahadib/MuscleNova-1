import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: { DATABASE_URL: "memory://", SKIP_SEED: "1" },
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
