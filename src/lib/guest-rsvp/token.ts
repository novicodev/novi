// Url-safe guest invitation tokens (MVP Flujo B).
// Framework-agnostic: zero imports — uses the Web Crypto API global
// (`crypto.getRandomValues`, available in Node 18+, browsers and edge
// runtimes), so this module is reusable by the external Astro app.
// Bounds mirror the `guests` table CHECK: `^[A-Za-z0-9_-]{24,64}$`
// (migration 20260825000001).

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

export type TokenValidationResult =
  | { valid: true }
  | { valid: false; reason: "INVALID_LENGTH" | "INVALID_FORMAT" };

/** Length/charset validation with a reason, mirroring `validateSlug`. */
export function validateToken(value: unknown): TokenValidationResult {
  if (typeof value !== "string") {
    return { valid: false, reason: "INVALID_FORMAT" };
  }
  if (value.length < TOKEN_MIN_LENGTH || value.length > TOKEN_MAX_LENGTH) {
    return { valid: false, reason: "INVALID_LENGTH" };
  }
  if (!TOKEN_REGEX.test(value)) {
    return { valid: false, reason: "INVALID_FORMAT" };
  }
  return { valid: true };
}
