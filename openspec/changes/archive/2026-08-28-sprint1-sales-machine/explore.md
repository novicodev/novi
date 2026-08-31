# Exploration: Sprint 1 — Sales/Production Machine

> **Phase**: `sdd-explore` (READ-ONLY). Artifact for later proposal + design.
> **Scope of change (not implemented here)**: customer selects a **package** → completes their **data** via a form → automatically generates a **production-ready project**. No payments/checkout this sprint.
> Entities to design later: `customers`, `packages`, `orders`, `projects`, `events`.

---

## 1. Architecture

### 1.1 App structure (App Router, RSC + client islands)
```
src/app/
  layout.tsx                       # root layout
  page.tsx                        # PUBLIC landing (editorial, static RSC) — sales surface candidate
  [slug]/page.tsx                 # PUBLIC rendered invitation (RSC) — reads ONLY published_config
  login/page.tsx + LoginForm.tsx # admin auth (app_metadata role = 'admin')
  request/page.tsx + RequestForm.tsx  # PUBLIC intake form -> service_requests (NOT an event yet)
  (admin)/admin/
    layout.tsx, page.tsx
    events/page.tsx               # list of events
    events/[id]/edit/...          # editor (EditorClientWrapper + DefinitionField + GalleryPanel)
    events/[id]/guests/...        # guest list + RSVP minting
    requests/page.tsx + [id]/...  # service_request triage (admin-only, private)
```
- **Public surfaces** (`/`, `/[slug]`, `/request`) are server components that do DB reads with the anon/client Supabase client.
- **Admin surfaces** (`/admin/**`) use `getAuthorizedClient()` (server) which requires `auth.jwt() -> app_metadata -> role = 'admin'`.
- **Client islands** (carry `"use client"`): editor (`EditorClientWrapper`, `DefinitionField`), `RequestForm`, `CreateEventButton`, and the invitation **renderer islands** (`Countdown`, `MusicPlayer`, `WhatsAppRSVP`, `GuestGreeting`, `ImageGallery`, `Reveal`, `FontLinks` under `src/invitations/shared/components`; plus `src/components/invitations/sections/*`).
- **Boundary rule (CHAR-002 / ADR-0004)**: draft data is never served to anon. `getAuthorizedClient()` gate precedes any draft fetch in the editor; `/[slug]` reads only `published_config` where `status='published'`.

### 1.2 Data → render flow (rendered invitation)
`src/app/[slug]/page.tsx`:
1. `isBlockedSlug(slug)` first (returns 404 if reserved).
2. `createClient()` (anon+ cookie) → `select id, slug, status, published_config, template from events where slug=? and status='published'` (line 82-87).
3. `migrateConfig(draft_config/published_config)` then `InvitationConfigSchema.safeParse` (permissive — stray keys stripped, only hard-invalid 404s) (line 102-106).
4. `getRenderer(templateId)` → factory `RENDERERS[templateId]` (line 110). Unknown template ⇒ 404 (no fallback).
5. Optional `?invitacion=<token>` → `getGuestByToken` + `resolveIdentityName` → `identityName` string forwarded to renderer (lines 130-143).
6. `<Renderer config={parsed.data} identityName={identityName} />`.

### 1.3 Supabase access layers
- **Client (browser)**: `src/lib/supabase/client.ts` (`createClient` from `@supabase/ssr`).
- **Server (RSC/Server Actions)**: `src/lib/supabase/server.ts` — exports `createClient()` (anon-capable, for public reads) and `createServiceRoleClient()` (service role, used by `submitServiceRequest` for idempotency/rate-limit writes).
- **Authorized (admin)**: `src/lib/auth/authorization.ts` — `getAuthorizedClient()` returns null unless JWT carries `role='admin'`. Used by all `src/lib/actions/events.ts` and `service-request-admin.ts` mutations.
- **RLS**: events table currently has a **permissive `for all using(true)` MVP policy** (`supabase/migrations/20260820000001_create_events.sql` lines 63-68). A commented owner-only policy exists (lines 70-75). Guests table RLS is admin-only + anon fully revoked (`20260825000001_create_guests.sql`). Service_requests anon insert is tightly scoped; anon select/update/delete revoked.
- **Storage**: bucket `invitation-assets` (public read, permissive write in MVP) — `lib/storage/upload.ts` + `lib/storage/paths.ts`.

---

## 2. Template / component-definition layer (deep dive)

