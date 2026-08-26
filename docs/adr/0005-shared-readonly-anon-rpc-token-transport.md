# ADR-0005: Shared Read-Only Anon RPC + Identity-via-Token Transport (novi ⇄ Astro)

**Status**: Proposed

**Date**: 2026-08-25

**Context**

RSVP is trackable without a form (MVP Flujo B): the host records each guest's
status manually in a `guests` table, and a personalized link
`/<slug>?invitacion=<token>` identifies the guest server-side so the greeting
and the WhatsApp prefill can show their name. There is intentionally no guest
write surface — WhatsApp to the organizer stays the confirmation path.

The same Supabase backend is expected to be consumed later by an external Astro
app. That requires a shared, safe way to resolve a token into an identity for an
*unauthenticated* caller, without ever exposing the `guests` table (which holds
guest PII: name, email, phone). This matches the project's existing ADR
conventions for public boundaries (ADR-0003) and private-first intake
(ADR-0004).

**Decision**

We expose **one read-only anon RPC as the novi ⇄ Astro contract**:

- `get_guest_rsvp(p_token)` is `SECURITY DEFINER` with `set search_path = public`;
  it reads `guests` by `token` and returns `(guest_name, slug)`. There is no
  `events` join and no published filter — publication is the **caller's**
  decision (novi's `/[slug]` page already gates `status='published'` per
  request; Astro applies its own rules). A token for an unknown guest returns
  nothing — no existence oracle.
- Grants are inverted to anon only: `revoke execute from public, authenticated`
  + `grant execute to anon`. No `submit_guest_rsvp` exists — there is no anon
  write path at all.
- The `guests` table is closed at table level: `revoke all on guests from anon,
  authenticated` plus an explicit `revoke select on guests from anon`
  (CHAR-002 guard against `auto_expose_new_tables=true`), with a single admin
  RLS policy `(auth.jwt()->'app_metadata'->>'role')='admin'`.
- Guests are keyed by **`slug`** (the invitation-page context), not by an
  `events` FK: novi writes `event.slug`, an external app mints its own slug
  without creating a novi event.
- Tokens are ≥24 chars url-safe random from `crypto.getRandomValues` (~144 bits,
  no sequential ids), enforced again by the DB CHECK `^[A-Za-z0-9_-]{24,64}$`.
- Identity resolution happens **server-side** in the novi `/[slug]` RSC via the
  browser anon client (never from the client bundle); Astro calls the same RPC
  with its own client. Status writes always go through admin server actions
  under the admin RLS policy — never the anon RPC.

**Consequences**

- Positive: one RPC is the stable cross-app contract — novi and Astro resolve
  guest identity identically against the same backend.
- Positive: anon can never read the `guests` table or write anything; the
  explicit `REVOKE SELECT` closes the auto-expose trap permanently (pinned by an
  integration test asserting anon `select(*) from guests` → 42501).
- Positive: guests keyed by `slug` (migration `20260825000003`) let the external
  Astro project consume the shared guest list without creating novi events —
  Astro mints guests under its own slug context.
- Positive: removing the RPC's published-join (migration `20260825000004`)
  keeps publication policy where it belongs — the page/consumer — instead of
  baking one app's draft rules into the shared contract.
- Negative: without an `events` FK there is no cascade — deleting an event
  leaves its guest rows behind as orphans. Accepted for MVP: guests remain
  resolvable by token + slug, and orphan cleanup is a follow-up concern.
- Negative: token → identity is URL-borne; tokens are high-entropy but are
  bearer capabilities, so a leaked link reveals the guest's name (and prefilled
  WhatsApp message). Accepted for MVP; out of scope are rotation, expiry, and
  rate limiting.
- Neutral: the pure core (`src/lib/guest-rsvp/`) takes the client by parameter,
  keeping the RPC callable from both apps without framework imports.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Client-side identity (island calls the RPC) | No RSC change | Resolved identity leaks into client bundles; duplicates the contract consumer | Server-side resolution keeps the token→identity hop off the reactive island path |
| Dedicated `/rsvp/[token]` route | Isolated surface | Second public surface/headers to maintain; loses published page SEO + theme context | Reuse `/[slug]` with a `?invitacion=` carve-out |
| Anon write RPC (`submit_guest_rsvp`) | Self-service RSVP | Expands the public write surface, needs abuse controls (rate-limit, honeypot) | Flujo B is manual; WhatsApp remains the confirmation path |

**Related**

- ADR-0003: Scoped Token Injection for Non-Template Surfaces
- ADR-0004: Private-First Intake Separated from Events
- Migrations `20260825000001_create_guests.sql` (table + RLS + anon revoke),
  `20260825000002_guest_rsvp_get.sql` (RPC + anon-only grant),
  `20260825000003_guests_slug_context.sql` (decouple from events FK — slug key)
  and `20260825000004_guest_rsvp_slug.sql` (RPC returns slug, no published join)
- `openspec/specs/guest-rsvp/spec.md` — capability spec (read-only anon RPC contract)