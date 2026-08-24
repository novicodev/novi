import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { loadTestEnv, type TestEnv } from "../helpers/test-env";

/**
 * Shared clients for the integration suites. Roles exercised (R3 matrix):
 * - anon: no session — RLS row-level policies apply.
 * - admin: TEST_ADMIN_EMAIL from the seed, app_metadata.role=admin.
 * - plain: authenticated user WITHOUT the admin role (created idempotently
 *   via the service-role client, unique email per run).
 * - service: bypasses RLS — used to seed fixtures and read ground truth.
 */
let env: TestEnv | null = null;
export function testEnv(): TestEnv {
  env ??= loadTestEnv();
  return env;
}

function clientFor(url: string, key: string): SupabaseClient {
  return createClient(url, key, { auth: { persistSession: false } });
}

export function anonClient(): SupabaseClient {
  const e = testEnv();
  return clientFor(e.SUPABASE_URL, e.SUPABASE_ANON_KEY);
}

export function serviceClient(): SupabaseClient {
  const e = testEnv();
  return clientFor(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);
}

let adminPromise: Promise<SupabaseClient> | null = null;
export function adminClient(): Promise<SupabaseClient> {
  adminPromise ??= (async () => {
    const e = testEnv();
    const client = clientFor(e.SUPABASE_URL, e.SUPABASE_ANON_KEY);
    const { error } = await client.auth.signInWithPassword({
      email: e.TEST_ADMIN_EMAIL,
      password: e.TEST_ADMIN_PASSWORD,
    });
    if (error) throw new Error(`admin sign-in failed: ${error.message}`);
    return client;
  })();
  return adminPromise;
}

let plainPromise: Promise<SupabaseClient> | null = null;
export function plainUserClient(): Promise<SupabaseClient> {
  plainPromise ??= (async () => {
    const e = testEnv();
    const email = `plain-${Date.now().toString(36)}@novi.test`;
    const password = "plain-user-password";
    const { error: createError } = await serviceClient().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createError) throw new Error(`plain user creation failed: ${createError.message}`);
    const client = clientFor(e.SUPABASE_URL, e.SUPABASE_ANON_KEY);
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`plain user sign-in failed: ${error.message}`);
    return client;
  })();
  return plainPromise;
}

/** Ground-truth read via the service client (bypasses RLS). */
export async function eventRow(
  id: string,
): Promise<{ status: string; draft_config: unknown; published_config: unknown } | null> {
  const { data } = await serviceClient()
    .from("events")
    .select("status, draft_config, published_config")
    .eq("id", id)
    .maybeSingle();
  return (data as { status: string; draft_config: unknown; published_config: unknown } | null) ?? null;
}

/** Unique fixture event id (uuid) for a run. */
export function randomUuid(): string {
  return crypto.randomUUID();
}

/** Run-unique tag so fixture slugs never collide across suite re-runs (D9). */
export function runTag(): string {
  return Date.now().toString(36);
}

/** A slug unique to this run — re-running the suite never hits UNIQUE. */
export function uniqueSlug(base: string): string {
  return `${base}-${runTag()}`;
}