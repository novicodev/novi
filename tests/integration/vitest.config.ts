import { defineConfig } from "vitest/config";

/**
 * Integration project (design D5): runs ONLY via `pnpm test:integration`
 * against the REAL local Supabase stack on 553xx. The root `vitest.config.ts`
 * excludes tests/integration/** so `pnpm test` stays hermetic (R2).
 * The setup file loads .env.test.local and runs the project-identity guard
 * before every suite — without the stack it fails fast with an actionable
 * message and never boots docker.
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
});