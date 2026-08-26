# guest-rsvp Specification

## Purpose
RSVP rastreable sin formulario (MVP Flujo B). El host registra manualmente el estado de cada invitado en una tabla `guests` con token url-safe por invitado. Un RPC anónimo read-only `get_guest_rsvp(p_token)` resuelve identidad por token, expuesto como contrato novi⇄Astro: los invitados se keyan por `slug` (contexto de la página de invitación) y la publicación es decisión del caller — novi la controla con su gate `status='published'` en `/[slug]`. Un núcleo TS puro (`src/lib/guest-rsvp/`, SupabaseClient inyectado) es reutilizable fuera de Next. Sin submit/write anónimo.

> **Amendment (2026-08-25)**: el proyecto Astro externo es la superficie de producción activa y necesita la lista compartida SIN crear eventos novi. Los invitados se desacoplan del FK `events`: se keyan por `slug` (migración `20260825000003`), el RPC retorna `(guest_name, slug)` sin join ni filtro de publicación (migración `20260825000004`), y el admin resuelve el slug del evento antes de operar. La eliminación de un evento ya NO cascada: las filas de invitados quedan huérfanas (aceptable para MVP).

## Requirements

### Requirement: Guests Data Model
The system MUST persistir `public.guests` con `id uuid PK default gen_random_uuid()`, `slug text NOT NULL` (contexto de la página de invitación; novi escribe `event.slug`, Astro escribe su propio slug), `token text NOT NULL unique check (char_length(token) >= 24)` url-safe, `name text NOT NULL check (char_length(name) between 1 and 120)`, `email`/`phone` opcionales (`null` o checks de longitud, consistente con `service_requests`), `cupos integer NOT NULL default 1 check (cupos between 1 and 999)` (asientos reservados por invitado — migración `20260825000005`), `treatment text check (treatment in ('a','d','fam','grupo'))` NULLABLE (saludo por tratamiento: `a`=Querida, `d`=Querido, `fam`=Querida familia, `grupo`=Queridos; NULL = el frontend infiere — nombre empezando FLIA/FAMILIA → familia, si no femenino — migración `20260825000006`), `status text NOT NULL default 'pending' check (status in ('pending','confirmed','declined'))`, `created_at timestamptz default now()` y `updated_at timestamptz default now()` con trigger de actualización. Debe crear índices en `slug` y `token`. NO debe existir FK a `events` (los invitados sobreviven a la eliminación del evento — huérfanos aceptados para MVP).

#### Scenario: Mint guest row
- GIVEN evento existente e input `name="Ana María"`, contacto opcional, cupos opcional, tratamiento opcional
- WHEN el admin inserta
- THEN persiste con `status='pending'`, token único ≥24 chars url-safe, `cupos` (default 1, rango 1–999), `treatment` (default NULL, uno de `a|d|fam|grupo` en minúscula) y `slug` = slug del evento (Astro puede insertar con su propio slug, sin evento novi)

#### Scenario: Event deletion leaves guest orphans
- GIVEN evento con invitados keyed por su slug
- WHEN se borra el evento
- THEN los `guests` permanecen en la tabla (sin FK no hay cascade); quedan huérfanos y siguen resolviendo por token+slug — aceptable para MVP

#### Scenario: Reject short token
- GIVEN token de 8 chars
- WHEN se inserta
- THEN CHECK `char_length >= 24` rechaza la fila

#### Scenario: Reject out-of-range cupos
- GIVEN `cupos = 0` o `cupos = 1000`
- WHEN se inserta
- THEN CHECK `cupos between 1 and 999` rechaza la fila

#### Scenario: Reject invalid treatment
- GIVEN `treatment = 'señora'`
- WHEN se inserta
- THEN CHECK `treatment in ('a','d','fam','grupo')` rechaza la fila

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
The system MUST definir UNA función SECURITY DEFINER `get_guest_rsvp(p_token text)` read-only con `set search_path = public`, que lea `guests` por `token` y retorne identidad `(guest_name, slug, treatment)`. MUST NO hacer join a `events` NI filtrar `events.status='published'` — la publicación es decisión del caller (novi la controla con su gate en `/[slug]`; Astro con sus propias reglas). MUST `revoke execute from public, authenticated` + `grant execute to anon`. Token desconocido o malformado ⇒ retorna nada (inválido). MUST NOT existir `submit_guest_rsvp`.

