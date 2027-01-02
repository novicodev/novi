import { defineConfig, devices } from "@playwright/test";
import { loadTestEnv } from "./tests/helpers/test-env";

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
 * Loading .env.test.local is synchronous and happens here; the ASYNC write
 * guard (loopback host + novi identity markers) runs once per session in
 * e2e/global-setup.ts — Playwright's CJS config transpile rejects top-level
 * await and async factories, so the config file must stay a plain object.
 */

const testEnv = loadTestEnv();

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 30_000,
  retries: 1,
  reporter: [["list"]],
  use: {
    baseURL: testEnv.BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm build && pnpm start",
      port: 3100,
      // Always rebuild+restart with the injected env: a reused stale server
      // would carry the previous (possibly hosted-key) bundle (review C2).
      reuseExistingServer: false,
      timeout: 180_000,
      // PORT pins `next start` to :3100 (dev :3000 stays untouched).
      env: { ...process.env, ...testEnv, PORT: "3100", NOVI_SIMPLE_PRODUCTION: "0" },
    },
    {
      // Same production build, flag on (#367): NOVI_SIMPLE_PRODUCTION is read
      // at request time, so `e2e/simple-production.spec.ts` targets :3101
      // while every other spec keeps exercising the current flow on :3100.
      command: "pnpm start",
      port: 3101,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { ...process.env, ...testEnv, PORT: "3101", NOVI_SIMPLE_PRODUCTION: "1" },
    },
    {
      // Same production build with Wompi on and invented test keys. Its API is
      // the loopback stand-in that `e2e/wompi-payment.spec.ts` starts; no run
      // ever reaches Wompi.
      command: "pnpm start",
      port: 3102,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { ...process.env, ...testEnv, PORT: "3102", VERCEL_ENV: "", NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3102",
        WOMPI_ENABLED: "true", WOMPI_API_URL: "http://127.0.0.1:4010/v1", WOMPI_PUBLIC_KEY: "pub_test_e2e", WOMPI_PRIVATE_KEY: "prv_test_e2e",
        WOMPI_INTEGRITY_SECRET: "test_integrity_e2e", WOMPI_EVENTS_SECRET: "test_events_e2e",
        // Invented seller: the legal texts are published only on this server.
        NOVI_LEGAL_NAME: "Vendedora Ficticia", NOVI_LEGAL_NIT: "900123456-8", NOVI_LEGAL_ADDRESS: "Calle Inventada 1 # 2-3", NOVI_LEGAL_CITY: "Bogotá",
        NOVI_LEGAL_IVA: "no", NOVI_LEGAL_EFFECTIVE_DATE: "2027-01-31" },
    },
  ],
});
