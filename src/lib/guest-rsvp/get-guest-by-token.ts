// Server-side identity resolution for `?invitacion=<token>` (MVP Flujo B).
// The SupabaseClient is INJECTED (design D3): the same read-only anon RPC
// `get_guest_rsvp(p_token)` is invoked by novi's browser client or by the
// external Astro app's own client. Zero React/Next/@/lib/supabase imports.
//
// The RPC returns the guest's own `slug` (migration 20260825000004 — no events
// join, no published filter): publication is the CALLER's decision. novi's
// `/[slug]` page already gates `status='published'` per request, so a guest
// token resolving for a draft event here is expected — the page never renders
// a draft, and the page-level slug binding below is the only filter the RSC
// needs beyond its own published gate.
//
// Failure discrimination: a genuine RPC failure (Postgrest error or thrown
// rejection) is reported as `rpc_error` and is NEVER conflated with "guest
// not found". `not_found` covers only: malformed token (short-circuited
// before the RPC, mirroring the RPC's own cheap guard) and a well-formed
// token with no matching row (unknown token). The caller (e.g. the `/[slug]`
// RSC) degrades to the token-less render on `not_found` and decides how to
// surface `rpc_error`.

import type { SupabaseClient } from "@supabase/supabase-js";
import { isTokenShape } from "./token";
import type { GuestIdentity } from "./types";

/** Row shape returned by the `get_guest_rsvp` RPC (snake_case). */
interface GuestRsvpRow {
  guest_name: string;
  slug: string;
  treatment: string | null;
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
      data: { name: row.guest_name, slug: row.slug, treatment: row.treatment },
    };
  } catch {
    return { ok: false, reason: "rpc_error" };
  }
}

/**
 * Page-binding decision for the `/[slug]` RSC carve-out: a resolved identity
 * is shown ONLY when its slug matches the page being rendered. A token
 * minted for another context (or any not_found/rpc_error outcome) yields
 * null — the page renders exactly as it does with no token. Pure,
 * framework-agnostic.
 */
export function resolveIdentityName(
  result: GetGuestByTokenResult,
  pageSlug: string
): string | null {
  return result.ok && result.data.slug === pageSlug ? result.data.name : null;
}