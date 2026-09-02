# event-management Specification

## Purpose
Gestión del ciclo de vida del `Event` MVP: creación, validación de slug, estado draft/published y contrato dual-JSONB con Zod como fuente única. Base para producción interna, editor y superficie pública publicada; no es el modelo de solicitudes comerciales. La asociación opcional con `service_requests` ocurre manualmente al iniciar producción y no crea eventos automáticamente. Actualizado vía `novi-template-editorial-calida` para soportar `editorial-calida-v1` (2026-08-21) y vía `personalizacion-step-1` (2026-08-21): validación de template vía `TemplateIdSchema` + `DEFAULT_TEMPLATE_ID` (registry parity-guarded); `isValidTemplateId` documentada como dead code sin cablear. Actualizado vía `sprint1-sales-machine` (2026-08-28): `events` evolucionado — FK `project_id` → `projects` (ON DELETE CASCADE, nullable) + columnas estructuradas de celebración (`type`, `celebrant`, `date`, `time`, `location`) + blob editable `invitation_config` (flujo comercial nuevo); `published_config` sigue siendo el snapshot público gated para ambos flujos; `draft_config` retenido para el editor admin legacy hasta backfill. Actualizado vía `event-onboarding` (2026-08-28): `form_answers jsonb NOT NULL DEFAULT '{}'` como 4º rol de blob en `events` (CANONICAL de respuestas, privado, nunca anon-readable), drafts pre-onboarding degradan a `'{}'` sin migración de datos, y `events.template` correcto para project events (RPC v2 setea el `definition_ref` del template seleccionado, no el default `basic-event-v1`).

## Requirements

### Requirement: Event Row with Registry-Key Template

The system MUST persistir `events` con `template` como TEXT registry key, NOT FK. MUST enforce `CHECK (template IN ('basic-event-v1','editorial-calida-v1','elegante-v1'))` via migration. Server Action `createEvent` MUST validar el template contra `TemplateIdSchema` (Zod, respaldado por el parity test registry↔enum) antes de insertar. La función `isValidTemplateId` permanece exportada pero sin cablear (dead code) y MUST NOT considerarse parte del flujo de validación.
(Previously: el texto exigía validar vía `isValidTemplateId`, función sin consumidores hoy y que este cambio tampoco cablea. CHECK con los 2 ids.)

#### Scenario: Create event with valid registry key

- GIVEN name "Valentina XV" y `template="editorial-calida-v1"`
- WHEN `createEvent` valida con TemplateIdSchema e inserta
- THEN persiste `status='draft'`, `draft_config=registry[template].defaultConfig`, `published_config=NULL`

#### Scenario: Reject unknown template key

- GIVEN `template="unknown-v99"`
- WHEN `createEvent` valida
- THEN TemplateIdSchema rechaza y retorna error antes de DB (CHECK como segunda defensa)

#### Scenario: Migration idempotent all keys

- GIVEN DB tras migration
- WHEN `SELECT * FROM events WHERE template IN (...)`
- THEN los tres valores permitidos; rows existentes `basic-event-v1` intactas

### Requirement: Dual JSONB with Zod Single Source
The system MUST store THREE blob roles on `events`: `draft_config JSONB NOT NULL DEFAULT '{}'` (legacy admin-editor editable), `invitation_config JSONB NOT NULL DEFAULT '{}'` (new-flow editable declarative blob), and `published_config JSONB` (gated public snapshot). El contrato `InvitationConfigSchema = z.object({ event, hero, countdown, gallery, location, rsvp, theme })` MUST ser fuente única validada en Server Actions, Editor, Renderer y el formulario comercial nuevo — ambos blobs editables se escriben y validan contra el mismo schema. `published_config` MUST ser el único blob que la superficie pública proyecta.

#### Scenario: Write draft validates Zod
- GIVEN `draft_config` con `hero.title=""`
- WHEN `updateDraftConfig` ejecuta
- THEN valida contra `InvitationConfigSchema` y rechaza si incumple

#### Scenario: Public page reads only published_config
- GIVEN `published_config` válido y `draft_config` modificado sin publicar
- WHEN se lee `/[slug]`
- THEN la query proyecta solo `published_config` y no expone `draft_config`

#### Scenario: New blob writes validate Zod
- GIVEN `invitation_config` con `hero.title=""`
- WHEN el formulario comercial valida antes del submit
- THEN es rechazado por `InvitationConfigSchema`; el RPC nunca se llama

