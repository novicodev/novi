import { readFileSync } from "node:fs";
import { join } from "node:path";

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
  // App-facing names: the webServer injects these at process level so
  // `next build`/`next start` bake the LOCAL stack — never .env.local's
  // hosted values (review C1).
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: string;
  SUPABASE_SECRET_KEY: string;
  SERVICE_REQUEST_HMAC_SECRET: string;
  NEXT_PUBLIC_WHATSAPP_NUMBER?: string;
}

const REQUIRED_KEYS: Array<keyof TestEnv> = [
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TEST_ADMIN_EMAIL",
  "TEST_ADMIN_PASSWORD",
  "BASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "SERVICE_REQUEST_HMAC_SECRET",
];

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export class GuardError extends Error {
  /** Which check aborted: local-host | service_requests | invitation-assets | missing-file | incomplete-env */
  readonly check: string;

  constructor(check: string, message: string) {
    super(message);
    this.name = "GuardError";
    this.check = check;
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
  // Both runners (playwright.config, tests/integration/vitest.config,
  // `pnpm seed:admin`) execute from the repo root. NOTE: import.meta.url is
  // NOT usable here — Playwright loads this file through its CJS config
  // transpile, where import.meta is a syntax error.
  return process.cwd();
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
  if (parsed.NEXT_PUBLIC_WHATSAPP_NUMBER !== undefined) env.NEXT_PUBLIC_WHATSAPP_NUMBER = parsed.NEXT_PUBLIC_WHATSAPP_NUMBER;
  return env;
}

type FetchLike = typeof fetch;

interface GuardDeps {
  fetch?: FetchLike;
}

/** Outcome of the service_requests identity probe. */
type ProbeResult = "ok" | "missing" | "transport";

async function probeServiceRequestsMarker(
  url: string,
  serviceKey: string,
  fetchFn: FetchLike,
): Promise<ProbeResult> {
  try {
    const res = await fetchFn(url, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    });
    if (res.ok) return "ok";
    if (res.status === 403) {
      const body = (await res.json().catch(() => null)) as { code?: string } | null;
      // Fresh local stacks (current Supabase CLI) no longer auto-grant table
      // privileges to service_role: the real novi stack answers 403/42501
      // ("permission denied") while a FOREIGN stack answers 404/PGRST205
      // ("could not find the table"). Permission-denied proves the novi table
      // exists — identity confirmed (live-probed both ways).
      return body?.code === "42501" ? "ok" : "missing";
    }
    return "missing";
  } catch {
    // Fetch threw (ECONNREFUSED, DNS, etc.) — the stack is down, not foreign.
    return "transport";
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
  const probe = await probeServiceRequestsMarker(
    `${env.SUPABASE_URL}/rest/v1/service_requests?select=id&limit=1`,
    env.SUPABASE_SERVICE_ROLE_KEY,
    fetchFn,
  );
  if (probe === "transport") {
    throw new GuardError(
      "connection",
      `Could not reach the local Supabase stack at ${env.SUPABASE_URL} (connection/transport error) — ` +
        `is \`supabase start\` running on the 553xx ports? Writes aborted.`,
    );
  }
  if (probe === "missing") {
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
