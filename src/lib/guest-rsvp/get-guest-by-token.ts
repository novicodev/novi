// Server-side identity resolution for `?invitacion=<token>` (MVP Flujo B).
// The SupabaseClient is INJECTED (design D3): the same read-only anon RPC
// `get_guest_rsvp(p_token)` is invoked by novi's browser client or by the
// external Astro app's own client. Zero React/Next/@/lib/supabase imports.
// Any non-identity outcome (unknown token, unpublished event, RPC error)
// resolves to null → the caller degrades to the token-less render.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { GuestIdentity } from "./types";

/** Row shape returned by the `get_guest_rsvp` RPC (snake_case). */
interface GuestRsvpRow {
  guest_name: string;
  event_id: string;
  event_slug: string;
}

export async function getGuestByToken(
  client: SupabaseClient,
  token: string
): Promise<GuestIdentity | null> {
  const { data, error } = await client.rpc("get_guest_rsvp", { p_token: token });
  if (error || !data || data.length === 0) {
    return null;
  }
  const row = data[0] as GuestRsvpRow;
  return { name: row.guest_name, eventId: row.event_id, eventSlug: row.event_slug };
}
