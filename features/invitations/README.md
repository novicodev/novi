# Feature: Invitations

Domain for the Novi invitation production lifecycle: create → edit → publish (`draft` → `published`) → view `/{slug}`. Commercial requests are a separate intake domain and are handed off to this lifecycle manually.

**Status**: MVP `novi-mvp-invitaciones` — scaffolding pending. This document is the domain contract for `sdd-spec` / `sdd-design` / `sdd-tasks` / `sdd-apply`.

## Capabilities (from proposal)

| Capability | Description |
|---|---|
| `event-management` | `events` row: `id`, `slug` (unique + blocklist), `name`, `type`, `template_id`, `status` (`draft`/`published`), `draft_config`/`published_config` (jsonb), `created_at`/`updated_at`/`published_at`. Single shared Zod schema. |
| `invitation-template` | Typed registry `templates/registry.ts` (`Record<TemplateId, TemplateDefinition>`) + `basic-event-v1` (Hero, Countdown, EventInfo, Gallery, Location, RSVP, Footer) |
| `invitation-editor` | `/admin/events/[id]/edit` — Zustand single store + RHF + live preview (same `InvitationRenderer`) + explicit Save + Publish |
| `public-invitation` | `/[slug]` — RSC reading only `published_config`, `generateMetadata`, 404/blocklist, Supabase Storage assets |

## Private-first boundary

- The public landing and request form capture intent only; they do not expose `/admin/events`, the editor, draft data, or internal request data.
- A `service_requests` record is not an `Event`. The team creates or associates an event only when production begins; the invitation lifecycle remains `draft → edit → save → publish`.
- The editor/admin gate is implemented with authenticated `admin` app-metadata checks in the route group and every event/storage server action, plus a forward restrictive-RLS migration. Treat it as operationally internal, not security-private, until that migration is applied and anonymous/non-admin/admin behavior is verified against Supabase.
- `/admin/requests` and `/admin/requests/[id]` are the private inbox and manual handoff surface. Every request read or mutation re-checks the same admin guard; handoff only stores `event_id` on `service_requests`, leaving event production as `draft → publish` and never copying the brief into `draft_config`.
- Public intake abuse control is distributed through the Supabase `consume_service_request_rate_limit` RPC. It stores only an HMAC fingerprint and bounded-window counters; its one-day retention is not a customer-data retention policy. Alerting aggregates rejection codes and status, never contact data, IPs, request text, or idempotency keys.

Out of scope for the invitation lifecycle: custom domains, Canva, multi-template, music, analytics, and payments. Public request intake is documented separately; full editor/admin auth and RLS hardening is a separate P1 prerequisite.

## Architecture

```
Supabase events table
  ├─ draft_config (jsonb)  ← Zustand store (editor) ← RHF panels
  │         │ publish: UPDATE SET published_config = draft_config
  │         ▼
  └─ published_config (jsonb) → app/[slug]/page.tsx (RSC) → InvitationRenderer (RSC) → sections
                                        ↕ same renderer
                              app/(admin)/admin/events/[id]/edit (Client, Zustand)
```

- **Single Zod source** (`lib/validation/invitation.ts`): `InvitationConfig` is `z.infer<typeof invitationSchema>`. Validated on client (RHF) and server (Server Action before `UPDATE`). No drift.
- **Template registry** (`templates/registry.ts`): each template declares `id`, `name`, `sections: SectionId[]`, `defaultConfig`, `renderOrder`. Adding a template = new entry + `templates/<id>/` folder. No DB change.
- **Shared renderer** (`invitations/renderer/InvitationRenderer.tsx`): zero queries; compiled into both the RSC graph and the editor preview. `getRenderer(id)` dispatches through each template's compose adapters — adding a section means appending to its `renderOrder` AND adding an adapter in `templates/<id>/compose.tsx`. Static sections render server-side; `Countdown`, guest greeting and RSVP islands hydrate `"use client"`.
- **Store** (`stores/editorStore.ts`): `create<EditorState>` with `event`, `draftConfig`, `isDirty`, `isSaving`, `updateSection(path, value)`, selectors per slice (e.g., `s => s.draftConfig.hero`). Explicit Save; `beforeunload` if `isDirty`.

## Flows

### 1. Create Event

