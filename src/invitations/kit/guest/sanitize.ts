/**
 * Sanitize guest name from query param.
 * Trims, slices to 80 chars, returns null if empty.
 * Pure — no DOM, testable.
 */
export function sanitizeGuest(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const sliced = trimmed.slice(0, 80);
  return sliced || null;
}

/**
 * Resolve the guest name to display: the server-injected identity
 * (`?invitacion=` carve-out) wins; the reactive `?guest=` query value is the
 * fallback. Both go through sanitizeGuest (trim + 80ch + null), so a
 * whitespace-only identity degrades to the query source — never an empty
 * greeting. Pure — no DOM, testable.
 */
export function resolveGuestDisplay(
  identityName: string | null | undefined,
  queryGuest: string | null | undefined
): string | null {
  return sanitizeGuest(identityName) ?? sanitizeGuest(queryGuest);
}