#### Scenario: Valid token resolves identity
- GIVEN invitado con token válido
- WHEN anon llama `get_guest_rsvp(p_token)`
- THEN retorna `guest_name` + `slug` + `treatment` (el saludo `a|d|fam|grupo` o NULL para que el frontend infiera)

#### Scenario: Token resolves regardless of event status
- GIVEN invitado con token válido en evento `status='draft'`
- WHEN anon llama `get_guest_rsvp`
- THEN retorna la fila igualmente — el RPC no filtra publicación; el gate es la página (novi `/[slug]` con `status='published'`)

#### Scenario: Unknown token invalid
- GIVEN token inexistente
- WHEN anon llama `get_guest_rsvp`
- THEN retorna vacío

### Requirement: Pure Framework-Agnostic Core
The system MUST implementar `src/lib/guest-rsvp/` (tipos, schemas Zod, generación/validación de token, parse masivo de textarea `nombre <sep> campo <sep> tratamiento` con errores por fila donde el campo opcional es email, teléfono O cupos entero 1–999 — los dígitos puros se interpretan como cupos, default 1 — y el tratamiento opcional es `a|d|fam|grupo` case-insensitive (se guarda en minúscula; inválido ⇒ error por fila), wrapper `getGuestByToken(client, token)` con `SupabaseClient` inyectado y `buildRsvpLink(siteUrl, slug, token)` → `<site>/<slug>?invitacion=<token>`). MUST tener cero imports de React/Next/`@/lib/supabase/*`.

Separadores por línea (prioridad, primer separador del primer tipo encontrado): `;` (primario — misma tecla que la coma en teclados es, separador estándar CSV es), `|` (compatibilidad), tab (`\t`, pegado de planillas) y `,` SOLO cuando el texto después de la coma es un entero puro (entonces significa cupos; `, N` fuera de rango reporta "Cupos inválido"); cualquier otra coma permanece en el nombre (protege "Apellido, Nombre"). El segundo separador (campo | tratamiento) usa la misma prioridad.

#### Scenario: Bulk parse per-line errors
- GIVEN textarea `"Ana; +54 11 5555\nJuan; 3; d\nMaría; ana@x.com; a"`
- WHEN se parsea
- THEN genera 3 invitados (cupos: 1, 3, 1; treatments: undefined, "d", "a"), línea con campo o tratamiento inválido reporta error por fila, sin lanzar parcial

#### Scenario: Separator priority protects names with commas
- GIVEN `"Rodríguez, María"` (coma seguida de texto no numérico) y `"Pérez, 3"` (coma seguida de entero)
- WHEN se parsea
- THEN la primera es nombre completo "Rodríguez, María" con cupos 1 (la coma no separa); la segunda se separa en nombre "Pérez" con cupos 3

#### Scenario: Token entropy uniqueness
- GIVEN generación de token
- WHEN se generan tokens
- THEN son ≥24 chars url-safe aleatorios, sin IDs secuenciales

#### Scenario: Build RSVP link
- GIVEN `siteUrl`, `slug`, `token`
- WHEN `buildRsvpLink`
- THEN retorna `<siteUrl>/<slug>?invitacion=<token>`

#### Scenario: Token entropy uniqueness
- GIVEN generación de token
- WHEN se generan tokens
- THEN son ≥24 chars url-safe aleatorios, sin IDs secuenciales

#### Scenario: Build RSVP link
- GIVEN `siteUrl`, `slug`, `token`
- WHEN `buildRsvpLink`
- THEN retorna `<siteUrl>/<slug>?invitacion=<token>`

