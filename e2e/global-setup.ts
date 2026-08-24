import { assertLocalNoviStack, loadTestEnv } from "../tests/helpers/test-env";

/**
 * Runs once per Playwright session BEFORE any test or webServer start
 * (design D2): refuses to run unless .env.test.local points at the LOCAL
 * novi stack. Async entry point because the config file itself must stay a
 * plain object under Playwright's CJS transpile.
 */
export default async function globalSetup(): Promise<void> {
  const env = loadTestEnv();
  await assertLocalNoviStack(env);
}