### Requirement: Project Ownership and Celebration Columns

The `events` table MUST evolve to be owned by a `projects` row and to carry structured celebration data. `events.project_id uuid REFERENCES projects(id) ON DELETE CASCADE` MUST be added (nullable — legacy rows keep `project_id NULL` and remain admin-editor events) plus an index `idx_events_project_id`. Structured, queryable/filterable columns MUST be added: `type`, `celebrant`, `date` (date), `time` (time), `location`. A new editable declarative blob column `invitation_config jsonb NOT NULL DEFAULT '{}'` MUST be added: it carries the `InvitationConfig` (hero/parents/story/etc.) built by the NEW commercial flow (`createProjectDraft`), bootstrapped from `getTemplate(id).defaultConfig` and mutated with editor `updateSection`/`updateRootValue` semantics. `published_config` remains the gated public snapshot for BOTH flows. The legacy `draft_config` column MUST be retained for the admin editor until a later change backfills `draft_config → invitation_config` and drops it. CHAR-002-safe exposure: ONLY `project_id` is granted to anon; `invitation_config`/`draft_config`/`published_config` MUST never be anon-readable by direct query.

#### Scenario: New flow writes invitation_config

- GIVEN a project-created event via `create_project_draft`
- WHEN the RPC inserts the event
- THEN `project_id` links to the project, structured celebration columns hold the form's `type/celebrant/date/time/location`, `invitation_config` holds the declarative blob, and `status='draft'`

#### Scenario: Legacy rows unaffected

- GIVEN pre-existing events with `project_id IS NULL`
- WHEN the evolution migration runs (idempotent `add column if not exists`)
- THEN rows keep working through the admin editor (`draft_config` untouched); legacy invites resolve publicly via the `published_invitations` view's UNION ALL branch

#### Scenario: Anon reads only project_id

- GIVEN an anon client
- WHEN it selects from `events`
- THEN only `project_id` is readable; `select("invitation_config")` is denied (42501) — no draft blob leaks

### Requirement: Slug Validation, Blocklist and Uniqueness
The system MUST validate `slug ^[a-z0-9]+(?:-[a-z0-9]+)*$`, 3–60 chars, MUST reject blocklist (`admin, api, _next, favicon.ico, supabase, login, events`) y MUST enforce `UNIQUE` index.

#### Scenario: Accept valid slug
- GIVEN name "Valentina XV" → `generateSlug` produce "valentina-xv"
- WHEN slug no colisiona ni está bloqueado
- THEN se persiste y `GET /valentina-xv` resuelve

#### Scenario: Reject blocked or duplicate slug
- GIVEN slug "admin" o duplicado "valentina-xv"
- WHEN se intenta crear/renombrar
- THEN retorna error `BLOCKED_SLUG` o `SLUG_TAKEN` y no inserta

### Requirement: Status Enum and Atomic Publish
The system MUST model `status TEXT CHECK (status IN ('draft','published'))`. Publish MUST ejecutar en una sola sentencia: validar `publishableSchema` → `UPDATE SET published_config=draft_config, status='published', published_at=now(), updated_at=now() WHERE id=:id`.

#### Scenario: Successful publish
- GIVEN `draft_config` cumple `eventDate` + `hero.title` no vacío
- WHEN `publishEvent(id)` ejecuta
- THEN `status` pasa a `published`, `published_at` timestamp, y `published_config` iguala exactamente `draft_config`

#### Scenario: Publish blocked by validation
- GIVEN `hero.title` vacío
- WHEN `publishEvent` valida
- THEN no ejecuta UPDATE y retorna `PUBLISH_VALIDATION_FAILED`

### Requirement: Authenticated Admin Session Entry

The private admin surface MUST provide a `/login` password sign-in route using
the Supabase browser SSR client. A successful sign-in MUST redirect to
`/admin`; failures MUST display a generic message that does not reveal
provider, configuration, or account-enumeration details. The admin shell MUST
provide logout for manual validation. Session cookies MUST be refreshed through
the Next.js 16 root `proxy.ts` convention, which delegates to the shared
Supabase session updater. Authorization MUST continue to require
`app_metadata.role === 'admin'` and MUST NOT read `user_metadata`. The legacy
`/(admin)/admin/events` list route MUST redirect to `/admin/projects`; the
editor at `/(admin)/admin/events/[id]/edit` remains as a project sub-resource.

