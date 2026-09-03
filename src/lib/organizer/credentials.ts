/**
 * Organizer-facing usernames are slugs. Supabase Auth requires an email or
 * phone identifier, so both the Novi server and browser portal derive this
 * internal email consistently. It is never shown to customers.
 */
export const ORGANIZER_EMAIL_DOMAIN = "accounts.novi.invalid";

export function organizerEmail(slug: string): string {
  return `organizer+${slug}@${ORGANIZER_EMAIL_DOMAIN}`;
}
