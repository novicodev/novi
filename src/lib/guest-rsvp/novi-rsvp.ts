import type { SupabaseClient } from "@supabase/supabase-js";
import { isTokenShape } from "./token-validation";
import type { GuestStatus } from "./types";

export type NoviRsvpState = { name: string; treatment: string | null; cupos: number; status: GuestStatus };

export async function getNoviRsvpState(client: SupabaseClient, token: string, slug: string): Promise<NoviRsvpState | null> {
  if (!isTokenShape(token) || !slug) return null;
  const { data, error } = await client.rpc("get_guest_rsvp_state", { p_token: token, p_slug: slug });
  if (error || !data?.[0]) return null;
  const row = data[0] as { guest_name: string; treatment: string | null; cupos: number; status: GuestStatus };
  return { name: row.guest_name, treatment: row.treatment, cupos: row.cupos, status: row.status };
}

export async function submitNoviRsvp(client: SupabaseClient, token: string, slug: string, status: "confirmed" | "declined"): Promise<GuestStatus | null> {
  if (!isTokenShape(token) || !slug) return null;
  const { data, error } = await client.rpc("submit_guest_rsvp", { p_token: token, p_slug: slug, p_status: status });
  return error || !data?.[0] ? null : data[0].status as GuestStatus;
}
