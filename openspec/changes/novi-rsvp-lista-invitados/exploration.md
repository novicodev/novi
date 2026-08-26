# Exploration Report — novi-rsvp-lista-invitados

> Source: `sdd-explore` agent findings, persisted as the SDD trail for this change.
> Context: RSVP for the "XV de Milagro" event (quinceañera for Milagro), treated as a reusable novi feature, theme-neutral, located in `/home/emflocar/novi`.

## 1. Existing Domains (current behavior)

- **event-management**: `events` table (slug, template registry key, `draft_config`/`published_config` JSONB, status enum `draft`/`published`). **Anon MUST NOT read `draft_config`** (CHAR-002 fixed in `20260824000006`).
- **public-invitation**: `/[slug]` RSC renders only `published_config`; supports `?guest=` 80-char sanitized via client islands; anon invitees open public URLs today.
- **invitation-editor**: Zustand + RHF.
- **public-landing**.

## 2. Existing RSVP is WhatsApp-only

- `src/lib/validation/invitation.ts`: `rsvpSchema = { enabled, text, whatsappNumber }`.
- `RSVP.tsx` sections; `WhatsAppRSVP.tsx`, `GuestGreeting.tsx`, `utils/whatsapp.ts`, `utils/guest.ts`.
- **No responses persisted.**

## 3. Confirmed ABSENCE

- No `guests` / `rsvp` / `responses` / `invitation_link` table.
- Events have **NO owner column** — all admins see all events.

## 4. Security Gold Standard to Mirror

- Migration `20260823000001_create_service_requests.sql` — canonical anon-write: `revoke` + `grant insert` specific columns + RLS with check.
- Migration `20260824000004_service_request_rate_limit.sql` — SECURITY DEFINER `consume_service_request_rate_limit`, `revoke execute from public/anon/authenticated` + `grant to service_role`.
- Migration `20260824000006_revoke_anon_events_draft_config.sql` — CHAR-002 fix: `revoke anon select`, re-grant published columns.
- Lesson: anon must never get table-level select (would leak whole list); use **revoke + function/column-scoped grant + page-level gate**.

## 5. Reuse Inventory

- `requireAdmin()` + `(admin)/layout.tsx` + `admin/events/page.tsx` table UI (guest dashboard).
- `src/lib/actions/events.ts` `ActionResult<T>` + `getAuthorizedClient` + Zod-validate-then-DB → template for `createGuests`/`listGuests`/`updateGuest`.
- `src/lib/actions/service-requests.ts` anon submit (honeypot, idempotency hash, rate-limit RPC, service_role insert) → direct template for `submitGuestRsvp`.
- `20260824000004` SECURITY DEFINER pattern.
- `20260823000002` RLS admin policy.
- shadcn Button; RHF + honeypot from `RequestForm.tsx`; existing `RSVP.tsx` yes/no/maybe UI.
- Supabase clients: `createClient` (anon browser), `createServiceRoleClient`, `createServerClient` (cookie).

## 6. Recommended Approach (adopted)

- **Single `guests` table**: one row per invitee with random `token` (24+ url-safe chars). Fields: `id`, `event_id` FK→events on delete cascade, `name` (1..120), `token` unique, optional `email`/`phone`, `status` (yes/no/maybe) nullable, `note` (≤500) nullable, `responded_at` nullable, `created_at`, `updated_at`. Indexes on `event_id` and `token`. `updated_at` trigger.
- **Anon surface = ONLY two SECURITY DEFINER functions**:
  - `get_guest_rsvp(p_token)` → returns `(guest_name, event_name, current_status, already_responded)`; joins `guests`+`events` where `e.status='published'`.
  - `submit_guest_rsvp(p_token, p_status, p_note)` → validates status in (yes/no/maybe), upserts-in-place (update `status`/`note`/`responded_at`/`updated_at`).
  - Both: `revoke execute from public,authenticated` then `grant execute to anon`.
- **RLS**: `alter table guests enable row level security; revoke all on guests from anon, authenticated;` admin policy `guests authenticated admin all` using `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`.
- **Flow**: host (admin) opens event → new "Invitados" section → pastes name list (one per line, optional ` | phone/email`) → mints one `guests` row per line with random token → each guest gets `/rsvp/{token}` (copy button) → invitee opens (public, no auth) → tiny form (yes/no/maybe + optional note) → stored → host dashboard shows list + status counts.
- Keep existing WhatsApp RSVP as separate feature. Dedicated `/rsvp/{token}` route (NOT augment `/[slug]`).

