import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "../../e2e", testMatch: "composition-frames.spec.ts",
  reporter: "list", workers: 1, retries: 0,
  use: { browserName: "chromium" },
});
