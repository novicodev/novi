# Feature: Invitations

Domain for the Novi invitation production lifecycle: create → edit → publish (`draft` → `published`) → view `/{slug}`. Commercial requests are a separate intake domain and are handed off to this lifecycle manually. Since `event-onboarding`, the public wizard auto-creates the full project draft (`customer → order → project → event`, ADR-0007/ADR-0008) which Novi then reviews and corrects from the input side; the manual handoff flow remains for asesoría (`service_requests`).

**Status**: MVP `novi-mvp-invitaciones` — scaffolding pending. This document is the domain contract for `sdd-spec` / `sdd-design` / `sdd-tasks` / `sdd-apply`.

> **Related**: the admin **project workspace** (project brief, lifecycle, tasks, activity, assets) is a separate domain — see [`features/projects/README.md`](../projects/README.md) and ADR-0009. It does not replace this invitation lifecycle.

## Capabilities (from proposal)

| Capability | Description |
|---|---|
| `event-management` | `events` row: `id`, `slug` (unique + blocklist), `name`, `type`, `template_id`, `status` (`draft`/`published`), `draft_config`/`published_config` (jsonb), `created_at`/`updated_at`/`published_at`. Single shared Zod schema. |
| `invitation-template` | Typed registry `templates/registry.ts` (`Record<TemplateId, TemplateDefinition>`) + `basic-event-v1` (Hero, Countdown, EventInfo, Gallery, Location, RSVP, Footer) |
| `invitation-editor` | `/admin/events/[id]/edit` — schema-driven editor: tabs and field controls generated from the template's `definitions` (Zustand single store + live preview with the same `InvitationRenderer` + explicit Save + Publish). Bespoke gallery panel (Storage upload + reorder) survives as a declared bespoke slot. |
| `public-invitation` | `/[slug]` — RSC reading only `published_config`, `generateMetadata`, 404/blocklist, Supabase Storage assets. `?invitacion=<token>` carve-out: a valid token of a `published` event resolves the guest identity server-side (greeting + WhatsApp prefill); absent/invalid token renders identically; `?guest=` reactive island preserved. |
| `guest-rsvp` | RSVP trackable without a form: `guests` table keyed by `slug` (invitation-page context; no events FK — an external Astro app mints guests under its own slug without creating novi events), per-guest url-safe token, `cupos` seats per guest (default 1, 1–999), `treatment` salutation (a|d|fam|grupo, nullable — NULL = frontend infers), read-only anon RPC `get_guest_rsvp(p_token)` returning `(guest_name, slug, treatment)` (novi ⇄ Astro contract; publication is the caller's decision — novi gates `status='published'` on `/[slug]`), pure core `src/lib/guest-rsvp/` (injected `SupabaseClient`), admin guest management (bulk mint `nombre; campo; tratamiento` — separators `;` | `|` | tab | `, N` for cupos — with per-line errors, list + counts, copy link, status toggle), Edge Function `guest-admin` (secret-authed organizer API for the Astro site: mint/list/confirm by slug). No guest write surface. Event deletion leaves guest orphans (no FK cascade — accepted for MVP). |
| `event-onboarding` | Canonical declarative event-info capture: `EventFormDefinition` types + central registry (base + `boda` delta), versioned acyclic navigation graph (`start`, ordered edges, closed predicates), `getEventFormDefinition`, `filterFormDefinition` vs `packages.capabilities`, route evaluator, `EventFormAnswersSchema`, `events.form_answers` persistence (private, canonical), pure transforms `answersToEventColumns`/`answersToInvitationConfig`, RPC v2 + `createProjectDraft` v2 (backward-compatible). Form ≠ editor: the wizard writes ANSWERS, never `invitation_config` (ADR-0008). |
| `public-event-onboarding` | Multi-step guided wizard replacing the `ProjectForm` event fields: event-type cards (Boda/Cumpleaños/XV/Bautizo/Otro) + route-resolved screens + Revisar → Crear proyecto. Conceptual (unnumbered) navigation, real visited-node history, per-step RHF + Zustand draft-answer store (no new deps), non-applicable/unreachable fields hidden, branch changes clean discarded answers, final validation re-runs before creation. |

## Private-first boundary

- The public landing and request form capture intent only; they do not expose `/admin/events`, the editor, draft data, or internal request data.
- A `service_requests` record is not an `Event`. The team creates or associates an event only when production begins; the invitation lifecycle remains `draft → edit → save → publish`.
- The editor/admin gate is implemented with authenticated `admin` app-metadata checks in the route group and every event/storage server action, plus a forward restrictive-RLS migration. Treat it as operationally internal, not security-private, until that migration is applied and anonymous/non-admin/admin behavior is verified against Supabase.
- `/admin/requests` and `/admin/requests/[id]` are the private inbox and manual handoff surface. Every request read or mutation re-checks the same admin guard; handoff only stores `event_id` on `service_requests`, leaving event production as `draft → publish` and never copying the brief into `draft_config`.
- Public intake abuse control is distributed through the Supabase `consume_service_request_rate_limit` RPC. It stores only an HMAC fingerprint and bounded-window counters; its one-day retention is not a customer-data retention policy. Alerting aggregates rejection codes and status, never contact data, IPs, request text, or idempotency keys.

Out of scope for the invitation lifecycle: custom domains, Canva, multi-template, analytics, and payments. Music playback is in scope as a shared primitive (see below). Public request intake is documented separately; full editor/admin auth and RLS hardening is a separate P1 prerequisite.

## Architecture

```
Supabase events table
  ├─ draft_config (jsonb)  ← Zustand store (editor) ← generated panels (definitions.ts → buildEditorModel → DefinitionField)
  │         │ publish: UPDATE SET published_config = draft_config
  │         ▼
  └─ published_config (jsonb) → app/[slug]/page.tsx (RSC) → InvitationRenderer (RSC) → sections
                                        ↕ same renderer
                              app/(admin)/admin/events/[id]/edit (Client, Zustand)
```

**Onboarding pipeline (event-onboarding)** — answers are canonical, config is derived (ADR-0008):

```
Event Type → getEventFormDefinition(eventType) → capabilities(packageId) → filterFormDefinition → resolvePath(answers)
wizard (route-resolved screens; linear definitions retain Tipo de evento → Tu evento → Información → Revisar → Crear proyecto)
→ createProjectDraft v2 (validate EventFormAnswersSchema; honeypot + idempotencyKey at root; pure transform server-side)
→ events structured cols (A) + form_answers (B, canonical) + invitation_config (C, derived via updateSection merge)
→ RPC v2 → customer → order → project → event (transaction)
Admin (Slice 3): view form_answers + structured data → correct the INPUT → recalculate invitation_config (unidirectional)
```

The navigation graph is a closed, versioned DAG. Node and field IDs are stable and
namespaced; conditions use only normalized answers and the supported predicates
(`equals`, `in`, `all`, `any`). The evaluator is pure and deterministic: it returns
the reachable path and field IDs without mutating the store. The server resolves the
same graph again and never trusts a client-supplied `activePath`.

When a decisive answer changes, the wizard recomputes from `start`, uses visited-node
history for Back, and removes answers from the abandoned branch before submission.
Only fields that are both visible and reachable may be required or sent. Definitions
without edges preserve the existing linear behavior and anchors. `form_answers`
remains flat and canonical; route metadata, if later required for audit or resume, is
additive and must not turn `invitation_config` into an intake source.

`events` carries four blobs: `draft_config` (legacy admin editor), `invitation_config` (derived render projection, ADR-0008), `published_config` (gated public snapshot), `form_answers` (canonical client answers, never anon-readable).

- **Single Zod source** (`lib/validation/invitation.ts`): `InvitationConfig` is `z.infer<typeof InvitationConfigSchema>`. Validated in the editor (controlled inputs on the store) and on the server (Server Action before `UPDATE`). No drift. The root carries a blob-embedded `config_version` (`z.number().int().default(1)`; `CURRENT_CONFIG_VERSION` exported by the schema), and a pure forward-only migrator (`lib/validation/migrations/invitationConfig.ts`) runs at the 3 DB read boundaries (edit loader, `publishEvent`, `/[slug]` public read) — un-versioned blobs gain `config_version: 1` in memory, future-version blobs pass through untouched, and every successful save persists the version (blobs self-upgrade). See ADR-0006. The theme schema is **14 tokens** (`nullable().optional()` each): the 11 editorial tokens plus the additive typography trio `fontSerif`/`fontSans`/`fontScript` — config-driven per template, mapped to the `--invitation-font-*` wrapper slots and loaded at runtime from Google Fonts (OFL) via `FontLinks` (`display=swap`, non-blocking).
- **Template registry** (`templates/registry.ts`): each template declares `id`, `name`, `sections: SectionId[]`, `defaultConfig`, `renderOrder`, and `definitions` — a data-only editor surface (`src/templates/<id>/definitions.ts`, types in `src/lib/editor/definitions.ts`) declaring every editor-editable field: control enum (`text|textarea|color|date|time|toggle|image|select`), Spanish labels (e2e compatibility contract), `nullable` commit semantics, `fallbackKey` cross-field defaults, and a `bespoke` panel slot for galleries. `select` is machinery-only today (enum + `CONTROL_BEHAVIOR` + render + tests — zero field instances; per-section variants are a follow-up). A completeness test (`src/templates/definitions.test.ts`) fails `pnpm test` when a schema leaf lacks a definition or explicit exemption, or a definition names a dead key. Adding a template = new entry + `templates/<id>/` folder (incl. `definitions.ts`) + a pre-rows CHECK migration updating `events_template_check` (drop/add + rollback notes) + scoped test-guard syncs — zero editor/renderer-logic edits.
- **Shared renderer** (`invitations/renderer/InvitationRenderer.tsx`): zero queries; compiled into both the RSC graph and the editor preview. `getRenderer(id)` dispatches through each template's compose adapters — adding a section means appending to its `renderOrder` AND adding an adapter in `templates/<id>/compose.tsx`. Static sections render server-side; `Countdown`, guest greeting and RSVP islands hydrate `"use client"`.
- **Shared invitation primitives** (`invitations/shared/{components,utils}`): behavior-only components decoupled from template design (design injected via `variant`/`className`) — `Countdown`, `MapEmbed`, `WhatsAppRSVP`, `ImageGallery`, `GuestGreeting`, plus `MusicPlayer` (client, floating button + audio loop, renders only when `musicUrl` set, interaction-gated), `InviteBlock` (familia → nombres → CTA) and `DetailsCards` (pares `detalle; valor`) with their pure helpers (`musicUrlPresent`, `inviteSegments`, `parseDetailPairs`), and the trio font loader `FontLinks`. Template-scoped CSS utilities `inv-name-shine`/`inv-float-arrow` live under `.template-*` in `globals.css` (hexless, prefixed keyframes, reduced-motion aware — second declared meaning of the `inv-*` prefix after the `.landing` showcase).
- **Store** (`stores/editorStore.ts`): `create<EditorState>` with `event`, `draftConfig`, `isDirty`, `isSaving`, `updateSection(path, value)`, `updateRootValue(key, value)` (bare root scalars — `musicUrl`), selectors per slice (e.g., `s => s.draftConfig.hero`). Explicit Save; `beforeunload` if `isDirty`.

### Authoring template definitions (schema-driven editor)

The editor has ZERO hand-written field JSX: every tab and control is generated from `src/templates/<id>/definitions.ts` (types in `src/lib/editor/definitions.ts`, generation in `src/lib/editor/generateEditorModel.ts`). Rules for new/changed definitions:

- **Controls** — `control` ∈ `text | textarea | color | date | time | toggle | image | select` (`image` renders as a URL text input; Storage upload lives in the gallery panel). `time` exists for hora inputs (`event.time`); `select` renders as a string-enum dropdown (`options: {label, value}[]`) — machinery-only today, zero field instances.
- **Panels** — a `ComponentDefinition` is either `panel: { kind: "fields", fields: [...] }` or `panel: { kind: "bespoke", bespokeId: "gallery" }`. Bespoke is the ONLY exception to generated fields (gallery: Storage upload + add-via-URL + reorder + limit-12) and resolves through `BESPOKE_PANELS` in `EditorClientWrapper.tsx` — a bespoke id without a registered panel renders nothing, and the definitions completeness test cross-checks both directions.
- **Tabs** — group by `tab: { id, label }`; tab order and labels are the first-appearance order across definitions (template authors reorder/rename by editing data only — zero editor edits).
- **Null coercion** — `nullable: true` means clearing the input stores `null` (`"" → null`), matching the schema's `nullable().optional()` leaves and keeping the JSON-deep-equal `isDirty` sound. Non-nullable fields (`event.name`, `hero.title` — schema defaults `""`) commit the raw string. The `nullable` flag is pinned against `InvitationConfigSchema` `isNullable()` by test.
- **Fallback display** — `fallbackKey` is a display-only cross-field default: the field shows the referenced config value while its own is null (`countdown.targetDate` ← `event.date`). It never writes.
- **Dead surfaces** — a schema leaf without a definition must be declared in the completeness test's `EXEMPTIONS` with a reason. `musicUrl` uses the per-template dual-layer pin: a template whose `renderOrder` includes the consuming section (`editorial-calida-v1` with `music`) MUST define it; basic/elegante declare the per-template exemption "not consumed by this template's renderOrder". `gallery`/`footer`/identity leaves are exempted likewise. A control type without field instances (`select` in Opción A) does NOT violate dead-surface — the guard checks field key paths, not unused types. Exemption growth fails `pnpm test`.
- **Spanish labels are the e2e compatibility contract — do not reword.** `Fecha`, `Título`, the tab named exactly `Hero`, the `Guardar`/`Publicar` buttons, the `editor-shell`/`toast-message` testids, and the `theme.fontFamily` placeholder `"Georgia, serif"` are asserted by the e2e suite; renaming any of them breaks the editor contract, not just copy.

## Flows

### 1. Create Event

`POST` (Server Action) → generate `slug` from `name` via `lib/slug.ts` (regex `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60, blocklist `admin|api|_next|favicon.ico|supabase` + UNIQUE check) → insert `draft_config = template.defaultConfig` (legacy direct) **o** vía flujo vigente `qualified → converted → /start/:token` / creación directa de proyecto (`customer → order → project → event` con `project_id` + `project_onboarding_access`, ver ADR-0011) → redirect a `/admin/events/[id]/edit` (sub-recurso de proyecto; lista `/admin/events` redirige a `/admin/projects`).

### 2. Edit → Preview → Save

Load `draft_config` through the migrator + Zod (`migrateConfig` → `safeParse`) into Zustand → generated panels (`definitions.ts` → `buildEditorModel` → `DefinitionField` controlled inputs → `updateSection`) → `InvitationRenderer` preview re-renders on store change → Save → Server Action validates full Zod (strict boundary: ALL issues with field paths returned, nothing written on failure) → `UPDATE draft_config` → `isDirty = false`. Draft edits never affect `published_config`. If the stored draft fails migration+parse, the editor shows an explicit invalid-config panel (`config-invalid`) — the stored blob is never silently replaced with `defaultConfig`.

### 3. Publish

Validate `publishableSchema` (requires `eventDate` + `hero.title` at minimum) → `UPDATE events SET published_config = draft_config, status='published', published_at=now() WHERE id=:id` (atomic, single statement) → public page reflects new state. Subsequent draft edits require re-publish.

### 4. Public View

`GET /{slug}` (RSC) → reads only `published_config` where `status='published'` → blocklist check → `notFound()` if missing/blocked/draft → `migrateConfig` + permissive Zod parse (a stray key is stripped and the page renders; `notFound()` only on a hard-invalid blob; `generateMetadata` stays migrator-free and failure-tolerant) → `InvitationRenderer` (RSC) + islands hydrate.

### 5. Gallery / Storage

Upload → `lib/storage/paths.ts` → `events/{eventId}/gallery/{uuid}.{ext}` or `.../hero/{uuid}.{ext}` in bucket `invitation-assets` (public read). Client validates 5 MB / image; max 12 images; DB stores URLs inside `draft_config.gallery`.

### 6. Request Handoff

`/admin/requests` → inspect `service_requests` → update status/add internal notes → associate an existing `events.id` when production begins → continue in `/admin/events/[id]/edit`. The handoff action does not create an event, mutate event configuration, or expose request data publicly.

### 7. Guest RSVP (manual, no form)

The host records each guest's status manually; a personalized link identifies the guest server-side:

1. **Mint** — `/admin/events/[id]/guests` → textarea `nombre; campo; tratamiento` per line (`createGuests`); separator priority is `;` (preferred) · `|` (compat) · tab (spreadsheet pastes) · `,` only when the text after it is a pure integer (cupos) — any other comma stays in the name. The optional field is an email, a phone, or **cupos** (bare integer 1–999, default 1); the optional third segment is the **treatment** (`a|d|fam|grupo`, case-insensitive, stored lowercase). The event's slug is resolved first and becomes each guest's `slug`; valid lines insert with `status='pending'` + a fresh url-safe token; invalid lines report a per-row error without aborting the batch.
2. **Copy link** — each row shows a button that copies `<site>/<slug>?invitacion=<token>` (`buildRsvpLink`, site URL from `NEXT_PUBLIC_SITE_URL`, fallback `http://localhost:3000`).
3. **Guest opens it** — `/[slug]` RSC resolves the token server-side via `getGuestByToken` (anon RPC) and prefills greeting + WhatsApp; absent/invalid token renders identically (see `public-invitation`).
4. **Toggle** — per-row select `pending|confirmed|declined` (`updateGuestStatus`); counts refresh after each change.
5. **Confirm** — guest taps WhatsApp to the organizer (out-of-band); the host toggles the status.

**Shared RPC contract (novi ⇄ Astro)** — `get_guest_rsvp(p_token)` is `SECURITY DEFINER` (`set search_path = public`), reads `guests` by token and returns `(guest_name, slug)` — no `events` join, no published filter (publication is the caller's decision; novi's `/[slug]` page gates `status='published'` itself); `revoke execute from public, authenticated` + `grant execute to anon`. A future Astro app calls the same RPC with its own Supabase client and mints guests under its own slug context (migrations `20260825000003`/`00004`). **Guard CHAR-002**: the `guests` table has an explicit `REVOKE SELECT ON guests FROM anon` (auto-expose trap for `auto_expose_new_tables=true`) — pinned by the integration test asserting anon `select(*)` → 42501. See `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md`.

**Núcleo puro** — `src/lib/guest-rsvp/` (types, Zod schemas with `cupos` + `treatment`, `generateToken`/`validateToken`, `parseGuestLines` with `nombre; campo; tratamiento`, `getGuestByToken`, `buildRsvpLink`) has zero React/Next/`@/lib/supabase/*` imports; the `SupabaseClient` is injected by the caller.

**Edge Function `guest-admin` (Astro organizer)** — `supabase/functions/guest-admin/` is a self-contained Deno function for the external Astro site (static, no SSR): auth via `x-admin-secret` header (`ADMIN_SECRET` env), service role (bypasses RLS intentionally — the anon surface still only has `get_guest_rsvp`), single POST endpoint with `action` in the body: `list {slug}` / `mint {slug, lines}` / `set_status {id, status}`. `mint` parses `nombre; campo; tratamiento` (treatment `a|d|fam|grupo`) and `list` returns `treatment` for the Astro salutation. The parse + token logic is copied self-contained into `parse.ts`/`token.ts` (Deno-free, vitest-covered at `tests/guest-admin-parse.test.ts`). Deploy: `supabase functions deploy guest-admin --no-verify-jwt`; set `ADMIN_SECRET` via `supabase secrets set`. See `supabase/functions/guest-admin/README.md`.

### 8. Public Event-Info Wizard (event-onboarding)

Canonical guided capture replacing the event fields of `ProjectForm`; `RequestForm` (asesoría) is frozen and untouched.

1. **Navigation is conceptual, not numbered**: Tipo de evento → Tu evento → Información → Revisar → Crear proyecto. No internal "Paso 1/2/4" labels appear in the UX (copy contract).
2. **Definitions** — the visible fields come from the declarative registry: `getEventFormDefinition(eventType)` (base + per-type deltas, e.g. `boda`) → `filterFormDefinition(def, capabilities(packageId))`; non-applicable fields disappear per definition and package capabilities. The template is chosen inside the wizard; the form itself is template-agnostic.
3. **State** — RHF per step + a Zustand draft-answer store (pattern `editorStore`); back navigation never loses data; honeypot + `idempotencyKey` live at the form root; email is captured in step 1 so it feeds the rate-limit fingerprint.
4. **Submit** — the full answers tree is validated against `EventFormAnswersSchema` (final validation re-runs) and sent to `createProjectDraft` v2: honeypot → rate-limit → guards → pure server-side transform (`answersToEventColumns` → structured `events` columns; `answersToInvitationConfig` → merge over `template.defaultConfig` with `updateSection` semantics) → strict `InvitationConfigSchema.safeParse` boundary → RPC v2 → transaction `customer → order → project → event`.
5. **Persistence** — `events.form_answers` stores the canonical raw answers (private, never anon-readable); `invitation_config` is the derived projection; `published_config` remains the gated public snapshot.

6. **Branching** — `resolvePath` evaluates the registered versioned DAG after type,
   supersede, and capability filtering. The review summary shows only the effective
   route. A changed decision invalidates the abandoned branch, while the server
   re-resolves reachability before RPC and rejects unreachable answers. The linear
   definition remains the compatibility fallback.

### 9. Admin Correction of Project Events (Slice 3)

The admin completes/corrects a project event from the INPUT side — unidirectional and deterministic (ADR-0008):

1. **View** — the admin surface for a project event shows the original answers (`form_answers`), the derived `invitation_config`, and the structured celebration columns; template resolves via `projects.template_id → templates.definition_ref` (join — fixes the current default `basic-event-v1` blind spot for project events).
2. **Correct** — edits update `form_answers` / structured data, then `invitation_config` is RECALCULATED through the same pure transform. Never edit both blobs manually (that recreates two sources of truth / a second editor).
3. **Publish** — unchanged: derived config → `published_config` → `/[slug]`. Backward-compat: pre-onboarding drafts without `form_answers` degrade gracefully (answers absent → show config).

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
- `updateDraftConfig(eventId, draftConfig)` — strict editor save boundary: validates Zod and on failure returns ALL issues as structured `{ path, message }[]` with NO DB write; writes only `draft_config` on success
- `publishEvent(eventId)` — migrates the stored draft (`migrateConfig`), validates `publishableSchema`, atomic `draft→published` copy (permissive single-message `PUBLISH_VALIDATION_FAILED` on invalid)
- `uploadGalleryImage(eventId, file)` — validates size/type, writes to Storage, returns URL to store in `draft_config`
- `createGuests(eventId, rawLines)` (admin) — resolve event slug → bulk-mint `nombre; campo; tratamiento` (separators `;`/`|`/tab/`, N`; email/teléfono/cupos; treatment a|d|fam|grupo) with per-line errors, `status='pending'`, guests keyed by `slug` with `cupos` + `treatment`
- `listGuests(eventId)` (admin) — guests by `slug = event.slug` + per-status counts + slug (for `buildRsvpLink`), includes `cupos` + `treatment`
- `updateGuestStatus(guestId, status)` (admin) — toggle `pending|confirmed|declined` by guestId

All actions validate with the shared Zod schema; never trust client payload. Admin actions use `ActionResult<T>` + `getAuthorizedClient()` (admin RLS policy) — never the anon RPC.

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

- `app/(admin)/admin/page.tsx` — Dashboard (redirect tras login; KPIs y próximos pasos)
- `app/(admin)/admin/events/page.tsx` — redirect → `/admin/projects` (lista legacy)
- `app/(admin)/admin/events/[id]/edit/page.tsx` — editor (`"use client"`, sub-recurso de proyecto)
- `app/(admin)/admin/events/[id]/guests/page.tsx` — guest management (mint, list + counts, copy link, toggle)
- `app/start/[token]/page.tsx` — onboarding privado (wizard por token, `form_answers` → `invitation_config` derivado)
- `app/[slug]/page.tsx` — public (`RSC`, `generateMetadata`, `notFound()`; `?invitacion=` carve-out)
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
