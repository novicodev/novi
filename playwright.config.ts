import { defineConfig, devices } from "@playwright/test";
import { assertLocalNoviStack, loadTestEnv } from "./tests/helpers/test-env";

/**
 * Playwright harness (design D6/D3).
 *
 * Runs against the PROD build (`pnpm build && pnpm start`) on :3100 so the
 * developer's dev server on :3000 stays untouched. Chromium-only project
 * (cached browser). The webServer injects the LOCAL test env at process level
 * (`env: { ...process.env, ...testEnv }`) — process-level precedence beats
 * Next.js env-file baking, so `next build` never inlines HOSTED
 * `NEXT_PUBLIC_*` values from `.env.local`.
 *
 * The guard aborts startup unless SUPABASE_URL is loopback AND the stack
 * answers with the novi identity markers.
 */

const testEnv = loadTestEnv();
await assertLocalNoviStack(testEnv);

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? testEnv.BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm build && pnpm start",
    port: 3100,
    reuseExistingServer: true,
    timeout: 180_000,
    env: { ...process.env, ...testEnv },
  },
});
