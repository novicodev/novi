# Design: Lista de Invitados RSVP — MVP Flujo B (manual, sin formulario)

## 1. Context & Goals

MVP Flujo B makes RSVP *trackable without a form*. Today RSVP is WhatsApp-only and persists nothing (`rsvpSchema` = `{ enabled, text, whatsappNumber }`, `validation/invitation.ts:44`). The host records each guest's status **manually**; a personalized link `/<slug>?invitacion=<token>` identifies the guest **server-side** so `GuestGreeting` and the WhatsApp message can be prefilled with their name. The WhatsApp channel stays the confirmation path. A **pure framework-agnostic TS core** (`src/lib/guest-rsvp/`) is reusable by a future Astro app against the **same Supabase backend**, with the read-only anon RPCs as the shared contract. No guest write surface (no `submit_guest_rsvp`).

Goals: (1) a `guests` table with per-guest url-safe tokens; (2) ONE read-only anon RPC `get_guest_rsvp(p_token)` resolving identity only for `published` events; (3) pure core (injected `SupabaseClient`, zero React/Next/`@/lib/supabase/*` imports); (4) manual admin management (bulk mint, list + counts, copy link, status toggle); (5) elegant degradation — absent/invalid token ⇒ identical render to today.

## 2. Key Design Decisions

| # | Decision | Alternatives rejected | Rationale |
|---|----------|----------------------|-----------|
| D1 | **Read-only anon RPC + server-side identity resolution** for `?invitacion=`. RSC `/[slug]` awaits `searchParams.invitacion`, resolves name via the injected browser anon client calling `get_guest_rsvp`, and passes only `name`/identity as props to the islands. | Client-side identity (island calls RPC directly) | Mirrors the CHAR-002 anon-safety gold standard (`20260824000001`, `20260824000004`); keeps token→identity resolution off the reactive `?guest=` island path, avoids leaking resolved data into client bundles, and keeps the RPC as the novi⇄Astro contract. Resolution uses the RSC's cookie/anon client (server-side), NEVER the anon RPC from the client (per `public-invitation` carve-out). |
| D2 | **Token-via-`searchParams` on `/[slug]`** (carve-out), not a dedicated `/rsvp/[token]` route | Dedicated thin route | Reuses the published surface + SEO + theme context; page already gates `status='published'` per request; `searchParams` follows the existing `params`-Promise pattern (`page.tsx:57`) and the `?guest=` precedent. No second public surface/headers to maintain. (`exploration.md` table (a) vs (b).) |
| D3 | **Injected `SupabaseClient` in the pure core** | Importing `@/lib/supabase/*`; framework-bound wrappers | `server.ts` `createClient` couples to `next/headers` (`:5-32`), unusable in Astro; `createServiceRoleClient` (`:34-46`) is plain supabase-js. Core accepts a client (or url+key) by parameter → same RPC invoked by novi's browser client or Astro's own. (Exploration evidence `:103-104`.) |
| D4 | **Status enum `pending|confirmed|declined`** (TEXT + CHECK), no `maybe` | `yes/no/maybe` (v2 exploration) | Flujo B is manual/host-recorded; no guest self-reporting. `pending|confirmed|declined` maps to "awaiting / confirmed / declined" cleanly for host toggling; matches `events`/`service_requests` TEXT+CHECK convention (`20260820000001:17-18`). |
| D5 | **Two separate migrations** (table+RLS; function+grant) | Single combined migration | Mirrors canonical split: DDL/revoke in one (like `20260823000001` + `20260824000006`), SECURITY DEFINER + scoped grant in another (`20260824000004`). Keeps the `REVOKE SELECT ... FROM anon` guard adjacent to table creation (self-contained per `20260824000006` lesson) and makes rollback granular. |
| D6 | **Status toggle is an admin Server Action** using the cookie session (admin policy), NOT the anon RPC | Guest-submitted write | There is intentionally no anon write surface; the admin path follows `events.ts` `ActionResult<T>` + `getAuthorizedClient()` (`:13-15,24`). Writes always via admin policy (`(auth.jwt()->'app_metadata'->>'role')='admin'`), `20260823000002:15-19`. |

## 3. Architecture / Module Layout

```
src/lib/guest-rsvp/            ← PURE core (zero React/Next/@/lib/supabase imports)
├── types.ts                   GuestStatus, GuestContact, GuestIdentity, GuestRow
├── token.ts                   generateToken() 24+ url-safe (crypto.getRandomValues),
│                              validateToken() charset/length, isTokenShape()
├── schemas.ts                 GuestInputSchema (name 1..120, email/phone optional),
│                              GuestStatusSchema (pending|confirmed|declined)
├── bulk-parse.ts              parseGuestLines(textarea) → { items, errors[] } per-row
├── get-guest-by-token.ts      getGuestByToken(client, token) → rpc("get_guest_rsvp")
└── build-rsvp-link.ts         buildRsvpLink(siteUrl, slug, token) → `${site}/${slug}?invitacion=${token}`
```
Dependency rule: `src/lib/guest-rsvp/*` imports only `zod`, `@supabase/supabase-js` types, `node:crypto`. No `next/*`, `react/*`, `@/lib/supabase/*`.

