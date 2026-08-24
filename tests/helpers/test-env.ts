import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Test environment loader + project-identity write guard.
 *
 * Contract (design D2/D3, spec R1): tests load ONLY `.env.test.local`, which
 * must point at the local Supabase CLI stack. `.env.local` holds HOSTED
 * production credentials and is never read by this helper. Before any write
 * the guard verifies (1) the URL is a loopback address AND (2) the stack
 * answers with novi-only markers (`service_requests` table +
 * `invitation-assets` bucket). Any failure aborts via GuardError.
 */

export const TEST_ENV_FILE = ".env.test.local";

export interface TestEnv {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  TEST_ADMIN_EMAIL: string;
  TEST_ADMIN_PASSWORD: string;
  BASE_URL: string;
}

const REQUIRED_KEYS: Array<keyof TestEnv> = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TEST_ADMIN_EMAIL",
  "TEST_ADMIN_PASSWORD",
  "BASE_URL",
];

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export class GuardError extends Error {
  constructor(
    /** Which check aborted: local-host | service_requests | invitation-assets | missing-file | incomplete-env */
    public readonly check: string,
    message: string,
  ) {
    super(message);
    this.name = "GuardError";
  }
}

/** Pure KEY=VALUE parser: skips comments/blank lines, trims quotes/space. */
export function parseEnvFile(contents: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

/** Loopback host check — hosted URLs abort before any request is sent. */
export function isLocalSupabaseUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
    return LOCAL_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

type ReadFileLike = (path: string) => string;

function defaultRootDir(): string {
  // tests/helpers/ → repo root
  return join(dirname(fileURLToPath(import.meta.url)), "..", "..");
}

/**
 * Loads the test env from `<rootDir>/.env.test.local`. Never touches
 * `.env.local`. Throws GuardError(check="missing-file"|"incomplete-env").
 */
export function loadTestEnv(
  options: { rootDir?: string; readFile?: ReadFileLike } = {},
): TestEnv {
  const rootDir = options.rootDir ?? defaultRootDir();
  const readFile =
    options.readFile ?? ((path: string) => readFileSync(path, "utf8"));
  const path = join(rootDir, TEST_ENV_FILE);
  let parsed: Record<string, string>;
  try {
    parsed = parseEnvFile(readFile(path));
  } catch {
    throw new GuardError(
      "missing-file",
      `${TEST_ENV_FILE} not found at ${path}. Create it from ${TEST_ENV_FILE}.example ` +
        `(fill keys with \`supabase status\`). Tests never read .env.local.`,
    );
  }
  const missing = REQUIRED_KEYS.filter((k) => !parsed[k]);
  if (missing.length > 0) {
    throw new GuardError(
      "incomplete-env",
      `${TEST_ENV_FILE} is missing required variables: ${missing.join(", ")}.`,
    );
  }
  const env = {} as TestEnv;
  for (const key of REQUIRED_KEYS) {
    env[key] = parsed[key];
  }
  return env;
}

type FetchLike = typeof fetch;

interface GuardDeps {
  fetch?: FetchLike;
}

async function probeOk(url: string, serviceKey: string, fetchFn: FetchLike) {
  try {
    const res = await fetchFn(url, {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Write guard (R1): host must be loopback AND the stack must answer with the
 * novi identity markers. Aborts with GuardError citing the failed check.
 */
export async function assertLocalNoviStack(
  env: Pick<TestEnv, "SUPABASE_URL" | "SUPABASE_SERVICE_ROLE_KEY">,
  deps: GuardDeps = {},
): Promise<void> {
  if (!isLocalSupabaseUrl(env.SUPABASE_URL)) {
    throw new GuardError(
      "local-host",
      `Refusing to run: SUPABASE_URL "${env.SUPABASE_URL}" is not a loopback address ` +
        `(127.0.0.1 | localhost | ::1). It may point at a HOSTED project (.env.local keys).`,
    );
  }
  const fetchFn = deps.fetch ?? globalThis.fetch;
  const headersHint =
    "Is this really the novi local stack? Check `supabase status` and .env.test.local.";
  const restOk = await probeOk(
    `${env.SUPABASE_URL}/rest/v1/service_requests?select=id&limit=1`,
    env.SUPABASE_SERVICE_ROLE_KEY,
    fetchFn,
  );
  if (!restOk) {
    throw new GuardError(
      "service_requests",
      `Identity check failed: no readable service_requests table at ${env.SUPABASE_URL} — ` +
        `this looks like a foreign project on localhost. Writes aborted. ${headersHint}`,
    );
  }
  let hasBucket = false;
  try {
    const res = await fetchFn(`${env.SUPABASE_URL}/storage/v1/bucket`, {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    });
    const buckets = (await res.json()) as Array<{ id?: string; name?: string }>;
    hasBucket =
      res.ok &&
      Array.isArray(buckets) &&
      buckets.some((b) => b.id === "invitation-assets" || b.name === "invitation-assets");
  } catch {
    hasBucket = false;
  }
  if (!hasBucket) {
    throw new GuardError(
      "invitation-assets",
      `Identity check failed: no invitation-assets storage bucket at ${env.SUPABASE_URL} — ` +
        `this looks like a foreign project on localhost. Writes aborted. ${headersHint}`,
    );
  }
}
