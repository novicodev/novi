// Pure core domain types for guest RSVP (MVP Flujo B).
// Framework-agnostic: zero React/Next/@/lib/supabase imports.
// Mirrors the `guests` table (migrations 20260825000001 + 20260825000003)
// and the `get_guest_rsvp` RPC contract (migration 20260825000004).
//
// Guests are keyed by SLUG (the invitation-page context), NOT by an events FK:
// novi writes `event.slug`, an external Astro app mints its own slug without
// creating a novi event. The RPC returns the guest's own slug so the caller
// decides publication (novi's /[slug] page gates status='published' itself).

export const GUEST_STATUSES = ["pending", "confirmed", "declined"] as const;

export type GuestStatus = (typeof GUEST_STATUSES)[number];

/**
 * Per-guest treatment (gender salutation) for the external Astro invitation:
 * `a` (Querida) · `d` (Querido) · `fam` (Querida familia) · `grupo` (Queridos).
 * NULL = the frontend infers (name starting FLIA/FAMILIA → familia; else
 * feminine). Column CHECK: `treatment in ('a','d','fam','grupo')` (nullable).
 */
export const GUEST_TREATMENTS = ["a", "d", "fam", "grupo"] as const;

export type GuestTreatment = (typeof GUEST_TREATMENTS)[number];

/** Optional contact channel — matches the nullable email/phone columns. */
export interface GuestContact {
  email?: string | null;
  phone?: string | null;
}

/** Identity resolved by the anon RPC `get_guest_rsvp(p_token)`. */
export interface GuestIdentity {
  name: string;
  /** The invitation-page context the guest belongs to (page slug binding). */
  slug: string;
  /** Salutation key `a|d|fam|grupo`, or null when unset (frontend infers). */
  treatment: string | null;
}

/** A full row of the `guests` table (as returned by Supabase, snake_case). */
export interface GuestRow {
  id: string;
  slug: string;
  token: string;
  name: string;
  email: string | null;
  phone: string | null;
  /** Seats reserved for this guest (migration 20260825000005), 1..999. */
  cupos: number;
  /** Salutation key `a|d|fam|grupo`, or null when unset (migration 20260825000006). */
  treatment: string | null;
  status: GuestStatus;
  created_at: string;
  updated_at: string;
}
