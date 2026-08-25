# guest-rsvp Specification

## Purpose
RSVP rastreable sin formulario (MVP Flujo B). El host registra manualmente el estado de cada invitado en una tabla `guests` con token url-safe por invitado. Un RPC anónimo read-only `get_guest_rsvp(p_token)` resuelve identidad para eventos `published`, expuesto como contrato novi⇄Astro. Un núcleo TS puro (`src/lib/guest-rsvp/`, SupabaseClient inyectado) es reutilizable fuera de Next. Sin submit/write anónimo.

## Requirements

### Requirement: Guests Data Model
The system MUST persistir `public.guests` con `id uuid PK default gen_random_uuid()`, `event_id uuid NOT NULL references public.events(id) on delete cascade`, `token text NOT NULL unique check (char_length(token) >= 24)` url-safe, `name text NOT NULL check (char_length(name) between 1 and 120)`, `email`/`phone` opcionales (`null` o checks de longitud, consistente con `service_requests`), `status text NOT NULL default 'pending' check (status in ('pending','confirmed','declined'))`, `created_at timestamptz default now()` y `updated_at timestamptz default now()` con trigger de actualización. Debe crear índices en `event_id` y `token`.

#### Scenario: Mint guest row
- GIVEN evento existente e input `name="Ana María"`, contacto opcional
- WHEN el admin inserta
- THEN persiste con `status='pending'`, token único ≥24 chars url-safe y `event_id` FK al evento

#### Scenario: Cascade delete
- GIVEN evento con invitados
- WHEN se borra el evento
- THEN los `guests` asociados se eliminan en cascada

#### Scenario: Reject short token
- GIVEN token de 8 chars
- WHEN se inserta
- THEN CHECK `char_length >= 24` rechaza la fila

### Requirement: RLS Table-Level Security (anon revoke + admin)
The system MUST habilitar RLS en `guests`, MUST `revoke all on public.guests from anon, authenticated`, y MUST incluir `REVOKE SELECT ON guests FROM anon` explícito (guard CHAR-002 contra `auto_expose_new_tables=true`). MUST crear policy admin `(auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'` para select/insert/update. MUST NOT otorgar ninguna lectura/write row-level a anon.

#### Scenario: Anon select guests pinned 42501
- GIVEN cliente con rol `anon`
- WHEN ejecuta `select(*) from guests`
- THEN la DB rechaza con error 42501 (pinneado permanente anti-regresión)

#### Scenario: Admin full CRUD
- GIVEN cliente con `app_metadata.role='admin'`
- WHEN inserta/liste/actualice status de invitados
- THEN las operaciones resuelven por la policy admin

### Requirement: Read-Only anon RPC get_guest_rsvp
The system MUST definir UNA función SECURITY DEFINER `get_guest_rsvp(p_token text)` read-only con `set search_path = public`, que haga join `guests`+`events` filtrando `events.status='published'` y retorne identidad `(guest_name, event_id, event_slug)`. MUST `revoke execute from public, authenticated` + `grant execute to anon`. Token desconocido o evento no-publicado ⇒ retorna nada (inválido). MUST NOT existir `submit_guest_rsvp`.

#### Scenario: Valid token of published event
- GIVEN invitado con token válido en evento `status='published'`
- WHEN anon llama `get_guest_rsvp(p_token)`
- THEN retorna `guest_name` + `event_id` + `event_slug`

#### Scenario: Token of unpublished event invalid
- GIVEN invitado con token válido en evento `status='draft'`
- WHEN anon llama `get_guest_rsvp`
- THEN retorna vacío (inválido), sin filtrar borrador

#### Scenario: Unknown token invalid
- GIVEN token inexistente
- WHEN anon llama `get_guest_rsvp`
- THEN retorna vacío

### Requirement: Pure Framework-Agnostic Core
The system MUST implementar `src/lib/guest-rsvp/` (tipos, schemas Zod, generación/validación de token, parse masivo de textarea `nombre | tel/email` con errores por fila, wrapper `getGuestByToken(client, token)` con `SupabaseClient` inyectado y `buildRsvpLink(siteUrl, slug, token)` → `<site>/<slug>?invitacion=<token>`). MUST tener cero imports de React/Next/`@/lib/supabase/*`.

#### Scenario: Bulk parse per-line errors
- GIVEN textarea `"Ana | +54 11 5555\nJuan\nMaría | ana@x.com"`
- WHEN se parsea
- THEN genera 3 invitados, línea sin contacto válido reporta error por fila, sin lanzar parcial

#### Scenario: Token entropy uniqueness
- GIVEN generación de token
- WHEN se generan tokens
- THEN son ≥24 chars url-safe aleatorios, sin IDs secuenciales

#### Scenario: Build RSVP link
- GIVEN `siteUrl`, `slug`, `token`
- WHEN `buildRsvpLink`
- THEN retorna `<siteUrl>/<slug>?invitacion=<token>`

### Requirement: Admin Guest Management Surface
The system MUST proveer `src/app/(admin)/events/[id]/guests/`: textarea de mint masivo, lista con conteos por status, copiar link personalizado por invitado y toggle manual `pending|confirmed|declined`. Server actions MUST usar sesión admin (no el RPC anon).

#### Scenario: Bulk mint from textarea
- GIVEN admin con textarea multi-línea
- WHEN crea invitados
- THEN se insertan y la lista muestra conteos `pending/confirmed/declined`

#### Scenario: Copy personalized link
- GIVEN invitado con token
- WHEN admin copia su link
- THEN produce `<site>/<slug>?invitacion=<token>`

#### Scenario: Manual status toggle persists
- GIVEN invitado `pending`
- WHEN admin cambia a `confirmed`
- THEN persiste y actualiza conteos

### Requirement: Documentation (README + ADR-0005)
The system MUST documentar la capability en `features/invitations/README.md` (tabla `guests`, RPC `get_guest_rsvp`, núcleo puro, transporte `?invitacion=`, guard `REVOKE SELECT` anon) y crear `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md` (contrato novi⇄Astro: RPC read-only anon + transporte identidad-vía-token).

#### Scenario: Feature README updated
- GIVEN cambio implementado
- WHEN se audita documentación
- THEN `features/invitations/README.md` refleja la capability y el guard CHAR-002

#### Scenario: ADR-0005 authored
- GIVEN el RPC y transporte de token
- WHEN se crea el ADR
- THEN `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md` documenta la frontera de seguridad y el contrato

## Out of Scope
Sin `submit_guest_rsvp`, form UI de invitado, nota, sí/no/tal vez, honeypot, rate-limit, email/SMS, seating ni multi-host.