/**
 * Idempotent admin seed (design D4, spec R6).
 *
 * Run with the local stack up: `node scripts/seed-admin.ts` (Node ≥23.6 runs
 * TypeScript natively via type stripping; no tsx/ts-node needed). Uses the
 * service_role key from .env.test.local and the write guard from
 * tests/helpers/test-env.ts — it refuses to touch anything that is not the
 * local novi stack.
 *
 * Idempotency: lookup by email first; a missing user is created with a
 * confirmed email; in EVERY case the user is promoted to
 * app_metadata.role=admin and the password is synced with the test env.
 */

import { createClient } from "@supabase/supabase-js";
import { assertLocalNoviStack, loadTestEnv } from "../tests/helpers/test-env.ts";

export interface SeedAdminCreds {
  email: string;
  password: string;
}

export type SeedAdminAction =
  | {
      kind: "create";
      email: string;
      password: string;
      emailConfirm: true;
    }
  | {
      kind: "update";
      userId?: string;
      password: string;
      appMetadata: { role: "admin" };
    };

/** Pure plan: lookup+upsert semantics without side effects (unit-tested). */
export function planAdminUpsert(
  existing: { id: string } | null,
  creds: SeedAdminCreds,
): SeedAdminAction[] {
  const actions: SeedAdminAction[] = [];
  if (!existing) {
    actions.push({
      kind: "create",
      email: creds.email,
      password: creds.password,
      emailConfirm: true,
    });
  }
  actions.push({
    kind: "update",
    userId: existing?.id,
    password: creds.password,
    appMetadata: { role: "admin" },
  });
  return actions;
}

interface AuthUser {
  id: string;
  email?: string | null;
}

async function findUserByEmail(
  admin: { listUsers: (opts?: { page?: number; perPage?: number }) => Promise<{ data: { users: AuthUser[] } | null; error: Error | null }> },
  email: string,
): Promise<AuthUser | null> {
  const perPage = 200;
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data?.users ?? [];
    const match = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (match) return match;
    if (users.length < perPage) return null;
  }
}

async function main(): Promise<void> {
  const env = loadTestEnv();
  await assertLocalNoviStack(env);

  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const creds = { email: env.TEST_ADMIN_EMAIL, password: env.TEST_ADMIN_PASSWORD };
  const existing = await findUserByEmail(supabase.auth.admin, creds.email);
  const actions = planAdminUpsert(existing, creds);

  let userId = existing?.id;
  for (const action of actions) {
    if (action.kind === "create") {
      const { data, error } = await supabase.auth.admin.createUser({
        email: action.email,
        password: action.password,
        email_confirm: action.emailConfirm,
      });
      if (error || !data.user) {
        throw new Error(`createUser failed: ${error?.message ?? "no user returned"}`);
      }
      userId = data.user.id;
    } else {
      const target = action.userId ?? userId;
      if (!target) throw new Error("update action has no user id");
      const { error } = await supabase.auth.admin.updateUserById(target, {
        password: action.password,
        app_metadata: action.appMetadata,
      });
      if (error) throw new Error(`updateUser failed: ${error.message}`);
    }
  }

  console.log(
    `seed-admin: ${existing ? "promoted existing" : "created"} admin ${creds.email} (id=${userId})`,
  );
}

const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href;

if (isDirectRun) {
  main().catch((err: Error) => {
    console.error(`seed-admin aborted: ${err.message}`);
    process.exit(1);
  });
}
