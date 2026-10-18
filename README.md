# Novi — Digital Invitations Platform

Arquitectura de producción y guía de nuevos diseños: [templates React versionados](docs/invitation-architecture.md).

> Private-first service: the public landing captures a request; the team creates, edits, and publishes the invitation (`draft` → `published`) before exposing only `/{slug}`.

## Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) + TypeScript 5 |
| Styling | Tailwind CSS 4 + shadcn/ui |
| State | Zustand (editor) · React Hook Form + Zod (forms/validation) |
| Backend | Supabase (PostgreSQL + Storage + Auth via `@supabase/ssr`) |
| Runtime | Node 26 / pnpm |

## Architecture Overview

```
Public request form → service_requests (minimal PII, RLS-isolated)
                                      ↓ manual handoff
Supabase (events table) → Event row (Zod-validated jsonb) → InvitationRenderer (RSC) → UI
                                      ↕
                          Zustand store (editor) → draft_config → preview → save
```

### Core Decisions (see ADRs)

- **Dual jsonb** (`draft_config` / `published_config`) — atomic publish via `UPDATE SET published_config = draft_config`. Evolution without migrations. See `docs/adr/0001-jsonb-dual-rsc-zustand.md`.
- **RSC wrapper + Client islands** — `InvitationRenderer` is a Server Component; interactive sections (`Countdown`, `RSVPForm`, `GalleryLightbox`) are `"use client"` islands. Public page is RSC for TTFB/SEO; editor reuses the same renderer.
- **Zustand single store** — explicit Save (no autosave in MVP). `isDirty` + `beforeunload` guard.
- **Data-only registry + wrapper-injected theming** — template registries export data only; themes are CSS vars injected by compose wrappers; no per-template token blocks in `globals.css`. See `docs/adr/0002-data-only-registry-compose-themevars.md`.
- **Scoped tokens for non-template surfaces** — brand constants for the public landing live in a named `.landing` scope in `globals.css`, never `:root`; hexes confined to that block and contract-guarded. See `docs/adr/0003-scoped-token-injection-non-template-surfaces.md`.
- **Private-first intake boundary** — the public surface captures a minimal service request; it never exposes the editor or internal data. Requests are separate from `events` and are handed off manually. See `docs/adr/0004-private-first-intake-separated-from-events.md`.
- **Shared read-only anon RPC + identity-via-token transport** — RSVP is trackable without a form: a `guests` table with per-guest url-safe tokens, one read-only SECURITY DEFINER RPC `get_guest_rsvp(p_token)` executable only by `anon` (the novi ⇄ Astro contract), and an explicit `REVOKE SELECT ON guests FROM anon` guard against `auto_expose_new_tables=true`. No anon write surface (`submit_guest_rsvp` does not exist). See `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md`.
- **Security prerequisite** — the P1 gate implementation now fails closed for the admin route group and event/editor/storage server actions unless the authenticated user has the `admin` app-metadata role. A forward migration tightens `events` and preserves published invitation reads. Apply and verify that migration against Supabase before real customer data, production operations, or calling the editor private.
- **Intake abuse controls** — submissions use a Supabase-backed atomic rate-limit RPC keyed only by an HMAC fingerprint. The window and maximum are configured with `SERVICE_REQUEST_RATE_LIMIT_WINDOW_SECONDS` (default 600) and `SERVICE_REQUEST_RATE_LIMIT_MAX` (default 3); invalid values fail closed. Structured logs contain only `requestId`, `code`, `latencyMs`, and `status`.
- **Project brief + admin-only collaboration** — `project_briefs` is the canonical project-level brief (one current row per project; `definition_id`/`definition_version` = schema, `revision` = OCC counter), the project lifecycle (`draft → ready → in_progress → review → approved`) is independent from invitation publication (no `published` project state), and tasks/activity/assets/implementation metadata live in a private admin workspace with fail-closed RLS. No memberships/RBAC in the MVP. See `docs/adr/0009-project-brief-collaboration.md` and `features/projects/README.md`.

