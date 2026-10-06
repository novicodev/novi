import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../../e2e", testMatch: "hero-safe-areas.spec.ts",
  reporter: "list", workers: 1, retries: 0,
  use: { browserName: "chromium" },
});
