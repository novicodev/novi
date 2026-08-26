// Pure core domain types for guest RSVP (MVP Flujo B).
// Framework-agnostic: zero React/Next/@/lib/supabase imports.
// Mirrors the `guests` table (migration 20260825000001) and the
// `get_guest_rsvp` RPC contract (migration 20260825000002).

export const GUEST_STATUSES = ["pending", "confirmed", "declined"] as const;

export type GuestStatus = (typeof GUEST_STATUSES)[number];

/** Optional contact channel — matches the nullable email/phone columns. */
export interface GuestContact {
  email?: string | null;
  phone?: string | null;
}

/** Identity resolved by the anon RPC `get_guest_rsvp(p_token)`. */
export interface GuestIdentity {
  name: string;
  eventId: string;
  eventSlug: string;
}

/** A full row of the `guests` table (as returned by Supabase, snake_case). */
export interface GuestRow {
  id: string;
  event_id: string;
  token: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: GuestStatus;
  created_at: string;
  updated_at: string;
}