### Data Model (MVP)

```sql
events(
  id uuid PK,
  slug text UNIQUE,                    -- ^[a-z0-9]+(-[a-z0-9]+)*$ 3-60, blocklist validated
  project_id uuid FK → projects ON DELETE CASCADE NULLABLE,
  name text,
  type text,                           -- boda | xv | cumpleanos | otro
  celebrant text,
  date date,
  time time,
  location text,
  template text,                       -- legacy key; SQL also retains retired values pending reviewed cleanup
  status text,                         -- 'draft' | 'published'
  draft_config jsonb NOT NULL DEFAULT '{}',      -- legacy editor (hasta backfill)
  invitation_config jsonb NOT NULL DEFAULT '{}', -- blob derivado del onboarding privado
  form_answers jsonb NOT NULL DEFAULT '{}',      -- respuestas canónicas privadas
  published_config jsonb,
  created_at timestamptz,
  updated_at timestamptz,
  published_at timestamptz
)

guests(
  id uuid PK,
  event_id uuid FK → events ON DELETE CASCADE,
  token text UNIQUE,                   -- ^[A-Za-z0-9_-]{24,64}$ url-safe, per-guest
  name text,                           -- 1..120
  email text NULL,                     -- 3..160 when present
  phone text NULL,                     -- 3..160 when present
  status text,                         -- 'pending' | 'confirmed' | 'declined' (default 'pending')
  created_at timestamptz,
  updated_at timestamptz
)
```

- `slug` has `UNIQUE` index + blocklist (`admin`, `api`, `_next`, `favicon.ico`, `supabase`).
- `guests` RLS: anon fully revoked (explicit `REVOKE SELECT` guard) + admin-only policy; read identity via anon RPC `get_guest_rsvp(p_token)` (published events only).
- `basic-event-v1` sections: `Hero`, `Countdown`, `EventInfo`, `Gallery`, `Location`, `RSVP`, `Footer`.
- Storage bucket `invitation-assets` (public read): `events/{eventId}/gallery/{uuid}.{ext}`, `events/{eventId}/hero/{uuid}.{ext}`. Limits: 12 images, 5 MB each.

### Routing

```
app/
  page.tsx                                 # Public landing — RSC, static metadata (es_ES)
  request/page.tsx                         # Public service-request intake (solo solicitud, sin jerarquía)
  start/[token]/page.tsx                   # Onboarding privado — wizard por token (form_answers, brief, assets)
  (admin)/admin/page.tsx                   # Dashboard — KPIs y próximos pasos
  (admin)/admin/requests                    # Private request inbox (qualified → converted → project_onboarding_access)
  (admin)/admin/projects                    # Project workspace — brief, lifecycle, tasks, activity, assets, implementations
  (admin)/admin/events/page.tsx            # redirect → /admin/projects (lista legacy redirige)
  (admin)/admin/events/[id]/edit/page.tsx   # Editor — Client Component, Zustand (sub-recurso de proyecto)
  (admin)/admin/events/[id]/guests/         # Guest management — mint, list + counts, copy link, toggle
  [slug]/page.tsx                            # Public — RSC, only published_config, 404 + generateMetadata; ?invitacion= carve-out
  layout.tsx + globals.css                   # Tailwind 4 theme per invitation
```