### Requirement: Admin Guest Management Surface
The system MUST proveer `src/app/(admin)/events/[id]/guests/`: textarea de mint masivo, lista con conteos por status, copiar link personalizado por invitado y toggle manual `pending|confirmed|declined`. Server actions MUST usar sesión admin (no el RPC anon). Las acciones son slug-derived: resuelven el `slug` del evento primero y operan sobre `guests` por `slug = event.slug` (insert con `slug`, list filtrado por `slug`); `updateGuestStatus` opera por `guestId`.

#### Scenario: Bulk mint from textarea
- GIVEN admin con textarea multi-línea
- WHEN crea invitados
- THEN se insertan con el slug del evento resuelto y la lista muestra conteos `pending/confirmed/declined`

#### Scenario: Copy personalized link
- GIVEN invitado con token
- WHEN admin copia su link
- THEN produce `<site>/<slug>?invitacion=<token>`

#### Scenario: Manual status toggle persists
- GIVEN invitado `pending`
- WHEN admin cambia a `confirmed`
- THEN persiste y actualiza conteos

### Requirement: guest-admin Edge Function (Astro organizer API)
The system MUST proveer `supabase/functions/guest-admin/index.ts` — función Deno self-contained para la página organizadora del sitio Astro externo (estático, sin SSR). Auth MUST ser header `x-admin-secret` === `Deno.env.get('ADMIN_SECRET')` (401 si falta/incorrecto); usa `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` auto-inyectados (service role — bypass RLS intencional; la superficie anon pública sigue teniendo solo el RPC `get_guest_rsvp`). MUST exponer UN solo endpoint POST con `action` en el body JSON: `list { slug }` (todos los guests del slug ordenados por created_at con `id, name, cupos, status, token, created_at`), `mint { slug, lines }` (parse `nombre | campo` con cupos — lógica copiada self-contained en `parse.ts`/`token.ts`, sin importar de `src`; inserta con token único 24-char url-safe; errores por línea sin abortar), `set_status { id, status }` (valida `pending|confirmed|declined`, update, retorna la fila). MUST incluir README del función (env vars, shapes, curl).

#### Scenario: Secret-gated organizer calls
- GIVEN header `x-admin-secret` correcto
- WHEN el organizador Astro llama `list`/`mint`/`set_status`
- THEN las operaciones resuelven contra `guests` por slug (service role); header ausente/incorrecto ⇒ 401

#### Scenario: Astro mints without a novi event
- GIVEN slug propio de Astro (sin evento en novi)
- WHEN `mint` inserta líneas
- THEN se crean guests keyed por ese slug con token único y cupos por línea; `list` los retorna

#### Scenario: Invalid inputs rejected
- GIVEN `action` desconocido, `status` fuera del enum, `cupos` fuera de 1–999 o JSON malformado
- WHEN se llama la función
- THEN retorna 400 con `{ ok: false, error, code }`; `set_status` con id inexistente ⇒ 404

### Requirement: Documentation (README + ADR-0005)
The system MUST documentar la capability en `features/invitations/README.md` (tabla `guests` con `cupos`, RPC `get_guest_rsvp`, edge function `guest-admin`, núcleo puro, transporte `?invitacion=`, guard `REVOKE SELECT` anon) y crear `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md` (contrato novi⇄Astro: RPC read-only anon + transporte identidad-vía-token).

#### Scenario: Feature README updated
- GIVEN cambio implementado
- WHEN se audita documentación
- THEN `features/invitations/README.md` refleja la capability y el guard CHAR-002

#### Scenario: ADR-0005 authored
- GIVEN el RPC y transporte de token
- WHEN se crea el ADR
- THEN `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md` documenta la frontera de seguridad y el contrato

## Out of Scope
Sin `submit_guest_rsvp` (sin write anónimo de invitados), form UI de invitado, nota, sí/no/tal vez, honeypot, rate-limit, email/SMS, seating ni multi-host. Los únicos paths de escritura son el admin de novi (server actions + policy admin) y el edge function `guest-admin` (secret-authed, para el organizador Astro).