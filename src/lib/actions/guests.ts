"use server";

// Admin guest management server actions (Slice D1).
// All writes go through the authenticated admin client (events.ts
// getAuthorizedClient pattern + guests RLS admin policy) — never the anon RPC.
// Input validation reuses the pure core (parseGuestLines / schemas).

import { getAuthorizedClient } from "@/lib/auth/authorization";
import { parseGuestLines } from "@/lib/guest-rsvp/bulk-parse";
import { generateToken } from "@/lib/guest-rsvp/token";
import { GuestStatusSchema } from "@/lib/guest-rsvp/schemas";
import type { GuestRow } from "@/lib/guest-rsvp/types";
import { countGuestStatuses, type GuestCounts } from "@/lib/validation/guests";
import type { ActionResult } from "./events";

export interface GuestParseErrorRow {
  /** 1-based line number in the mint textarea. */
  line: number;
  message: string;
}

export type CreateGuestsResult =
  | { success: true; data: { created: number; errors: GuestParseErrorRow[] } }
  | { success: false; error: string; code?: string; errors: GuestParseErrorRow[] };

export interface GuestListData {
  guests: GuestRow[];
  counts: GuestCounts;
  /** Event slug — needed by the RSC to build per-guest RSVP links. */
  slug: string;
}

/**
 * Bulk-mint guests from the admin textarea. The event's slug is resolved
 * FIRST and becomes each guest's `slug` (the invitation-page context — the
 * guests table has no events FK, migration 20260825000003). Valid lines are
 * inserted with a fresh url-safe token and status 'pending'; invalid lines
 * are reported per-row without aborting the batch (spec "Bulk parse
 * per-line errors"). On a DB failure the parsed per-line errors are still
 * returned in the failure payload so the user keeps the parse diagnostics.
 */
export async function createGuests(
  eventId: string,
  rawLines: string
): Promise<CreateGuestsResult> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED", errors: [] };

  if (typeof rawLines !== "string") {
    return { success: false, error: "Texto inválido", code: "VALIDATION_ERROR", errors: [] };
  }

  const { items, errors } = parseGuestLines(rawLines);
  if (items.length === 0) {
    return { success: false, error: "Ninguna línea válida", code: "VALIDATION_ERROR", errors };
  }

  // Resolve the event's slug first: it is the guests' context key. An event
  // that cannot be resolved (missing, or unreachable for this admin) yields
  // NOT_FOUND — this replaces the pre-slug FK-violation mapping.
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("slug")
    .eq("id", eventId)
    .maybeSingle();

  if (eventError) return { success: false, error: eventError.message, code: "DB_ERROR", errors };
  if (!event) return { success: false, error: "Evento no encontrado", code: "NOT_FOUND", errors };

  const rows = items.map((item) => ({
    slug: event.slug,
    token: generateToken(),
    name: item.name,
    email: item.email ?? null,
    phone: item.phone ?? null,
    cupos: item.cupos,
    treatment: item.treatment ?? null,
    status: "pending" as const,
  }));

  const { error } = await supabase.from("guests").insert(rows);

  if (error) {
    return { success: false, error: error.message, code: "DB_ERROR", errors };
  }

  return { success: true, data: { created: rows.length, errors } };
}

/**
 * List guests of an event with per-status counts and the event slug.
 * Guests are read by `slug = event.slug` (no event FK). The RSC computes
 * each guest's personalized link server-side with
 * buildRsvpLink(resolveSiteUrl(), slug, token).
 */
export async function listGuests(eventId: string): Promise<ActionResult<GuestListData>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("slug")
    .eq("id", eventId)
    .maybeSingle();

  if (eventError) return { success: false, error: eventError.message, code: "DB_ERROR" };
  if (!event) return { success: false, error: "Evento no encontrado", code: "NOT_FOUND" };

  const { data: guests, error } = await supabase
    .from("guests")
    .select("id, slug, token, name, email, phone, cupos, treatment, status, created_at, updated_at")
    .eq("slug", event.slug)
    .order("created_at", { ascending: true });

  if (error) return { success: false, error: error.message, code: "DB_ERROR" };

  const rows = (guests ?? []) as GuestRow[];
  return {
    success: true,
    data: { guests: rows, counts: countGuestStatuses(rows), slug: event.slug },
  };
}

/**
 * Manually toggle a guest's RSVP status (pending|confirmed|declined).
 * Validated with the core GuestStatusSchema; writes via the admin policy.
 */
export async function updateGuestStatus(
  guestId: string,
  status: unknown
): Promise<ActionResult<null>> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return { success: false, error: "Authentication required", code: "UNAUTHORIZED" };

  const parsed = GuestStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { success: false, error: "Estado inválido", code: "VALIDATION_ERROR" };
  }

  const { data, error } = await supabase
    .from("guests")
    .update({ status: parsed.data })
    .eq("id", guestId)
    .select("id")
    .maybeSingle();

  if (error) return { success: false, error: error.message, code: "DB_ERROR" };
  if (!data) return { success: false, error: "Invitado no encontrado", code: "NOT_FOUND" };

  return { success: true, data: null };
}