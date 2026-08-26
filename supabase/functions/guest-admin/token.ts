// Url-safe guest invitation tokens for the `guest-admin` Edge Function.
// SELF-CONTAINED copy of src/lib/guest-rsvp/token.ts using the GLOBAL `crypto`
// (available in Deno and Node 19+/vitest) — Deno-free so it unit-tests with
// vitest. Bounds mirror the `guests` table CHECK: `^[A-Za-z0-9_-]{24,64}$`.

export const TOKEN_LENGTH = 24;
export const TOKEN_MIN_LENGTH = 24;
export const TOKEN_MAX_LENGTH = 64;

const TOKEN_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

// Same bound as the DB CHECK. Length is folded into the quantifier.
export const TOKEN_REGEX = /^[A-Za-z0-9_-]{24,64}$/;

/** Generates a 24-char url-safe token (~144 bits of entropy). */
export function generateToken(): string {
  const bytes = new Uint8Array(TOKEN_LENGTH);
  crypto.getRandomValues(bytes);
  let token = "";
  // 256 % 64 === 0, so `byte % 64` is unbiased (uniform over the alphabet).
  for (const byte of bytes) {
    token += TOKEN_ALPHABET[byte % TOKEN_ALPHABET.length];
  }
  return token;
}

/** Shape check matching the DB CHECK exactly; type guard for unknown input. */
export function isTokenShape(value: unknown): value is string {
  return typeof value === "string" && TOKEN_REGEX.test(value);
}