"use server";

// Admin guest management server actions (Slice D1).
// Novi staff operations run only after the server-side admin gate and use the
// server client. Organizer browser access is deliberately a separate RLS path
// (organizer_accounts), never an internal-admin browser policy.

import { requireAdminGate } from "@/lib/auth/admin-gate";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { parseGuestLines } from "@/lib/guest-rsvp/bulk-parse";
import { generateToken } from "@/lib/guest-rsvp/token";
import { GuestStatusSchema } from "@/lib/guest-rsvp/schemas";
import type { GuestRow } from "@/lib/guest-rsvp/types";
import { countGuestStatuses, type GuestCounts } from "@/lib/validation/guests";
import type { ActionResult } from "./events";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";

async function resolveEventPublicSlug(
  supabase: ReturnType<typeof createServiceRoleClient>,
  eventId: string,
) {
  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("slug, project_id")
    .eq("id", eventId)
    .maybeSingle();
  if (eventError || !event) return { event: null, error: eventError };

  if (!event.project_id) {
    return { event: { ...event, publicSlug: resolvePublicInvitationSlug(event.slug) }, error: null };
  }

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("slug")
    .eq("id", event.project_id)
    .maybeSingle();
  if (projectError) return { event: null, error: projectError };
  const publicSlug = resolvePublicInvitationSlug(event.slug, project?.slug);
  const permission = await supabase.rpc("private_guest_management_allowed", { p_slug: publicSlug });
  if (permission.error || permission.data !== true) return { event: null,
    error: permission.error ?? { message: "RSVP Novi y gestión de invitados no habilitados" } };
  return {
    event: { ...event, publicSlug },
    error: null,
  };
}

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
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code, errors: [] };

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR", errors: [] };
  }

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
  const resolved = await resolveEventPublicSlug(supabase, eventId);
  if (resolved.error) return { success: false, error: resolved.error.message, code: "DB_ERROR", errors };
  if (!resolved.event) return { success: false, error: "Evento no encontrado", code: "NOT_FOUND", errors };

  const rows = items.map((item) => ({
    slug: resolved.event.publicSlug,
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
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const resolved = await resolveEventPublicSlug(supabase, eventId);
  if (resolved.error) return { success: false, error: resolved.error.message, code: "DB_ERROR" };
  if (!resolved.event) return { success: false, error: "Evento no encontrado", code: "NOT_FOUND" };

  const { data: guests, error } = await supabase
    .from("guests")
    .select("id, slug, token, name, email, phone, cupos, treatment, status, created_at, updated_at")
    .eq("slug", resolved.event.publicSlug)
    .order("created_at", { ascending: true });

  if (error) return { success: false, error: error.message, code: "DB_ERROR" };

  const rows = (guests ?? []) as GuestRow[];
  return {
    success: true,
    data: { guests: rows, counts: countGuestStatuses(rows), slug: resolved.event.publicSlug },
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
  const gate = await requireAdminGate();
  if (!gate.authorized) return { success: false, error: gate.error, code: gate.code };

  const parsed = GuestStatusSchema.safeParse(status);
  if (!parsed.success) {
    return { success: false, error: "Estado inválido", code: "VALIDATION_ERROR" };
  }

  let supabase;
  try {
    supabase = createServiceRoleClient();
  } catch {
    return { success: false, error: "Configuration error", code: "CONFIGURATION_ERROR" };
  }

  const lookup = await supabase.from("guests").select("id,slug").eq("id", guestId).maybeSingle();
  if (lookup.error) return { success: false, error: lookup.error.message, code: "DB_ERROR" };
  if (!lookup.data) return { success: false, error: "Invitado no encontrado", code: "NOT_FOUND" };
  const permission = await supabase.rpc("private_guest_management_allowed", { p_slug: lookup.data.slug });
  if (permission.error || permission.data !== true) return { success: false, error: "Confirma permisos y pago antes de gestionar invitados", code: "FORBIDDEN" };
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