`POST` (Server Action) → generate `slug` from `name` via `lib/slug.ts` (regex `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60, blocklist `admin|api|_next|favicon.ico|supabase` + UNIQUE check) → insert `draft_config = template.defaultConfig` → redirect to `/admin/events/[id]/edit`.

### 2. Edit → Preview → Save

Load `draft_config` into Zustand → panels (`useForm` + `watch` → `updateSection`) → `InvitationRenderer` preview re-renders on store change → Save → Server Action validates full Zod → `UPDATE draft_config` → `isDirty = false`. Draft edits never affect `published_config`.

### 3. Publish

Validate `publishableSchema` (requires `eventDate` + `hero.title` at minimum) → `UPDATE events SET published_config = draft_config, status='published', published_at=now() WHERE id=:id` (atomic, single statement) → public page reflects new state. Subsequent draft edits require re-publish.

### 4. Public View

`GET /{slug}` (RSC) → `getPublishedEventBySlug(slug)` (reads only `published_config`; returns `null` if `status !== 'published'`) → blocklist check → `notFound()` if missing/blocked/draft → `generateMetadata` from `published_config` → `InvitationRenderer` (RSC) + islands hydrate.

### 5. Gallery / Storage

Upload → `lib/storage/paths.ts` → `events/{eventId}/gallery/{uuid}.{ext}` or `.../hero/{uuid}.{ext}` in bucket `invitation-assets` (public read). Client validates 5 MB / image; max 12 images; DB stores URLs inside `draft_config.gallery`.

### 6. Request Handoff

`/admin/requests` → inspect `service_requests` → update status/add internal notes → associate an existing `events.id` when production begins → continue in `/admin/events/[id]/edit`. The handoff action does not create an event, mutate event configuration, or expose request data publicly.

## Types & Conventions

### Core Types

```ts
// lib/validation/invitation.ts (source of truth)
type InvitationConfig = z.infer<typeof invitationSchema> // hero, countdown, eventInfo, gallery, location, rsvp, footer, theme
type Event = { id: string; slug: string; name: string; type: string; template_id: TemplateId; status: 'draft'|'published'; draft_config: InvitationConfig; published_config: InvitationConfig | null; created_at: string; updated_at: string; published_at: string | null }
type TemplateId = 'basic-event-v1'
type TemplateDefinition = { id: TemplateId; name: string; sections: SectionId[]; defaultConfig: InvitationConfig; renderOrder: SectionId[] }
type SectionId = 'hero'|'countdown'|'eventInfo'|'gallery'|'location'|'rsvp'|'footer'
```

### Server Actions (`"use server"`)

- `createEvent(input)` → `{ id, slug }`
- `updateDraftConfig(eventId, draftConfig)` — validates Zod, writes only `draft_config`
- `publishEvent(eventId)` — validates `publishableSchema`, atomic `draft→published` copy
- `uploadGalleryImage(eventId, file)` — validates size/type, writes to Storage, returns URL to store in `draft_config`

All actions validate with the shared Zod schema; never trust client payload.

### Zustand Store (`stores/editorStore.ts`)

```ts
type EditorState = {
  event: Event | null
  draftConfig: InvitationConfig
  isDirty: boolean
  isSaving: boolean
  updateSection: <K extends keyof InvitationConfig>(key: K, value: InvitationConfig[K]) => void
  setDraftConfig: (config: InvitationConfig) => void
  save: () => Promise<void>
  publish: () => Promise<void>
}
```

Selectors must be shallow per Slice to avoid whole-editor re-renders on each keystroke.

### Routing

- `app/(admin)/admin/events/page.tsx` — list + create
- `app/(admin)/admin/events/[id]/edit/page.tsx` — editor (`"use client"`)
- `app/[slug]/page.tsx` — public (`RSC`, `generateMetadata`, `notFound()`)
- `lib/slug.ts` — `generateSlug(name)`, `isValidSlug(slug)`, `isBlockedSlug(slug)`, `blocklist`

### Storage Helpers (`lib/storage/*`)

- `lib/storage/paths.ts` — `galleryPath(eventId, uuid, ext)`, `heroPath(eventId, uuid, ext)`, `parseEventId(path)`
- `lib/storage/upload.ts` — client-side validation (12 / 5 MB), upload to `invitation-assets`, return public URL

## Validation Rules

- Slug: `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60 chars, blocklist, UNIQUE (tested).
- Publish requires: `eventDate` present and `hero.title` non-empty (publishable Zod refinement); UI disables Publish with tooltip if invalid.
- Gallery: ≤ 12 images, ≤ 5 MB each, image MIME only; enforced client + Storage policy.
- All `draft_config` writes validate against `invitationSchema`; publish validates against `publishableSchema` (superset).

## Testing Notes

- Contract tests for `basic-event-v1` defaultConfig ↔ Zod round-trip.
- Slug blocklist test fails if a new top-level route is added without updating `lib/slug.ts`.
- Publish atomicity: no `SELECT` + `UPDATE`; single `UPDATE ... SET published_config = draft_config`.
- E2E/integration suites (RLS matrix, publish flow, characterization) live in the repo root — see the main README "Testing" section.

## PR4 — Publish + Storage (completed)

- `publishEvent(eventId)` en `lib/actions/events.ts` — atomic `UPDATE SET published_config = draft_config, status='published', published_at=now()` tras validar `InvitationConfigSchema` + `publishableSchema` (`event.date && hero.title`). Retorna `PUBLISH_VALIDATION_FAILED` si falta.
- `uploadGalleryImage(eventId, FormData)` en `lib/actions/storage.ts` — valida 12/5 MB/MIME, genera `events/{id}/gallery/{uuid}.{ext}`, sube a bucket `invitation-assets`, retorna `{ path, publicUrl }`.
- `EditorClientWrapper` — botón `Publicar` wired a `publishEvent` (disabled si `!hasPublishableChanges`, loading `Publicando…`, toast éxito/error con código). Galería con `input file` + `uploadGalleryImage` + preview thumbnail + add/remove/reorder, limites defensivos cliente/servidor.
- Pública `app/[slug]/page.tsx` verifica que nunca lee `draft_config` — solo `published_config WHERE status='published'`.
- Tests `vitest` cubren `slug`, `invitation` Zod y `storage` paths/upload (ver `src/lib/**/*.test.ts`).
- Rollback: `drop table events` + `delete bucket invitation-assets` + `git revert` del merge commit; pública aislada permanece intacta si se revierte draft.

## Next Steps

- `sdd-verify` validará 14 pasos crear→publish→/[slug]→draft sin leak→404 + `pnpm build` verde.
- `sdd-archive` consolidará deltas en `openspec/specs`.
