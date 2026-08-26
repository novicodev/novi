// Server-side identity resolution for `?invitacion=<token>` (MVP Flujo B).
// The SupabaseClient is INJECTED (design D3): the same read-only anon RPC
// `get_guest_rsvp(p_token)` is invoked by novi's browser client or by the
// external Astro app's own client. Zero React/Next/@/lib/supabase imports.
//
// Failure discrimination: a genuine RPC failure (Postgrest error or thrown
// rejection) is reported as `rpc_error` and is NEVER conflated with "guest
// not found". `not_found` covers only: malformed token (short-circuited
// before the RPC, mirroring the RPC's own cheap guard) and a well-formed
// token with no matching row (unknown token / unpublished event). The caller
// (e.g. the `/[slug]` RSC) degrades to the token-less render on `not_found`
// and decides how to surface `rpc_error`.

import type { SupabaseClient } from "@supabase/supabase-js";
import { isTokenShape } from "./token";
import type { GuestIdentity } from "./types";

/** Row shape returned by the `get_guest_rsvp` RPC (snake_case). */
interface GuestRsvpRow {
  guest_name: string;
  event_id: string;
  event_slug: string;
}

export type GetGuestByTokenResult =
  | { ok: true; data: GuestIdentity }
  | { ok: false; reason: "not_found" | "rpc_error" };

export async function getGuestByToken(
  client: SupabaseClient,
  token: string
): Promise<GetGuestByTokenResult> {
  if (!isTokenShape(token)) {
    return { ok: false, reason: "not_found" };
  }
  try {
    const { data, error } = await client.rpc("get_guest_rsvp", { p_token: token });
    if (error) {
      return { ok: false, reason: "rpc_error" };
    }
    if (!data || data.length === 0) {
      return { ok: false, reason: "not_found" };
    }
    const row = data[0] as GuestRsvpRow;
    return {
      ok: true,
      data: { name: row.guest_name, eventId: row.event_id, eventSlug: row.event_slug },
    };
  } catch {
    return { ok: false, reason: "rpc_error" };
  }
}