## 7. Key Risks / Open Questions (resolved with recommended choices)

1. **Host ownership**: RECOMMEND admin-only for MVP (no per-user owner). Note per-user as future extension.
2. **Dedicated `/rsvp/{token}` route** — recommended.
3. **Keep WhatsApp RSVP alongside** — recommended.
4. **Include "maybe"** — recommended (cheap, common).
5. **Bulk input**: textarea one name/line, optional ` | phone/email`, server-side parse with per-row errors.
6. **Abuse**: token entropy (24+ random) prevents enumeration; upsert; add honeypot (like `service-requests.ts`) + optional rate-limit reuse.
7. **CHAR-002 discipline**: new `guests` table MUST follow revoke+function-scoped-grant; add integration rls-matrix test pinning "anon cannot select guests directly (42501)".
8. **No draft leak**: `guests` never joins `draft_config`; `/rsvp/{token}` must not query `events.draft_config`; only published events resolve a token.
9. **TDD** (`strict_tdd: true` in `config.yaml`): include RED-GREEN unit tests (token gen, bulk parse, submit upsert) + integration RLS matrix + e2e.

## 8. Capability Contract (handoff to sdd-spec)

- **New capability**: `guest-rsvp` (data model `guests` + two anon functions + `/rsvp/{token}` public surface + admin guest management section).
- **Modified capabilities**: None at spec level — `/[slug]` and WhatsApp RSVP untouched; `/rsvp/{token}` is a separate route.

## 9. Dependencies on Existing Specs

- `event-management`: `events` FK target, admin role (`app_metadata.role='admin'`), published gate (`status='published'`).
- `public-invitation`: separate public surface; must not alter `/[slug]` behavior or WhatsApp RSVP.
- Canonical migrations: `20260823000001`, `20260824000004`, `20260824000006`.

## 10. Testing Strategy (per `config.yaml` strict_tdd)

- **Unit** (vitest hermético, `pnpm test`): token generation entropy/uniqueness, bulk textarea parse (per-row errors), `submit` upsert-in-place logic.
- **Integration** (vitest + supabase-js local, `pnpm test:integration`): RLS matrix — anon `select` on `guests` → 42501; anon `execute` of the two functions allowed; admin full CRUD; function filters only `published` events.
- **E2E** (Playwright, `pnpm test:e2e`): admin mints guests → copy link → open `/rsvp/{token}` → submit yes/no/maybe → dashboard reflects count.

## Re-exploración 2026-08-25 — Pivot a componente desacoplado

> Motivación: feedback del usuario tras la propuesta original. Decisiones FIJAS (no abiertas): (1) la superficie RSVP del invitado es el componente reutilizable `RsvpForm` que recibe `token` por prop, NO una ruta dedicada; (2) la lógica vive en un núcleo TypeScript agnóstico al framework (sin imports de React/Next) para reuso en un proyecto Astro EXTERNO; (3) Astro usa EL MISMO backend Supabase (misma DB, mismos RPC como contrato público); migraciones canónicas en novi, Astro solo necesita URL + publishable key; (4) gestión admin de invitados permanece en novi sin cambios respecto a la propuesta; (5) simplicidad: sin email/SMS, seating ni multi-host.

### Resumen del pivot

La propuesta original acoplaba la superficie pública a una ruta `/rsvp/[token]`. El pivot separa tres capas:

1. **Núcleo puro** (`guest-rsvp-core`): tipos, schemas Zod, generación de token, parse masivo de textarea y wrappers de RPC que reciben un cliente Supabase INYECTADO (dependencia explícita, cero imports de `next/*`, `react/*` o `@/lib/supabase/*`).
2. **Shell React** (`RsvpForm`): componente `"use client"` que consume el núcleo y recibe `token` por prop. Montable en cualquier superficie novi.
3. **Contrato público**: las dos funciones SECURITY DEFINER (`get_guest_rsvp`, `submit_guest_rsvp`) son LA interfaz compartida novi⇄Astro. Ambas apps llaman los mismos RPC con un cliente anon propio.

