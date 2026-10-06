import { defineConfig } from "@playwright/test";

// Isolated CSS/primitive smoke; no app server, auth or database operations.
export default defineConfig({
  testDir: "../../e2e", testMatch: "semantic-surfaces.spec.ts",
  reporter: "list", workers: 1, retries: 0,
  use: { browserName: "chromium" },
});
