export const TOKEN_LENGTH = 24;
export const TOKEN_MIN_LENGTH = 24;
export const TOKEN_MAX_LENGTH = 64;

export const TOKEN_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

// Same bound as the DB CHECK. Length is folded into the quantifier.
export const TOKEN_REGEX = /^[A-Za-z0-9_-]{24,64}$/;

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