- `lib/slug.ts` — generation, validation, and blocklist.
- `lib/storage/paths.ts` — single source for Storage prefixes (`events/{id}/gallery|hero/{uuid}.{ext}`).
- `lib/storage/upload.ts` — upload validators (12 / 5 MB / MIME `image/*`).
- `lib/actions/events.ts` — `updateDraftConfig`, `publishEvent` (atomic `published_config = draft_config`).
- `lib/actions/guests.ts` — admin guest actions: `createGuests` (bulk mint), `listGuests` (rows + counts), `updateGuestStatus` (toggle). `lib/validation/guests.ts` — `resolveSiteUrl` (NEXT_PUBLIC_SITE_URL fallback localhost:3000), `countGuestStatuses`.
- `lib/guest-rsvp/` — pure framework-agnostic core (types, Zod schemas, token gen/validate, bulk parse, `getGuestByToken`, `buildRsvpLink`); `SupabaseClient` injected.
- `lib/actions/service-requests.ts` — public intake action: server-side Zod validation and minimal `service_requests` insert.
- `lib/actions/service-request-admin.ts` — admin-only request list/detail, status, notes, and event association; never writes `draft_config`.
- `lib/actions/storage.ts` — `uploadGalleryImage(eventId, FormData)` → `{ path, publicUrl }` with `GALLERY_LIMIT` / `FILE_TOO_LARGE` / `INVALID_MIME_TYPE`.
- `lib/validation/*` — shared Zod schemas (client + server). Single source of truth; inferred `InvitationConfig` type.
- `invitations/runtime/registry.ts` — versioned production releases, literal imports and no implicit latest.
- `invitations/legacy/templates/registry.ts` — retained Basic/Editorial entries; new designs use versioned React templates.
- `invitations/legacy/InvitationRenderer.tsx` — shared renderer factory (`getRenderer`), no queries (receives data).

## Flows

### Private-first Request Flow

1. The public landing explains Novi's made-to-order service and links to the request form; it never links to the editor.
2. The server validates and normalizes the minimum contact, event, message, and consent fields, then inserts `service_requests` with status `new`.
3. The confirmation page may offer WhatsApp with a non-sensitive request identifier; WhatsApp does not replace the canonical row.
4. The team uses `/admin/requests` to qualify, annotate, and manually associate an existing event when production starts.
5. The existing invitation flow remains `draft → edit → save → publish → /{slug}`; the request brief is never copied into `draft_config`.

### Request privacy, retention, and abuse alerts

- Request contact data is private operational data: anonymous clients can submit but cannot read, update, or delete requests; only authenticated admins can use the inbox.
- Rate-limit rows contain an HMAC fingerprint, count, and timestamps—not contact values, IPs, idempotency keys, or request content. They are pruned after one day by the rate-limit RPC. Request records follow the approved operational retention policy; deletion/export workflows must be handled by an authorized administrator, not the public form.
- Alert on sustained increases in `service_request` entries with `status="rejected"` or codes `RATE_LIMITED`, `ABUSE_REJECTED`, and `PERSISTENCE_ERROR`. Logs are correlation-only and must never be enriched with PII.

> **Security boundary:** public clients must not select request or editor data. Internal admin routes/actions now have a fail-closed application gate and the forward migration restricts `events` to admin sessions; runtime Supabase verification remains a prerequisite before real customer data or production use.

### Publish Flow (`draft` → `published`)

1. Editor edits `draft_config` via Zustand (`updateSection`) — preview <100 ms via shared `InvitationRenderer`.
2. `Guardar` → `updateDraftConfig(eventId, config)` — Zod `InvitationConfigSchema` + `gallery ≤12`; writes only `draft_config`.
3. `Publicar` → `publishEvent(eventId)` — server loads `draft_config`, validates `InvitationConfigSchema` then `publishableSchema` (`event.date` && `hero.title` required). If Zod fails → `PUBLISH_VALIDATION_FAILED`. If ok → single atomic `UPDATE events SET published_config = draft_config, status='published', published_at=now(), updated_at=now() WHERE id=...`.
4. Public page `app/[slug]/page.tsx` (RSC) — `isBlockedSlug(slug) ? 404 : SELECT published_config WHERE status='published'` — never reads `draft_config`. `generateMetadata` derives title/description from `published_config` only.

> Modifying `draft_config` after publishing does **not** affect the public URL until re-publishing.

### Storage Flow (Gallery)

