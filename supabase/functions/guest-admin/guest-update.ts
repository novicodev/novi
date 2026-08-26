// Pure request validator for the `update_guest` action of the `guest-admin`
// Edge Function (external Astro organizer API). SELF-CONTAINED — Deno-free
// (no Deno globals, no zod) so it can be unit tested with vitest and imported
// by the Deno entry without app imports.
//
// Builds the SQL patch for editing an existing guest's name / cupos /
// treatment:
//   - id: required non-empty string (validated here; the caller keeps using
//     the raw value for the `.eq("id", id)` filter)
//   - name: optional, trimmed, 1..120 chars
//   - cupos: optional integer 1..999
//   - treatment: optional `null` or one of `a|d|fam|grupo`
// Unknown body fields are ignored. An empty patch ("nothing to update") is a
// BAD_REQUEST. The error strings are API contract — do not change them.

export interface GuestUpdateFailure {
  ok: false;
  error: string;
  code: "BAD_REQUEST";
}

export interface GuestUpdateSuccess {
  ok: true;
  patch: Record<string, unknown>;
}

export type GuestUpdateResult = GuestUpdateSuccess | GuestUpdateFailure;

const NAME_MAX = 120;
const CUPOS_MIN = 1;
const CUPOS_MAX = 999;

// Salutation keys (migration 20260825000006) — column CHECK enforces the same.
const TREATMENTS = ["a", "d", "fam", "grupo"] as const;

function isTreatment(value: unknown): boolean {
  return typeof value === "string" && (TREATMENTS as readonly string[]).includes(value);
}

export function buildGuestUpdatePatch(input: unknown): GuestUpdateResult {
  const body = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;

  const id = body.id;
  if (typeof id !== "string" || !id.trim()) {
    return { ok: false, error: "Missing or invalid id", code: "BAD_REQUEST" };
  }

  const patch: Record<string, unknown> = {};
  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > NAME_MAX) {
      return { ok: false, error: "Invalid name (1-120 chars)", code: "BAD_REQUEST" };
    }
    patch.name = name;
  }
  if (body.cupos !== undefined) {
    const cupos = body.cupos;
    if (
      typeof cupos !== "number" ||
      !Number.isInteger(cupos) ||
      cupos < CUPOS_MIN ||
      cupos > CUPOS_MAX
    ) {
      return { ok: false, error: "Invalid cupos (1-999)", code: "BAD_REQUEST" };
    }
    patch.cupos = cupos;
  }
  if (body.treatment !== undefined) {
    const treatment = body.treatment;
    if (treatment !== null && !isTreatment(treatment)) {
      return {
        ok: false,
        error: "Invalid treatment (a|d|fam|grupo or null)",
        code: "BAD_REQUEST",
      };
    }
    patch.treatment = treatment;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "Nothing to update", code: "BAD_REQUEST" };
  }

  return { ok: true, patch };
}