#### Scenario: Admin can start an authenticated session

- GIVEN valid credentials for a user whose `app_metadata.role` is `admin`
- WHEN the user submits `/login`
- THEN Supabase Auth stores the session cookies and the user is redirected to `/admin`

#### Scenario: Auth failures are generic

- GIVEN invalid credentials or a provider/configuration error
- WHEN the user submits `/login`
- THEN the route remains safe and shows only a generic sign-in error without secrets or provider details

#### Scenario: Non-admin remains denied

- GIVEN an authenticated user without `app_metadata.role === 'admin'`
- WHEN the user visits an admin route
- THEN the existing fail-closed authorization boundary denies access

#### Scenario: Session refresh uses proxy

- GIVEN an existing Supabase session nearing expiry
- WHEN the user requests an application route
- THEN root `proxy.ts` delegates to the Supabase updater so refreshed cookies reach the response

### Requirement: Manual Request Handoff

The event-management flow MUST keep commercial intake separate from event production. A `service_requests` record MAY reference one `events` row through a nullable association, but creating a request MUST NOT create an event automatically. Only an internal authenticated operation when the team starts production MAY write the association; it MUST remain traceable and MUST NOT copy the request into `draft_config`. Public invitation routes MUST continue to expose only published event data.
(Previously: la asociación era manual y nullable; ahora se explicitan la frontera de autenticación, la trazabilidad y la no conversión del brief en configuración.)

#### Scenario: Request does not create an event

- GIVEN una solicitud nueva con estado `new`
- WHEN se persiste desde el intake público
- THEN existe una solicitud aislada y no se crea ningún `events` draft automáticamente

#### Scenario: Handoff associates production work

- GIVEN una solicitud calificada
- WHEN el equipo inicia producción mediante el flujo interno autenticado
- THEN puede asociar el `event_id`, registrar notas y continúa el ciclo `draft → published`; la solicitud no se convierte en la configuración del evento

#### Scenario: Anonymous handoff is rejected

- GIVEN una petición pública que intenta crear/asociar un evento o escribir notas
- WHEN se procesa
- THEN se rechaza sin modificar `service_requests` ni `events`

#### Scenario: Draft edits do not leak after publish

- GIVEN evento `published` y luego se edita `draft_config`
- WHEN no se republica
- THEN `published_config` permanece intacto y `/[slug]` no cambia

#### Scenario: Request handoff does not write event configuration

- GIVEN una solicitud con brief y un `event_id` existente
- WHEN el admin asocia la solicitud durante el inicio de producción
- THEN solo se actualiza la asociación de `service_requests`; `draft_config` no recibe el brief y el evento conserva el ciclo `draft → publish`

### Requirement: Draft config sin rol admin (no-fuga)

The system MUST NOT exponer `draft_config` a ningún actor sin rol admin, en ninguna capa. La protección se compone de tres capas: proyección a nivel app (la superficie pública MUST seguir leyendo solo `published_config` — requisito existente, se conserva), privilege de columna a nivel DB — mecanismo real: `revoke select on public.events from anon` + re-grant columna a columna de la superficie publicada (equivale a privilege de columna para `draft_config`; un revoke column-level aislado NO frena el grant table-level por defecto de Supabase) — anon MUST NOT leer `draft_config` por SELECT directo, y gate de la ruta del editor (la página del editor MUST evaluar la autorización ANTES de ejecutar el fetch de datos y responder `notFound()` a actores sin rol admin). Supuesto registrado: `authenticated`-sin-rol queda protegido por RLS de filas (0 filas), NO por privilege de columna — si una policy futura otorga select a `authenticated`, este requisito MUST revisarse. Quedan explícitamente fuera de este requisito: la migración de grants generales (`auto_expose_new_tables`, change separado pre-2026-10-30) y el refactor del editor (STEP 2).

#### Scenario: Anon select explícito de draft_config

- GIVEN evento `published` y cliente con rol `anon`
- WHEN ejecuta `select("draft_config")` sobre `events`
- THEN la DB rechaza con error 42501 (privilege de columna)
- AND `select("id, status, published_config")` sigue resolviendo sin error

#### Scenario: Anon select=* omite draft_config