- `EditorClientWrapper` Gallery tab: file `<input accept="image/*">` + paste URL fallback.
- File → `uploadGalleryImage(eventId, FormData)` (server action) validates `currentCount <12`, `size ≤5 MB`, `MIME ∈ {jpeg,png,webp,gif}`, generates `events/{eventId}/gallery/{uuid}.{ext}`, uploads to bucket `invitation-assets` via `supabase.storage.from().upload()`, returns `{ path, publicUrl }`. Errors: `GALLERY_LIMIT`, `FILE_TOO_LARGE`, `INVALID_MIME_TYPE`, `STORAGE_ERROR`.
- Client appends `publicUrl` to `config.gallery` via `setGallery`, then `Guardar` persists draft. Preview updates instantly.
- Limits enforced twice: client `validateGalleryUpload` (fast path) + server DB count (truth).

## Testing

Local Supabase stack on **dedicated ports 553xx** (`supabase/config.toml`) so it can run alongside other local projects (e.g. hidrohuertos-app on 543xx): API `55321`, DB `55322`, Studio `55323`. `auto_expose_new_tables = true` keeps fresh CLI stacks granting tables like hosted (current CLIs no longer auto-grant).

| Command | What | Needs local stack? |
|---------|------|--------------------|
| `pnpm test` | vitest unit suites (hermetic — no docker, no network) | No |
| `pnpm test:e2e` | Playwright (Chromium) against the **prod build** (`pnpm build && pnpm start` on :3100) | Yes (`supabase start`) |
| `pnpm test:integration` | vitest + supabase-js against the real local DB (RLS matrix by policy name, storage, publish atomicity, CHAR-001 + regresión column-level) | Yes (`supabase start` + seed) |
| `pnpm seed:admin` | idempotent admin user from `.env.test.local` credentials | Yes |

```bash
supabase start          # prerequisite for e2e — prints the 553xx URLs
pnpm seed:admin         # before E2E: seeds TEST_ADMIN_EMAIL as role=admin
pnpm test:e2e           # builds + starts :3100 itself (rebuilds every run)
```

**Environment is LOCAL-ONLY.** Tests read exclusively `.env.test.local` (create it from `.env.test.local.example`, keys from `supabase status`). Never copy values from `.env.local`: that file holds HOSTED production keys, tests write data, and the guard in `tests/helpers/test-env.ts` aborts any run whose `SUPABASE_URL` is not loopback or whose stack lacks the novi markers (`service_requests` table + `invitation-assets` bucket).

- `openspec/config.yaml` sets `strict_tdd: true` — new production logic follows RED-GREEN-REFACTOR (`pnpm test`); `pnpm build` must also pass.
- Manual acceptance checklist (14 steps): crear → editar → preview → guardar draft → recargar → publicar → ver `/slug` → modificar draft sin alterar pública → republicar → verificar 404/blocklist → validar gallery 12/5 MB.

> The Playwright webServer runs `pnpm build && pnpm start` on :3100 with process-level test env injection. If you pass `--debug` (or start the server yourself), run `BASE_URL=... pnpm build && pnpm start` with `.env.test.local` values exported manually — a dev server started with `.env.local` would bake hosted keys into the bundle.

### Characterization tests

Known-but-unfixed behaviors are pinned by tests tagged `@characterization` (grep for it). If a future change fixes the behavior, the pinned test WILL fail by design — update it consciously in the same PR:

| ID | Pinned behavior | Layer |
|----|-----------------|-------|
| `CHAR-001` | `updateDraftConfig` returns success for a nonexistent event id (does not verify affected rows) | integration |

CHAR-002 resuelto en fix-char002-draft-leak (2026-08-24); aserciones invertidas en integration y e2e.

### Selector contract (E2E)

Prefer roles and visible text. Exactly two reserved `data-testid`s (flat kebab-case): `editor-shell` (editor root — async-mount waits without coupling to internal copy) and `toast-message` (self-destructing toast container — assert text inside it to avoid races).

