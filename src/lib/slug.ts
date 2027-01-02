export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const BLOCKED_SLUGS = [
  "admin",
  "api",
  "_next",
  "favicon.ico",
  "supabase",
  "login",
  "events",
  "auth",
  "_vercel",
  "static",
  "public",
  "assets",
  "organizer",
  "request",
  "start",
  "i",
  "privacidad",
  "condiciones",
  "invitaciones",
  "robots",
  "sitemap",
] as const;

export type BlockedSlug = (typeof BLOCKED_SLUGS)[number];

const BLOCKED_SET = new Set<string>(BLOCKED_SLUGS);

/**
 * Returns true if the slug is in the reserved blocklist.
 * Check is case-insensitive — callers should lower-case first.
 */
export function isBlockedSlug(slug: string): boolean {
  return BLOCKED_SET.has(slug.toLowerCase());
}

/**
 * Validate slug shape: 3–60 chars, ^[a-z0-9]+(?:-[a-z0-9]+)*$
 * Does NOT check uniqueness or blocklist — use isBlockedSlug separately.
 */
export function isValidSlug(slug: string): boolean {
  if (slug.length < 3 || slug.length > 60) return false;
  return SLUG_REGEX.test(slug);
}

export type SlugValidationResult =
  | { valid: true }
  | { valid: false; reason: "BLOCKED_SLUG" | "INVALID_FORMAT" | "INVALID_LENGTH" };

export function validateSlug(slug: string): SlugValidationResult {
  if (isBlockedSlug(slug)) {
    return { valid: false, reason: "BLOCKED_SLUG" };
  }
  if (slug.length < 3 || slug.length > 60) {
    return { valid: false, reason: "INVALID_LENGTH" };
  }
  if (!SLUG_REGEX.test(slug)) {
    return { valid: false, reason: "INVALID_FORMAT" };
  }
  return { valid: true };
}

/**
 * Generate a URL-safe slug from a name.
 * - lowercases, trims, replaces non-alnum with "-", collapses dashes, trims dashes
 * - falls back to "evento" if result is empty
 * - does not enforce length/blocklist/uniqueness — callers handle that
 */
export function generateSlug(input: string): string {
  const slug = input
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");

  return slug || "evento";
}

/**
 * Generate a unique project slug by appending -2, -3, ... when collisions occur.
 * The `existsFn` is an optional short-circuit optimisation (skip DB hit when slug
 * is known to exist). It is NOT authoritative — the DB UNIQUE constraint
 * (`idx_projects_slug_unique`) is the real enforcer.
 */
export async function generateUniqueProjectSlug(
  base: string,
  existsFn?: (slug: string) => Promise<boolean>,
): Promise<string> {
  const slug = generateSlug(base);
  if (!existsFn) return slug;

  let candidate = slug;
  let suffix = 2;
  while (await existsFn(candidate)) {
    candidate = `${slug}-${suffix}`;
    suffix++;
  }
  return candidate;
}

/** Readable suggestion only; the conversion transaction allocates uniqueness. */
export function suggestEventSlug(eventName: string): string {
  let slug = generateSlug(eventName).slice(0, 60).replace(/-+$/, "");
  if (isBlockedSlug(slug) || slug.length < 3) slug = `evento-${slug}`;
  return slug;
}
