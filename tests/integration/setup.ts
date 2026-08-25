import { assertLocalNoviStack, loadTestEnv } from "../helpers/test-env";

/**
 * Runs before every integration suite (vitest setupFiles): loads the LOCAL
 * test env and aborts the whole run with an actionable message if the stack
 * is not the local novi project (design D2/D5). Never reads .env.local.
 */
const env = loadTestEnv();
await assertLocalNoviStack(env);