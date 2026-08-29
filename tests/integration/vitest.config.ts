import { defineConfig } from "vitest/config";
import path from "path";

/**
 * Integration project (design D5): runs ONLY via `pnpm test:integration`
 * against the REAL local Supabase stack on 553xx. The root `vitest.config.ts`
 * excludes tests/integration/** so `pnpm test` stays hermetic (R2).
 * The setup file loads .env.test.local and runs the project-identity guard
 * before every suite — without the stack it fails fast with an actionable
 * message and never boots docker.
 *
 * The `@` alias mirrors the root config so integration suites can import the
 * PURE onboarding/transform modules (e.g. `buildCorrectedEventState` for the
 * WU-3 admin-correction contract) under the same paths the app uses.
 */
export default defineConfig({
  test: {
    include: ["tests/integration/**/*.test.ts"],
    environment: "node",
    globals: false,
    setupFiles: ["./tests/integration/setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "../../src"),
    },
  },
});