**Seam 1 — `/[slug]` RSC** (`src/app/[slug]/page.tsx`): add `searchParams: Promise<{ invitacion?: string }>` to the page signature; after resolving the published event, if `invitacion` present and valid, call `getGuestByToken` (browser anon client via `createClient()` — `client.ts`) and attach `guestName` to the renderer props. Invalid/absent ⇒ render identical to today; never `notFound()` from token failure.

**Seam 2 — islands** (`GuestGreeting.tsx`, `WhatsAppRSVP.tsx`): add optional `identityName?: string | null` prop. `GuestGreeting` prefers `identityName` (server-injected) but falls back to the reactive `?guest=` source when the prop is null. `WhatsAppRSVP` passes `identityName ?? guest` into `buildWhatsAppUrl`. `?guest=` behavior fully preserved.

**Seam 3 — admin** `src/app/(admin)/events/[id]/guests/`:
- `page.tsx` — RSC lists guests + counts (reads via admin cookie client).
- `actions.ts` — `createGuests(eventId, rawLines)`, `listGuests(eventId)`, `updateGuestStatus(guestId, status)` using `ActionResult<T>` + `getAuthorizedClient()` (events.ts pattern) + `GuestInputSchema`/`GuestStatusSchema`.
- `MintGuestsForm.tsx`, `GuestStatusToggle.tsx`, `CopyLinkButton.tsx` — client islands.

## 4. Data Model + Migration Design

**Migration 1 — `supabase/migrations/20260825000001_create_guests.sql`** (pattern: `20260823000001` + `20260824000006`):
```sql
create table if not exists public.guests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  token text not null unique
    check (token ~ '^[A-Za-z0-9_-]{24,}$'),
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or char_length(email) between 3 and 160),
  phone text check (phone is null or char_length(phone) between 3 and 160),
  status text not null default 'pending'
    check (status in ('pending','confirmed','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_guests_event_id on public.guests (event_id);
create index if not exists idx_guests_token on public.guests (token);
-- handle_guests_updated_at trigger + trg_guests_updated_at (same shape as service_requests :25-36)
alter table public.guests enable row level security;
revoke all on public.guests from anon, authenticated;
revoke select on public.guests from anon;          -- CHAR-002 guard vs auto_expose_new_tables=true
create policy "guests authenticated admin all" on public.guests
  for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'role')='admin')
  with check ((auth.jwt()->'app_metadata'->>'role')='admin');
```

**Migration 2 — `supabase/migrations/20260825000002_guest_rsvp_get.sql`** (pattern: `20260824000004`, grant inverted → anon):
```sql
create or replace function public.get_guest_rsvp(p_token text)
returns table (guest_name text, event_id uuid, event_slug text)
language plpgsql security definer set search_path = public as $$
begin
  if p_token !~ '^[A-Za-z0-9_-]{24,}$' then return; end if;  -- cheap guard
  return query
    select g.name, e.id, e.slug
    from public.guests g
    join public.events e on e.id = g.event_id
    where g.token = p_token and e.status = 'published';
end; $$;
revoke execute on function public.get_guest_rsvp(text) from public, authenticated;
grant execute on function public.get_guest_rsvp(text) to anon;
```
`SECURITY DEFINER` + `set search_path = public` (avoids search-path hijack, `20260824000004:23`). `REVOKE ... FROM public` blocks `PUBLIC` inherit; `GRANT ... TO anon` restores anon only. No `submit_guest_rsvp` exists.

**Rollback design** (per config `rules.design`):
- Migration 2 down: `drop function if exists public.get_guest_rsvp(text);`
- Migration 1 down: `drop trigger if exists trg_guests_updated_at on public.guests; drop function if exists public.handle_guests_updated_at(); drop policy if exists "guests authenticated admin all" on public.guests; drop table if exists public.guests;`
- Code removal: delete `src/lib/guest-rsvp/`, the `(admin)/events/[id]/guests/` routes + `guests.ts` action/validation; revert `page.tsx` signature + island props to current. Zero impact on `/[slug]` (no token), WhatsApp, events, templates.

## 5. Sequence Diagrams

**5a — Guest opens personalized link (identity resolved server-side)**
```mermaid
sequenceDiagram
  participant G as Guest browser
  participant R as /[slug] RSC
  participant C as browser anon client
  participant P as Postgres (RLS+get_guest_rsvp)
  G->>R: GET /{slug}?invitacion=<token>
  R->>P: select published_config where slug & status='published'
  P-->>R: published event (or notFound)
  opt token present
    R->>C: createClient() (server/cookie anon)
    C->>P: rpc get_guest_rsvp(p_token)
    P-->>C: (guest_name,event_id,event_slug) | empty
    C-->>R: identity | null
  end
  R-->>G: <Renderer config guestName=name> → greeting + WhatsApp prefill
```

