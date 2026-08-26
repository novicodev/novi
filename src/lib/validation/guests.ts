// Admin guest validation + pure helpers (Slice D1).
// Re-exports the core Zod schemas (single source: src/lib/guest-rsvp/schemas)
// and adds admin-surface helpers that stay framework-agnostic.

import { GuestInputSchema, GuestStatusSchema } from "@/lib/guest-rsvp/schemas";
import type { GuestRow } from "@/lib/guest-rsvp/types";

export { GuestInputSchema, GuestStatusSchema };
export type { GuestInput, GuestStatusValue } from "@/lib/guest-rsvp/schemas";

/** Per-status counts for the admin guest list (design 5c: counts refresh). */
export interface GuestCounts {
  pending: number;
  confirmed: number;
  declined: number;
  total: number;
}

export function countGuestStatuses(
  rows: Pick<GuestRow, "status">[]
): GuestCounts {
  const counts: GuestCounts = { pending: 0, confirmed: 0, declined: 0, total: rows.length };
  for (const row of rows) {
    counts[row.status] += 1;
  }
  return counts;
}

/**
 * Site URL for personalized RSVP links. Canonical env var is
 * NEXT_PUBLIC_SITE_URL (.env.example — currently documented but not yet
 * consumed anywhere else); falls back to localhost:3000 for local dev.
 * Read at call time so tests can override it.
 *
 * A scheme-less value (e.g. `invita.example.com`) is scheme-defaulted to
 * `https://` so buildRsvpLink's `new URL()` never throws on the guests page.
 */
export function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return "http://localhost:3000";
  return configured.includes("://") ? configured : `https://${configured}`;
}