### Evidencia del codebase

**1. Página pública `/[slug]` y lectura de query params**
- `src/app/[slug]/page.tsx:52-103` — RSC que solo lee `params` (estilo Promise, Next 16); NUNCA lee `searchParams`. Consulta `published_config` con `status='published'` vía cookie-client (`page.tsx:73-78`) y despacha al template vía factory de registro (`page.tsx:95-102`).
- Precedente de query param de invitado: `src/invitations/shared/components/GuestGreeting.tsx:17-18` y `WhatsAppRSVP.tsx:30-31` leen `?guest=` con `useSearchParams()` (isla `"use client"`) y sanitizan con la función pura `sanitizeGuest` (`src/invitations/shared/utils/guest.ts` — "Pure — no DOM, testable"). Un token en `?invitacion=<token>` sigue exactamente este patrón existente.
- Como `RsvpForm` recibe token por PROP, la página puede leer `searchParams` del lado servidor (await) y pasarle el token — ni siquiera necesita una isla lectora nueva.

**2. Islas client y clientes Supabase**
- Islas existentes: `src/components/invitations/sections/{Countdown,Gallery,RSVP}.tsx:1` (`"use client"`) compuestas por adaptadores de template (`src/templates/basic-event-v1/compose.tsx:22-36`); renderer RSC-friendly sin hooks (`src/invitations/renderer/InvitationRenderer.tsx:64-69`).
- `src/lib/supabase/client.ts:1-9` — browser anon vía `createBrowserClient(@supabase/ssr)`; API neutral pero envs con convención `NEXT_PUBLIC_*`.
- `src/lib/supabase/server.ts:5-32` — `createServerClient` acoplado a `next/headers` (cookies) → **NO reutilizable en Astro**. `server.ts:34-46` — `createServiceRoleClient` usa `@supabase/supabab-js` plano → framework-agnóstico salvo lectura de env.
- **Implicación clave**: el núcleo NO debe importar `@/lib/supabase/*`; debe aceptar un `SupabaseClient` (o url+key) por parámetro. Los RPC se invocan igual desde el browser client de novi o desde el cliente que Astro construya.

**3. Patrones canónicos a espejar**
- `ActionResult<T>` — `src/lib/actions/events.ts:13-15`; validación Zod primero (`events.ts:27-30`).
- Submit anónimo — `src/lib/actions/service-requests.ts`: honeypot (`:60-64`), rate-limit RPC (`:106-125`), insert service_role (`:127`). OJO: es un Server Action (`"use server"`, `:1`) → **no reutilizable en Astro**; para el núcleo compartido el submit debe ser función plana que llame `supabase.rpc(...)` directamente.
- Validación — schemas Zod colocalizados en `src/lib/validation/*.ts` con schema exportado + tipo inferido + normalizador (`service-request.ts` completo). `rsvpSchema` actual (WhatsApp-only) en `validation/invitation.ts:44`.

**4. Migraciones — patrones confirmados y restricciones**
- `20260823000001_create_service_requests.sql:38-48` — revoke table-level + grant INSERT columna-scoped + policy RLS con check. Confirmado.
- `20260824000004_service_request_rate_limit.sql:16-59,61-64` — SECURITY DEFINER con `set search_path = public` + `revoke execute from public,anon,authenticated` + grant dirigido. Para las funciones de invitados el grant es **a anon** (invertir el destino).
- `20260824000003_grant_service_request_admin_access.sql:12,18-19` y `20260823000002_lock_down_internal_events.sql:18-19` — policy admin `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'`. Confirmado.
- `20260824000006_revoke_anon_events_draft_config.sql:2-11` — **RESTRICCIÓN CRÍTICA**: el comentario documenta que `auto_expose_new_tables=true` otorga a anon SELECT de TODAS las columnas de tablas nuevas por defecto. La migración de `guests` DEBE incluir `revoke select ... from anon` + `revoke all ... from authenticated` explícitos en su propia migración, o la tabla quedará legible por anon desde el día uno (regresión CHAR-002).

