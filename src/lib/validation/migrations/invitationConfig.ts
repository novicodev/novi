import { CURRENT_CONFIG_VERSION } from "../invitation";

/**
 * Forward-only migration chain for blob-embedded `config_version`.
 *
 * Keyed by TARGET version: `MIGRATIONS[v]` upgrades a blob from `v - 1` to
 * `v`. The chain is deliberately data here and "current" lives in the schema
 * module (`CURRENT_CONFIG_VERSION`), so the chain-completeness test
 * (`max(MIGRATIONS keys) === CURRENT_CONFIG_VERSION`) fails loudly whenever a
 * schema version bump lands without its migration step.
 *
 * Rules for adding a version N:
 * 1. Bump `CURRENT_CONFIG_VERSION` to N in `lib/validation/invitation.ts`.
 * 2. Add `MIGRATIONS[N]` here as a PURE `(config) => config` step.
 * 3. Never edit or remove older steps — the chain is forward-only.
 */
export const MIGRATIONS: Record<
  number,
  (config: Record<string, unknown>) => Record<string, unknown>
> = {
  // v0 → v1: blobs persisted before versioning existed simply gain the marker.
  // (Schema evolution is additive — `.default(1)` on the root schema does the
  // heavy lifting; this step stamps existing blobs so stored drafts self-
  // upgrade on their next editor save.)
  1: (config) => ({ ...config, config_version: 1 }),
};

export interface MigrateResult {
  config: unknown;
  migrated: boolean;
}

function isPlainBlob(blob: unknown): blob is Record<string, unknown> {
  return typeof blob === "object" && blob !== null && !Array.isArray(blob);
}

/**
 * Pure, TOTAL, forward-only config migrator — never throws.
 *
 * - v0 (version absent or not a positive integer) → apply the chain forward.
 * - v === CURRENT_CONFIG_VERSION → pass-through, `{ migrated: false }`.
 * - v > CURRENT_CONFIG_VERSION → pass-through, `{ migrated: false }` (a blob
 *   from the future is never touched; the boundary's Zod schema decides what
 *   it means — permissive at render paths, strict at the editor save).
 * - Anything that is not a plain object passes through untouched.
 *
 * Wired at exactly the 3 DB read boundaries: the edit loader
 * (`edit/page.tsx`), `publishEvent`, and the public `[{slug}]` read.
 */
export function migrateConfig(blob: unknown): MigrateResult {
  if (!isPlainBlob(blob)) {
    return { config: blob, migrated: false };
  }

  const raw = blob.config_version;
  const version =
    typeof raw === "number" && Number.isInteger(raw) && raw >= 1 ? raw : 0;

  // Current or future: pass-through, boundary Zod decides.
  if (version >= CURRENT_CONFIG_VERSION) {
    return { config: blob, migrated: false };
  }

  // Older than current: apply the forward chain step by step.
  let config: Record<string, unknown> = { ...blob };
  for (let v = version + 1; v <= CURRENT_CONFIG_VERSION; v++) {
    const step = MIGRATIONS[v];
    if (!step) {
      // Missing step — never throw; leave the blob for boundary Zod to judge.
      return { config: blob, migrated: false };
    }
    config = step(config);
  }

  return { config, migrated: true };
}