### 2.1 End-to-end trace
| Layer | File(s) | Role |
|---|---|---|
| **Control vocabulary** | `src/lib/editor/controls.ts` (`CONTROL_BEHAVIOR`), `src/lib/editor/definitions.ts` (`CONTROL_TYPES`) | Data-only runtime control types (text/textarea/color/date/time/toggle/image/**select**). `CONTROL_BEHAVIOR` maps each to `{inputType, resolve, commit}` pure functions. `select` is **machinery-only — zero field instances** (lines 46-48). |
| **Field/section defs** | `src/lib/editor/definitions.ts` (`FieldDefinition`, `ComponentDefinition`, `FieldPath`, `RootScalarPath`) | `FieldPath = SectionObjectKey + '.' + key` (one-level dot paths into `InvitationConfig`). Top-level scalars excluded **except** `RootScalarPath = "musicUrl"`. |
| **Value semantics** | `src/lib/editor/fieldValues.ts` (`readAtPath`, `resolveFieldValue`, `commitFieldValue`, `resolveSelectOptions`) | Pure, DOM-free. `readAtPath` has the **bare-key branch** (`if (dot < 0) return config[path]` — line 22) used for `musicUrl`. `musicUrl` root-scalar path gap noted (no `updateSection` path — uses `updateRootValue`). |
| **Root config type** | `src/lib/validation/invitation.ts` (`InvitationConfig`, `InvitationConfigSchema`, `CURRENT_CONFIG_VERSION`, `publishableSchema`) | Single source of truth for `draft_config`/`published_config`. Blob-embedded `config_version` (ADR-0006). Publishable requires `event.date` + `hero.title`. |
| **Editor store (client)** | `src/stores/editorStore.ts` | Zustand. `initialize(event, config)`, `updateSection(section, partial)` (shallow-merge object sections; replaces arrays), `updateRootValue(key, value)` (root scalars like `musicUrl`), `setGallery`, `markSaved`, `isDirty`/`hasPublishableChanges`. Carries `EditorEventMeta {id, slug, template}`. |
| **Template definitions (data)** | `src/templates/<id>/definitions.ts` (e.g. `editorial-calida-v1/definitions.ts`) | Array of `ComponentDefinition<SectionId>[]` — the editor-editable surface, pure data, consumed generically by the editor (no template-id literals). |
| **Template registry (data-only)** | `src/templates/registry.ts` (`templateRegistry`, `TemplateId`, `TemplateCompose`, `getTemplate`, `isValidTemplateId`) | String-keyed, NOT a DB table. Entries carry labels/renderOrder/defaultConfig/theme/definitions — never components. Composition lives in compose.tsx. |
| **Composition (RSC)** | `src/templates/<id>/compose.tsx` (e.g. `editorialCalidaV1Compose`) | `adapters: Record<SectionId, (ctx) => ReactNode>` + `wrap(children, config)`. Injects `themeVars(...)` onto wrapper root. |
| **Renderer Factory (RSC + Islands)** | `src/invitations/renderer/InvitationRenderer.tsx` | The **only** importer of compose modules (ADR-0002 rule 2). `getRenderer(templateId)` → `RENDERERS[templateId]` built once at module scope. Iterates `entry.renderOrder` through adapters, applies `wrap()`. Returns `null` for unknown ⇒ 404. |
| **Theming** | `src/templates/themeVars.ts` (`themeVars`, `EDITORIAL_THEME_VARS`, `firstNonNullish`) | Pure token→CSS-custom-property mapper with preference chains + cycle guard. Editorial maps fonts into `--invitation-font-*` slots (font-cycle rule). |

### 2.2 How a template is instantiated into a concrete invitation/project
- `src/lib/actions/events.ts` → `createEvent(input)` (Server Action): validates `CreateEventInputSchema` (`name`, optional `slug`, `type`, `template`), auto-`generateSlug(name)` if no slug, checks `isBlockedSlug`, merges `getTemplate(template).defaultConfig` with event identity, parses via `InvitationConfigSchema`, then `insert` into `events` (`status='draft'`, `draft_config=...`). **UNIQUE slug violation (23505) ⇒ `SLUG_TAKEN`** — no automatic suffix (manual retry by caller).
- `updateDraftConfig(eventId, config)` — strict multi-issue validation, writes `draft_config`.
- `publishEvent(eventId)` — atomic `published_config = draft_config`, `status='published'`, `published_at=now()`.
- Triggered today only from **admin** (`CreateEventButton.tsx` client island imports `templateRegistry`; admin edit page). **No public/customer self-serve instantiation exists.**

### 2.3 Slug generation + collision
- `src/lib/slug.ts`: `generateSlug(input)` (lowercase, strip diacritics, non-alnum→`-`, fallback `"evento"`), `isValidSlug`, `validateSlug` (format/length/blocklist), `isBlockedSlug` (static `BLOCKED_SLUGS` list incl. admin/login/events/api/supabase/…).
- **Collision handling**: NONE automated. `createEvent` returns `SLUG_TAKEN`; the caller must pick another. For auto-generated projects we will need a suffix strategy (e.g. `-2`) — see open questions.

### 2.4 Identity / personalization (current)
- `src/lib/guest-rsvp/get-guest-by-token.ts`: `getGuestByToken(client, token)` calls anon RPC `get_guest_rsvp(p_token)` → `GuestRsvpRow { guest_name, slug, treatment }`. `resolveIdentityName(result, pageSlug)` returns **only the `name`** (string|null) when `slug === pageSlug`.
- `GuestIdentity` type (`src/lib/guest-rsvp/types.ts`) **does** carry `treatment`, and the RPC row carries `treatment` — but `resolveIdentityName` **drops it**; the renderer forwards `identityName: string` only (compose adapters `intro`/`rsvp` consume `identityName` string). So treatment is fetched but never rendered. **`cupos` is NOT in `GuestRsvpRow` at all** — no retrieval path exists.
- `editorial-calida-v1/index.ts` sets `supportsGuestIdentity: true`; the `/[slug]` gate only calls the RPC for templates with that flag.
- **Confirmed gap (salame gap)**: `GuestIdentity.treatment`/`cupos` are not surfaced to render. `cupos` has no DB→RPC→render path whatsoever.

> **Correction to the brief**: the brief stated "renderOrder editorial iteration (7 SectionIds)". Actual `editorial-calida-v1/config.ts` `renderOrder` = **8** SectionIds: `hero, intro, reserve, location, rsvp, photoShare, music, footer`. basic-elegante = 6 (`hero, countdown, gallery, location, rsvp, footer`); editorial = 8. The real invariant (ADR-0002): `Object.keys(adapters) deep-equals renderOrder` (enforced by test).

---

## 3. Existing Supabase schema

Enumerated from `supabase/migrations/*.sql` (18 migrations) + `openspec/specs/**`. Confirmed via migrations (authoritative over MCP snapshot). Storage: `invitation-assets` (public) bucket.

### 3.1 `public.events` (`20260820000001_create_events.sql`)
| column | type | notes |
|---|---|---|
| `id` | uuid pk default gen_random_uuid() | |
| `slug` | text unique, CHECK regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, 3-60 | blocklist enforced in app |
| `name` | text not null (1-100) | |
| `type` | text not null default `'event'` (1-50) | generic "event" only today |
| `template` | text not null default `'basic-event-v1'`, CHECK `in ('basic-event-v1','editorial-calida-v1','elegante-v1')` | registry key, **NOT a FK** |
| `status` | text not null default `'draft'`, CHECK `in ('draft','published')` | |
| `draft_config` | jsonb not null default `'{}'` | validated by `InvitationConfigSchema` in actions |
| `published_config` | jsonb null | only this is read by `/[slug]` |
| `created_at` / `updated_at` | timestamptz | `trg_events_updated_at` |
| `published_at` | timestamptz null | |

RLS: permissive `for all using(true)` (MVP) — **owner-only policy commented out, inactive**.
**This table conflates two concepts**: the *celebration* (event.name/date/time/location/type) AND the *produced invitation instance* (draft/published_config, template, slug). For Sprint 1 this is the crux of the project/event modeling question.

### 3.2 `public.service_requests` (`20260823000001_create_service_requests.sql`)
Intake, **deliberately separate from production** (ADR-0004). Columns: `id`, `public_ref` (`sol-<hex12>`), `idempotency_hash` (unique, 64-char), `status` (`new|contacted|qualified|in-production|delivered|rejected`), `contact_name`, `contact_channel` (`whatsapp|email`), `contact_value`, `event_type` (`boda|xv|cumpleanos|otro`), `event_date` (date null), `message` (≤500), `consent_at`, `source` (default `'landing'`), `internal_notes`, **`event_id` uuid REFERENCES events(id) ON DELETE SET NULL** (null today — manual association only), `created_at/updated_at`.
RLS: anon insert tightly scoped (`status='new'`, `internal_notes is null`, `event_id is null`, `source='landing'`); anon select/update/delete revoked. **No automatic conversion to an event** — `associateServiceRequestEvent` only links an *existing* event id (manual admin step, `service-request-admin.ts` line 48-51).

### 3.3 `public.guests` (`20260825000001_create_guests.sql` + cupos/treatment amendments)
`id`, `event_id` FK→events ON DELETE CASCADE, `token` unique (24-64), `name`, `email` null, `phone` null, `status` (`pending|confirmed|declined`), `cupos` integer NOT NULL DEFAULT 1 (1-999) (`…00005`), `treatment` text CHECK `in ('a','d','fam','grupo')` null (`…00006`), `created_at/updated_at`. RLS: anon fully revoked; `authenticated` granted only so the admin policy (`app_metadata.role='admin'`) can filter. RPC `get_guest_rsvp(p_token)` (anon, read-only) returns `guest_name, slug, treatment`.

### 3.4 Absent (needed for Sprint 1)
- **`customers`** — no table. Only `contact_*` fields live on `service_requests`. No customer identity/auth.
- **`packages`** — no table. No package catalog, no package→template mapping.
- **`orders`** — no table. No order linking customer+package+project.
- **`projects`** — no table. The "production-ready project" would currently be an `events` row; no distinct project entity.
- **Customer auth** — only admin auth exists (`app_metadata.role='admin'`). No customer login/session.

### 3.5 RLS matrix summary
- `events`: MVP permissive-all (insecure baseline, flagged for lockdown when owner model lands).
- `guests`: admin-only + anon fully revoked (PII protection, CHAR-002 lesson).
- `service_requests`: anon insert-only (validated), all other anon ops revoked.
- Storage `invitation-assets`: public read, permissive write (MVP).
- **Prepared owner-only policies exist but are commented** (`events` line 70-75) — they require an `owner uuid` column that does not exist yet.

---

## 4. Reusable parts for Sprint 1

### 4.1 Reuse as-is
- **Renderer Factory + compose + themeVars** (`InvitationRenderer.tsx`, `templates/*/compose.tsx`, `themeVars.ts`) — render any generated project with zero new render logic (just register a template). ✅
- **Editor machinery** (`CONTROL_TYPES`/`CONTROL_BEHAVIOR`, `definitions.ts`, `fieldValues.ts`, `editorStore.ts`) — the "data form" step can be built on the same definitions-driven surface; a customer-facing form can write `draft_config` the same way the editor does. ✅
- **`InvitationConfig` + `InvitationConfigSchema` + migrator** (`lib/validation/invitation.ts`, `lib/validation/migrations/invitationConfig.ts`) — the canonical config blob for any generated project. ✅
- **Slug utilities** (`lib/slug.ts`) — generate/validate/blocklist. Needs a collision-suffix extension. ⚠️
- **Storage upload** (`lib/storage/upload.ts`, `lib/storage/paths.ts`) + `invitation-assets` bucket — customer asset uploads. ✅ (RLS write is permissive today — tighten per owner before customer writes.)
- **Intake pattern** (`lib/actions/service-requests.ts` — idempotency hash, rate-limit, honeypot, `submitServiceRequest`, RPC `get_guest_rsvp`) — strong template for the order form (private-first, ADR-0004). ✅
- **RHF + zod validation patterns** (`lib/validation/event.ts` `CreateEventInputSchema`, `TemplateIdSchema`; `lib/validation/service-request.ts`) — reuse for package selection + customer data form. ✅
- **Admin authorized client + auth** (`lib/auth/authorization.ts`, `login.ts`) — for any back-office order/project management. ✅ (admin-only today.)
- **Guest identity resolution** (`get-guest-by-token.ts`, `resolveIdentityName`) — reuse for personalized render of generated projects. ✅ (treatment/cupos surfacing still a gap.)

### 4.2 Defined but NOT consumed (latent reuse)
- **`InviteBlock`** (`src/invitations/shared/components/InviteBlock.tsx`) and **`DetailsCards`** (`src/invitations/shared/components/DetailsCards.tsx`) — behavior-only shells (invite hierarchy / "detail; value" cards). They are imported **only** by their pure util tests (`invite.ts`, `details.ts`) — **no template compose consumes them**. Candidates for the package/order confirmation or project summary UI. ⚠️
- **`astro-pattern-system` deliverables** (typography tokens + 3 shared sections + select control) — live in specs/components; `select` control machinery exists but is unused.

### 4.3 Gaps (must be built)
- No `customers`, `packages`, `orders`, `projects` tables.
- No automatic slug collision-suffix.
- No customer auth/session (admin-only auth exists).
- No package→template mapping.
- `treatment`/`cupos` not surfaced in render (salame gap; `cupos` has no retrieval path).
- `events` RLS is permissive; owner model (`owner uuid` column + policy) not enabled.
- "Event" (celebration) vs "project" (produced invitation) are conflated in `events`.
- `salame-port` concept referenced in the brief was **NOT found anywhere** in `src/`, `docs/`, or `openspec/` (no directory, no references). Only the `astro-pattern-system` change is active. Treat salame-port as not-yet-created. ⚠️

---

## 5. Concept mapping — package → form → customer → order → project → event

### 5.1 Proposed mapping onto the existing model
| Sprint-1 concept | Maps to existing | Notes |
|---|---|---|
| **package** | new `packages` table (+ optionally a `package_templates` mapping) | A package = offering tier. Selects/implies a `template` (registry key) and possibly included sections/assets. Today `template` is chosen only in admin `createEvent`. |
| **form (customer data)** | writes an `InvitationConfig` (`draft_config`) | Reuse the editor/definitions surface. The customer fills event identity + sections. Could be the existing editor or a simplified public form. |
| **customer** | new `customers` table | Holds contact info (name/channel/value from today's `service_requests`). Optionally a Supabase Auth user (open question). |
| **order** | new `orders` table | Links `customer` + `package` + the produced `project`(s). Captures price/tier (no charge this sprint). May subsume/expand `service_requests`. |
| **project** | ≈ an `events` row (production-ready invitation) | The "automatically generated production-ready project" is effectively an `events` instance with `published_config` set (or a `projects` table that owns `events`). Need to decide 1:1 vs 1:N. |
| **event** | the `event.*` fields of `InvitationConfig` / `events.type` | The real-world celebration (wedding/birthday). Currently conflated with the invitation instance inside `events`. |

### 5.2 How the flow would reuse today's machinery
`package select` (landing/request UI) → `form` (RHF+zod, writes `InvitationConfig` via the same `updateSection`/`updateRootValue` semantics) → on submit, a Server Action creates `customer` + `order` + `project`(event) **atomically**, reusing `createEvent`'s slug+config+insert logic and the private-first intake safeguards from `submitServiceRequest` (idempotency, rate-limit, honeypot). The project renders through the **unchanged** Renderer Factory. Guests/personalization reuse `guest-rsvp`.

### 5.3 Key open modeling questions (for proposal/design)
See the consolidated list in §6.

---

## 6. Gaps & open questions

### Gaps (what does NOT exist yet)
1. **No `customers`, `packages`, `orders`, `projects` tables** — all four must be designed/migrated.
2. **No automatic slug collision-suffix** — `createEvent` only returns `SLUG_TAKEN`; auto-generation needs a suffix strategy.
3. **No customer auth/session** — only admin auth (`app_metadata.role='admin'`) exists.
4. **No package→template mapping** — `events.template` is set only by admin today.
5. **`treatment`/`cupos` not surfaced in render** — `cupos` has no RPC/DB→render path at all (salame gap).
6. **`events` RLS is permissive** — owner-only policy commented; no `owner` column. Must enable before customer-owned projects.
7. **"Event" vs "project" conflation** in `events` (celebration fields + invitation instance in one row).
8. **`InviteBlock` / `DetailsCards` defined but unused** — latent UI shells.
9. **`salame-port` concept absent** from repo (only `astro-pattern-system` active) — verify intent.

### Top open modeling questions for the proposal phase
1. **Is a "project" the same row as `events`, or a new `projects` table that owns one-or-many `events`?** I.e. does `projects` = the production job (1 row) with `events` = each rendered invitation instance, or do we keep `events` as the project and add a separate `events_meta`/celebration entity? This drives the whole schema.
2. **Where does `package` sit relative to `template`?** Is a package a *tier* orthogonal to design (package → price tier, template → visual design, chosen separately), or does selecting a package *pre-select/lock* a template (package→template mapping)? This determines the `packages` schema and the selection UI.
3. **Does a customer get a Supabase Auth account, or stay anonymous with a token/contact only?** Affects `customers` schema, RLS owner model, and whether they can return to edit. Current app has zero customer auth.
4. **Should the new flow extend `service_requests` (add package + event-data columns, keep private-first) or introduce a distinct `orders` + `customers` + `projects` flow with its own intake?** ADR-0004 argues for separation from production data — but the *new* public form will carry production data, so the boundary shifts.
5. **Automatic project generation: atomic single Server Action (customer+order+project in one txn) vs. staged draft for admin review?** Given ADR-0004's private-first posture and the MVP permissive RLS, we must decide whether the public submit directly publishes a project or stages it (draft + admin approve). And: slug collision handling — auto-suffix or reject?

---

*Exploration only — no code, config, or migrations were modified. Schema facts verified against `supabase/migrations/*.sql` (authoritative). Confirmed corrections to the brief: editorial-calida `renderOrder` = 8 (not 7) SectionIds; `salame-port` not present in repo.*
