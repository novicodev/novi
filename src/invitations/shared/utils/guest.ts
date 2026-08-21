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