## Getting Started

### Prerequisites

- Node 26+, pnpm 11+
- Supabase project (local via CLI or hosted)

> Integration/E2E testing requires the LOCAL Supabase CLI stack (own 553xx ports — see [Testing](#testing)); it never targets a hosted project.

### Setup

```bash
# 1. Install
pnpm install

# 2. Environment — copy and fill
cp .env.example .env.local
# Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
#           SUPABASE_SECRET_KEY, SERVICE_REQUEST_HMAC_SECRET
# Legacy fallbacks remain supported temporarily; see .env.example.

# 3. Supabase (when linked)
pnpm supabase:gen-types  # or: supabase gen types typescript --linked > lib/supabase/types.ts
# Migrations live in supabase/migrations/*

# 4. Dev
pnpm dev          # http://localhost:3000
pnpm build        # verify no Zod drift
pnpm test         # verify slug/Zod/paths
```

See `.env.example` for all variables and `next.config.ts` for `remotePatterns` (Supabase Storage).

## Rollback Plan

| Layer | Rollback |
|-------|----------|
| DB table | `drop table if exists public.events cascade;` + `drop function if exists handle_events_updated_at()` |
| Bucket | `delete from storage.buckets where id='invitation-assets';` via SQL or Dashboard → Storage → delete bucket (removes `events/*` objects) |
| RLS | Policies are dropped with table; recreate permissive via migration re-run |
| Code | `git revert <merge-commit> --mainline 1` for each PR slice, or `git reset --hard <pre-merge-sha>` before push (local-only chain) |
| Public isolation | Unaffected — public page reads only `published_config`; reverting draft leaves published intact |
| Storage objects | GC manual: `supabase storage rm --recursive invitation-assets/events/<id>/` or Dashboard |

> All slices are local stacked-to-main; no `origin` push required until verification passes. Re-apply by re-running migrations.

## Documentation

- `openspec/specs/*` — source-of-truth specs (generated in `sdd-spec`; `event-management`, `invitation-template`, `invitation-editor`, `public-invitation`, `shared-primitives`, `template-editorial-calida`, `public-landing`).
- `docs/adr/0001-jsonb-dual-rsc-zustand.md` — architecture decision for dual-jsonb + RSC + Zustand.
- `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md` — read-only anon RPC + identity-via-token transport (novi ⇄ Astro).
- `docs/adr/0009-project-brief-collaboration.md` — canonical project brief, independent lifecycle, admin-only collaboration, Astro-neutral implementation metadata.
- `features/invitations/README.md` — domain documentation (actions, types, stores, flows).
- `features/projects/README.md` — project workspace domain documentation (brief, lifecycle, collaboration, security boundary).
- `supabase/migrations/*` — schema, RLS, bucket policies (created in PR1).

## Roadmap (Chained PRs — 400 lines, ask-always)

1. **PR1** — Scaffolding + DB (Next.js app, Supabase table/RLS/bucket, seed `basic-event-v1`)
2. **PR2** — Renderer + Public page (registry, `InvitationRenderer` RSC, `/[slug]`)
3. **PR3** — Editor (Zustand, RHF panels, preview, Save)
4. **PR4** — Publish + Storage (Zod publish validation, atomic `draft→published`, gallery upload)

Out of scope for this funnel slice: public editor, public accounts, automatic event creation, checkout/payments, CRM, and AI operations. Full editor/admin authentication, authorization, and restrictive RLS are tracked as a separate P1 prerequisite before real customer data or production operations.

## Contributing

- Specs: `openspec/changes/{change}/specs/{domain}/spec.md` (Given/When/Then, RFC 2119).
- Design: `openspec/changes/{change}/design.md` (sequence diagrams for create/edit/publish flows).
- Tasks: `openspec/changes/{change}/tasks.md` (hierarchical, one-session sized).

Build must stay green: `pnpm build` validates Zod ↔ jsonb contract.