**5. Costuras de testing**
- Unit: colocalización `*.test.ts` junto a la fuente (`src/lib/slug.test.ts`, `src/invitations/shared/utils/guest.test.ts`, `src/lib/validation/*.test.ts`), corre `pnpm test` (vitest). Los tests del núcleo vivirían junto a p.ej. `src/lib/guest-rsvp/core.ts`.
- Integración RLS: `tests/integration/rls-matrix.test.ts` con clientes `anon/admin/service` de `tests/integration/helpers.ts`; corre `pnpm test:integration` (config dedicada `tests/integration/vitest.config.ts`).
- E2E: specs Playwright en `e2e/*.spec.ts`; `e2e/published-isolation.spec.ts` ya cubre el flujo público `/{slug}` con helpers `auth.ts`/`naming.ts`. El e2e de RSVP se engancha navegando a `/{slug}?invitacion={token}` tras acuñar invitados como admin — mismo flujo admin→público existente, sin ruta nueva.

### Recomendación de punto de montaje y transporte del token

**Recomendado: Opción (a)** — montar `RsvpForm` sobre la página pública `/[slug]` leyendo el token del query param `?invitacion=<token>` del lado servidor y pasándolo como prop.

| | (a) Embed en `/[slug]?invitacion=` | (b) Ruta fina `/rsvp/[token]` |
|---|---|---|
| Pros | Reutiliza superficie pública + SEO existente; el invitado ve la invitación completa (tema, cuenta regresiva, ubicación) alrededor del form; la página ya hace gate `published` por request; leer `searchParams` en el RSC evita una isla lectora nueva; cero rutas nuevas que mantener | Links cortos compartibles; `/[slug]` queda intacto; aislamiento total del sistema de templates |
| Contras | `/[slug]` se vuelve sensible a un param (degradar elegante si el token es inválido); URL más larga; acopla mínimamente la página al form | Duplica el gate published (el RPC ya filtra, pero la ruta igualmente debe manejar 404/estado vacío); el invitado ve un form pelado sin contexto de la invitación; segunda superficie pública (headers noindex, metadata) |

Justificación anclada en lo existente: la página ya renderiza contenido dinámico por evento y espera `params` estilo Promise (patrón idéntico para `searchParams`); existe precedente directo de personalización por query param (`?guest=`); y el contrato del pivot (`RsvpForm` con token por prop) hace trivial el paso servidor→isla. La opción (b) solo ganaría si se priorizaran links cortos impresas en papel.

### Implicaciones para tests y migraciones bajo el nuevo diseño

- **Migraciones (canónicas en novi, sin cambios de alcance)**: mismas 2 funciones SECURITY DEFINER + tabla `guests`; añadir OBLIGATORIAMENTE el `revoke select from anon` de la tabla nueva (restricción `20260824000006`). Estas funciones SON el contrato novi⇄Astro: ningún endpoint HTTP extra.
- **Tests**: unit del núcleo (token, parse masivo, schemas) colocalizados; integración RLS matrix sin cambios conceptuales; e2e navega a `/{slug}?invitacion={token}` en vez de `/rsvp/{token}`.
- **Núcleo compartido**: ubicación sugerida `src/lib/guest-rsvp/` (core puro + `RsvpForm` en `src/components/` o junto al core). Sin workspace/package nuevo (constraint 5); el proyecto Astro copia la carpeta del núcleo o la importa — decisión del lado Astro, no bloquea novi.
- **Submit**: función plana del núcleo que llama `submit_guest_rsvp` vía el cliente inyectado (NO un Server Action, que no viajaría a Astro). Honeypot/rate-limit opcionales se resuelven dentro del RPC o quedan fuera del MVP.

### Preguntas abiertas

1. ¿Dentro de `/[slug]`, el form se renderiza siempre abajo o solo cuando hay `?invitacion=` válido? (Sugerencia: render condicional solo con token presente; sin token, página actual intacta.)
2. ¿El núcleo se publica como paquete (npm/git subtree) para Astro o se copia? No bloquea proposal de novi — el código y contrato son idénticos.
3. ¿Rate-limit/honeypot para `submit_guest_rsvp` en MVP? El RPC puede validar nota/tamaño; el rate-limit distribuido de `20260824000004` exige fingerprint hasheado server-side (el anon no pasa hash confiable) → probablemente diferido.