- GIVEN evento `published` y cliente con rol `anon`
- WHEN ejecuta `select("*")` sobre `events`
- THEN el resultado no incluye la columna `draft_config` (outcome observable de PostgREST, no una garantía declarada del sistema; en PostgREST v14.14 el outcome observado es 42501 — expande `*` a la columna revocada y falla; la invariante de no-fuga es 42501 o filas sin `draft_config`)

#### Scenario: Authenticated sin rol admin lee 0 filas

- GIVEN cliente `authenticated` sin `app_metadata.role='admin'` y evento `published`
- WHEN ejecuta `select("draft_config")`
- THEN retorna 0 filas por filtrado RLS row-level — NO error 42501 (la columna sigue concedida a `authenticated`)

#### Scenario: Anon en ruta del editor

- GIVEN un anon solicita `/admin/events/:id/edit` de un evento `published`
- WHEN la página evalúa el gate de autorización ANTES de ejecutar el fetch de datos
- THEN responde 404 sin `editor-shell`
- AND el payload del 404 NO contiene `draft_config`

#### Scenario: Admin lee draft_config

- GIVEN cliente `authenticated` con rol admin y evento existente
- WHEN ejecuta `select("draft_config")`
- THEN lee la columna sin error (regresión: protege contra revocar del rol equivocado)

### Requirement: form_answers Canonical Answers Column

The `events` table MUST add a fourth blob role: `form_answers jsonb NOT NULL DEFAULT '{}'` (additive, idempotent migration; no data migration — pre-existing rows read `'{}'`). `form_answers` MUST be the CANONICAL representation of what the client responded — NOT a cache of `invitation_config` (ADR-0008 invariant 1). It MUST be private: NEVER granted to anon (CHAR-002 pattern — only `project_id` is anon-granted), and the `published_invitations` view (security_invoker) MUST NOT project it. The blob role ordering on `events` MUST be documented: `draft_config` (legacy editor, to be backfilled/dropped), `invitation_config` (derived render projection), `published_config` (gated public snapshot), `form_answers` (canonical raw answers).

#### Scenario: Migration adds form_answers idempotently

- GIVEN the migration applied twice
- WHEN `SELECT form_answers FROM events` runs
- THEN the column exists once; pre-existing rows return `'{}'`; re-apply does not fail

#### Scenario: form_answers no-fuga for anon

- GIVEN a project event with populated `form_answers` and an anon client
- WHEN anon selects `form_answers` (direct or via the `published_invitations` view)
- THEN denied (42501) or absent from projection — no onboarding answer leaks; `project_id` remains the only anon-readable `events` column

#### Scenario: security_invoker view keeps the surface narrow

- GIVEN the `published_invitations` view (`security_invoker = true`)
- WHEN anon reads a published project
- THEN the projection carries `published_config`, `slug`, `template_key`, `project_id`, `event_id` only — `form_answers` is never projected

### Requirement: Drafts Without form_answers Degrade Gracefully

The system MUST handle project events created before this change (no `form_answers`, minimal `invitation_config`) without failure: the admin review/correction surface MUST degrade gracefully when answers are absent (show the derived config; treat `form_answers='{}'` as "no raw answers recorded"). No backfill migration is required.

#### Scenario: Pre-onboarding draft reviewed without answers

- GIVEN a pre-change project event with `form_answers='{}'`
- WHEN the admin review surface loads it
- THEN the derived `invitation_config` is shown and the answers view renders empty state instead of erroring

### Requirement: events.template Correct for Project Events

The `create_project_draft` RPC MUST set `events.template` from the SELECTED template's `definition_ref` (resolved from `projects.template_id → templates.definition_ref`), NOT the hardcoded default `basic-event-v1`. Project events MUST therefore carry the template key the customer actually chose, so the admin list/editor and public resolution use the correct template. The legacy `createEvent` path (TemplateIdSchema validation) MUST remain unchanged.

#### Scenario: Project event carries selected template

- GIVEN a draft created with package Premium and template `editorial-calida-v1`
- WHEN the RPC inserts the event
- THEN `events.template = 'editorial-calida-v1'` (not `basic-event-v1`); admin list and editor resolve the editorial definitions

#### Scenario: Legacy path unchanged

- GIVEN a legacy event created via `createEvent`
- WHEN the template column is read
- THEN validation via `TemplateIdSchema` and the CHECK constraint still apply exactly as before
