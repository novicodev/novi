// guest-admin — organizer API for the external Astro site (static, no SSR).
// SDD change: novi-rsvp-lista-invitados — second amendment.
//
// Self-contained Deno Edge Function: mint/list/confirm guests by `slug`
// (the shared `guests` table keyed by slug context — no novi events needed).
//
// Auth: `x-admin-secret` header must equal the ADMIN_SECRET env var (set at
// deploy: `supabase secrets set ADMIN_SECRET=...`). The function uses the
// auto-injected SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, which BYPASS RLS —
// intentional: this is a secret-authed organizer tool. The public anon
// surface is untouched and still only has the read-only `get_guest_rsvp` RPC.
//
// Deploy: `supabase functions deploy guest-admin --no-verify-jwt` (auth is
// the x-admin-secret header, not a JWT).
//
// Endpoints (single function, `action` in the JSON body):
//   { action: "list", slug }                    → all guests for slug
//   { action: "mint", slug, lines }             → parse + insert (cupos per line)
//   { action: "set_status", id, status }        → pending|confirmed|declined
//   { action: "update_guest", id, name?, cupos?, treatment? } → edit guest

import { createClient } from "jsr:@supabase/supabase-js@2";
import { parseGuestLinesWithCupos } from "./parse.ts";
import { generateToken } from "./token.ts";
import { buildGuestUpdatePatch } from "./guest-update.ts";

const ADMIN_SECRET = Deno.env.get("ADMIN_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const GUEST_STATUSES = ["pending", "confirmed", "declined"] as const;
type GuestStatus = (typeof GUEST_STATUSES)[number];

const SLUG_MAX = 64;
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, x-admin-secret",
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });

/** Constant-time-ish comparison for the shared secret (length + XOR). */
function secretMatches(given: string): boolean {
  if (given.length !== ADMIN_SECRET.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) {
    diff |= given.charCodeAt(i) ^ ADMIN_SECRET.charCodeAt(i);
  }
  return diff === 0;
}

function requireSecret(req: Request): boolean {
  const given = req.headers.get("x-admin-secret") ?? "";
  return ADMIN_SECRET.length > 0 && secretMatches(given);
}

function isSlug(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= SLUG_MAX;
}

function isGuestStatus(value: unknown): value is GuestStatus {
  return typeof value === "string" && (GUEST_STATUSES as readonly string[]).includes(value);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json({ ok: false, error: "Method not allowed", code: "METHOD_NOT_ALLOWED" }, 405);
  }
  if (!requireSecret(req)) {
    return json({ ok: false, error: "Unauthorized", code: "UNAUTHORIZED" }, 401);
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ ok: false, error: "Server misconfigured", code: "CONFIG_ERROR" }, 500);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body", code: "BAD_REQUEST" }, 400);
  }

  const { action } = body;
  try {
    switch (action) {
      case "list": {
        const slug = body.slug;
        if (!isSlug(slug)) {
          return json({ ok: false, error: "Missing or invalid slug", code: "BAD_REQUEST" }, 400);
        }
        const { data, error } = await supabase
          .from("guests")
          .select("id, name, cupos, treatment, status, token, created_at")
          .eq("slug", slug.trim())
          .order("created_at", { ascending: true });
        if (error) throw error;
        return json({ ok: true, guests: data });
      }

      case "mint": {
        const slug = body.slug;
        const lines = body.lines;
        if (!isSlug(slug)) {
          return json({ ok: false, error: "Missing or invalid slug", code: "BAD_REQUEST" }, 400);
        }
        if (typeof lines !== "string") {
          return json({ ok: false, error: "Missing or invalid lines", code: "BAD_REQUEST" }, 400);
        }
        const { items, errors } = parseGuestLinesWithCupos(lines);
        if (items.length === 0) {
          return json(
            { ok: false, error: "Ninguna línea válida", code: "VALIDATION_ERROR", errors },
            400
          );
        }
        const rows = items.map((item) => ({
          slug: slug.trim(),
          token: generateToken(),
          name: item.name,
          email: item.email ?? null,
          phone: item.phone ?? null,
          cupos: item.cupos,
          treatment: item.treatment ?? null,
          status: "pending" as const,
        }));
        const { data, error } = await supabase
          .from("guests")
          .insert(rows)
          .select("id, name, cupos, treatment, status, token, created_at");
        if (error) throw error;
        return json({ ok: true, created: data, errors });
      }

      case "set_status": {
        const id = body.id;
        const status = body.status;
        if (typeof id !== "string" || !id.trim()) {
          return json({ ok: false, error: "Missing or invalid id", code: "BAD_REQUEST" }, 400);
        }
        if (!isGuestStatus(status)) {
          return json(
            { ok: false, error: "Invalid status (pending|confirmed|declined)", code: "BAD_REQUEST" },
            400
          );
        }
        const { data, error } = await supabase
          .from("guests")
          .update({ status })
          .eq("id", id)
          .select("id, name, cupos, status, token, created_at")
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          return json({ ok: false, error: "Guest not found", code: "NOT_FOUND" }, 404);
        }
        return json({ ok: true, guest: data });
      }

      case "update_guest": {
        const update = buildGuestUpdatePatch(body);
        if (!update.ok) {
          return json({ ok: false, error: update.error, code: update.code }, 400);
        }
        const id = body.id;
        const { data, error } = await supabase
          .from("guests")
          .update(update.patch)
          .eq("id", id)
          .select("id, name, cupos, treatment, status, token, created_at")
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          return json({ ok: false, error: "Guest not found", code: "NOT_FOUND" }, 404);
        }
        return json({ ok: true, guest: data });
      }

      default:
        return json(
          { ok: false, error: "Unknown action (list|mint|set_status|update_guest)", code: "BAD_REQUEST" },
          400
        );
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return json({ ok: false, error: message, code: "DB_ERROR" }, 500);
  }
});