**5b — Guest taps WhatsApp button (wa.me opens, NO write)**
```mermaid
sequenceDiagram
  participant G as Guest browser
  participant W as WhatsAppRSVP island
  participant P as Postgres
  G->>W: taps "Confirmar por WhatsApp"
  W->>W: buildWhatsAppUrl(number, message, identityName ?? guest)
  W-->>G: window.open https://wa.me/<digits>?text=<prefill name>
  Note over G,W: Confirmation is OUT-OF-BAND WhatsApp to organizer.
  Note over P: No write anywhere — admin updates status manually.
  Note over G,W: ADMIN path instead: (admin)/events/[id]/guests → toggle pending|confirmed|declined
```

**5c — Admin mints guests → links generated; admin toggles status**
```mermaid
sequenceDiagram
  participant A as Admin
  participant F as MintGuestsForm (island)
  participant S as createGuests server action
  participant P as Postgres (admin RLS policy)
  A->>F: paste lines "Ana | +54...\nJuan\nMaría | ana@x.com"
  F->>S: createGuests(eventId, rawLines)
  S->>P: insert rows (token=generateToken(), status='pending')
  P-->>S: rows with tokens
  S-->>F: per-row results/errors
  A->>A: CopyLink → buildRsvpLink(siteUrl, slug, token)
  A->>S: updateGuestStatus(guestId, 'confirmed')
  S->>P: update status where id (admin policy)
  P-->>S: ok
  S-->>A: counts refresh pending/confirmed/declined
```

## 6. Security Analysis

- **Token entropy**: ≥24 chars from `[A-Za-z0-9_-]` via `crypto.getRandomValues` (url-safe base64url subset) ⇒ ~144 bits; no sequential IDs. Check enforced in-DB (`token ~ '^[A-Za-z0-9_-]{24,}$'`) as second defense.
- **Enumeration**: 24+ random tokens make token-graph enumeration infeasible; RPC returns empty for unknown tokens (no existence oracle).
- **Draft-leak via join**: `get_guest_rsvp` filters `e.status='published'` **inside the function**; a token for a draft/mismatched event returns empty — draft never leaks (`public-invitation` degrade-identical requirement).
- **auto_expose_new_tables trap**: `guests` would get anon table SELECT by default; the explicit `REVOKE SELECT ... FROM anon` in Migration 1 (per `20260824000006:2-11`) closes it. Integration pins anon `select(*) from guests` → 42501 permanently (CHAR-002 regression guard).
- **No anon write surface**: `REVOKE ALL ... FROM anon, authenticated` + only the `guests authenticated admin all` policy + no `submit_guest_rsvp` ⇒ anon can only call the read-only RPC. `revoke execute from public, authenticated; grant execute to anon` limits the function's callers.

## 7. Testing Strategy (mapped to tasks)

| Layer | What to test | Approach |
|-------|-------------|----------|
| Unit (`pnpm test`, colocated `*.test.ts`) | token gen entropy/uniqueness/length; `validateToken`; bulk-parse per-line errors (no partial throw, `:61-63` scenario); Zod schemas; `buildRsvpLink`; `getGuestByToken` with a **mock client** | vitest hermetic; mock `client.rpc` to assert arg + result mapping |
| Integration (`tests/integration/rls-matrix.test.ts`, helpers.ts anon/admin/plain/service) | anon `select(*) from guests` → **42501** (pinned); anon `get_guest_rsvp` happy path (published); empty for unknown token; empty for draft event; admin CRUD + status toggle; plain-user sees 0 rows | Real stack vs `:553xx`; seed guests via service client; assert RPC rows + no-leak |
| E2E (`e2e/*.spec.ts`, prod-build :3100) | `/{slug}?invitacion=<valid>` personalizes greeting + WhatsApp prefill; invalid/absent token degrades identically (no error); admin mint → copy link → toggle status → counts refresh | Playwright; admin auth helpers (`auth.ts`), existing `published-isolation.spec.ts` pattern |

## 8. Rollback Plan

Down-migrations drop the function, policy, trigger and `guests` table (Section 4). Code: delete the core, admin guests routes and guest actions/validation; revert `page.tsx` signature and island props. No changes to `events`, templates, or the WhatsApp channel. `?guest=` reactive behavior restored as-is; `/[slug]` renders identically without a token. The pinned 42501 integration test remains a permanent anti-regression net (CHAR-002).

## 9. Open Questions / Risks

- [ ] **Packaging for Astro**: copy folder vs published package — explicitly deferred to the Astro side; doesn't block novi (`exploration.md` Q2).
- [ ] **Site URL source for `buildRsvpLink`**: resolved from `NEXT_PUBLIC_*`/request origin at admin render time — confirm the canonical env var to read.
- [ ] **Existing `rsvpSchema`**: unchanged (WhatsApp-only). Confirm no template consumes `guest_rsvp`-specific fields yet (out of scope, checked at verify).
- [ ] **Feature doc path drift** (doc-review): target is `features/invitations/README.md`, not `features/event-management/README.md`; ADR-0005 to be authored (proposal marked Not-required — needs amending to `[x]`).

## Migration / Rollout

Two stacked migrations (table+RLS, then function+grant). Backward compatible: table additive, `/[slug]` unchanged without token, WhatsApp/events/templates untouched. Chained PRs recommended (stacked-to-main) given ~800–1,200 lines vs 400-line review budget (proposal Size Estimate).