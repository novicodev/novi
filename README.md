# Novi — Digital Invitations Platform

> MVP: Create → Edit → Publish (`draft` → `published`) → View `/{slug}` as RSC. Validates dual-jsonb model and shared renderer.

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

### Data Model (MVP)

```sql
events(
  id uuid PK,
  slug text UNIQUE,                    -- ^[a-z0-9]+(-[a-z0-9]+)*$ 3-60, blocklist validated
  name text,
  type text,
  template_id text,                    -- 'basic-event-v1' (typed registry)
  status text,                         -- 'draft' | 'published'
  draft_config jsonb NOT NULL DEFAULT '{}',
  published_config jsonb,
  created_at timestamptz,
  updated_at timestamptz,
  published_at timestamptz
)
```

- `slug` has `UNIQUE` index + blocklist (`admin`, `api`, `_next`, `favicon.ico`, `supabase`).
- `basic-event-v1` sections: `Hero`, `Countdown`, `EventInfo`, `Gallery`, `Location`, `RSVP`, `Footer`.
- Storage bucket `invitation-assets` (public read): `events/{eventId}/gallery/{uuid}.{ext}`, `events/{eventId}/hero/{uuid}.{ext}`. Limits: 12 images, 5 MB each.

### Routing

```
app/
  page.tsx                                 # Public landing — RSC, static metadata (es_ES)
  (admin)/admin/events/[id]/edit/page.tsx   # Editor — Client Component, Zustand
  [slug]/page.tsx                            # Public — RSC, only published_config, 404 + generateMetadata
  layout.tsx + globals.css                   # Tailwind 4 theme per invitation
```

- `lib/slug.ts` — generation, validation, and blocklist.
- `lib/storage/paths.ts` — single source for Storage prefixes (`events/{id}/gallery|hero/{uuid}.{ext}`).
- `lib/storage/upload.ts` — upload validators (12 / 5 MB / MIME `image/*`).
- `lib/actions/events.ts` — `createEvent`, `updateDraftConfig`, `publishEvent` (atomic `published_config = draft_config`).
- `lib/actions/storage.ts` — `uploadGalleryImage(eventId, FormData)` → `{ path, publicUrl }` with `GALLERY_LIMIT` / `FILE_TOO_LARGE` / `INVALID_MIME_TYPE`.
- `lib/validation/*` — shared Zod schemas (client + server). Single source of truth; inferred `InvitationConfig` type.
- `templates/registry.ts` — typed `Record<TemplateId, TemplateDefinition>`; extensible without DB changes.
- `invitations/renderer/InvitationRenderer.tsx` — shared renderer factory (`getRenderer`), no queries (receives data).

## Flows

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

```bash
pnpm test              # vitest run — unit: slug, InvitationConfigSchema/publishableSchema, paths, upload
pnpm test:watch        # watch mode
```

- `strict_tdd: false` — tests do not block build, but `pnpm build` must still pass.
- Publish atomicity and `public/[slug]` isolation are validated by integration/E2E (playwright recommended — see `openspec/changes/novi-mvp-invitaciones/specs`).
- Acceptance checklist (14 steps): crear → editar → preview → guardar draft → recargar → publicar → ver `/slug` → modificar draft sin alterar pública → republicar → verificar 404/blocklist → validar gallery 12/5 MB.

## Getting Started

### Prerequisites

- Node 26+, pnpm 11+
- Supabase project (local via CLI or hosted)

### Setup

```bash
# 1. Install
pnpm install

# 2. Environment — copy and fill
cp .env.example .env.local
# Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY
# Optional: SUPABASE_SERVICE_ROLE_KEY (migrations)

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
- `features/invitations/README.md` — domain documentation (actions, types, stores, flows).
- `supabase/migrations/*` — schema, RLS, bucket policies (created in PR1).

## Roadmap (Chained PRs — 400 lines, ask-always)

1. **PR1** — Scaffolding + DB (Next.js app, Supabase table/RLS/bucket, seed `basic-event-v1`)
2. **PR2** — Renderer + Public page (registry, `InvitationRenderer` RSC, `/[slug]`)
3. **PR3** — Editor (Zustand, RHF panels, preview, Save)
4. **PR4** — Publish + Storage (Zod publish validation, atomic `draft→published`, gallery upload)

Out of scope for MVP: custom domains, Canva integration, multi-template, auth/roles, music, analytics, payments.

## Contributing

- Specs: `openspec/changes/{change}/specs/{domain}/spec.md` (Given/When/Then, RFC 2119).
- Design: `openspec/changes/{change}/design.md` (sequence diagrams for create/edit/publish flows).
- Tasks: `openspec/changes/{change}/tasks.md` (hierarchical, one-session sized).

Build must stay green: `pnpm build` validates Zod ↔ jsonb contract.
