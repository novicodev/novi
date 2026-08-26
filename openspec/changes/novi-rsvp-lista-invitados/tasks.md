# Tasks: Lista de Invitados RSVP — MVP Flujo B (manual, sin formulario)

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~800–1,200 (A:100–150 · B:250–350 · C:150–250 · D:300–450) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR1(A) → PR2(B) → PR3(C) → PR4(D), stacked-to-main |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| A | Migrations + RLS + anon RPC + integration matrix | PR 1 | base=main; self-contained, additive; pins 42501 permanently |
| B | Pure core `src/lib/guest-rsvp/` + units | PR 2 | base=main (independent of A); zero framework imports |
| C | `/[slug]` carve-out + island props + public e2e | PR 3 | base=main after A (uses RPC); revert-safe wiring |
| D | Admin guests section + actions + admin e2e + docs | PR 4 | base=main after A+B+C; docs (README + ADR-0005) |

## Slice A — Migraciones + RLS + RPC + integración

- [x] **A1** `supabase/migrations/20260825000001_create_guests.sql` — tabla `guests` (FK events cascade, token ≥24 url-safe UNIQUE, name 1..120, email/phone opt, status CHECK pending|confirmed|declined, triggers updated_at, índices event_id+token), RLS enable, `revoke all from anon, authenticated`, `REVOKE SELECT FROM anon` explícito, policy admin all. **RED test**: anon `select(*) from guests` → 42501.
- [x] **A2** `supabase/migrations/20260825000002_guest_rsvp_get.sql` — `get_guest_rsvp(p_token)` SECURITY DEFINER `set search_path=public`, join guests+events filtro `status='published'`, `revoke execute from public, authenticated` + `grant execute to anon`. **RED test**: anon rpc token válido published → fila.
- [x] **A3** `tests/integration/rls-matrix.test.ts` (Mod) — casos: anon select→42501 (pin), anon rpc happy published, empty unknown token, empty draft event, plain-user 0 filas, admin CRUD + toggle. **RED test**: cada aserción antes de su green.
- Dep: A1→A2→A3. Slice A.

## Slice B — Núcleo puro + units

- [x] **B1** `src/lib/guest-rsvp/types.ts` — `GuestStatus`, `GuestContact`, `GuestIdentity`, `GuestRow`. **RED test**: tipado compila (tsc).
- [x] **B2** `src/lib/guest-rsvp/token.ts` — `generateToken()` 24+ url-safe (`crypto.getRandomValues`), `validateToken`, `isTokenShape`. **RED test**: longitud/entropía/unicidad; rechaza <24.
- [x] **B3** `src/lib/guest-rsvp/schemas.ts` — `GuestInputSchema` (name 1..120, email/phone opt), `GuestStatusSchema`. **RED test**: zod parse valida/falla según spec.
- [x] **B4** `src/lib/guest-rsvp/bulk-parse.ts` — `parseGuestLines(textarea)` → `{items, errors[]}` por línea, sin throw parcial. **RED test**: escenario `:60-63` (3 líneas, error por fila).
- [x] **B5** `src/lib/guest-rsvp/get-guest-by-token.ts` — `getGuestByToken(client, token)` con `SupabaseClient` inyectado (mock `client.rpc`). **RED test**: mock assert arg+map resultado.
- [x] **B6** `src/lib/guest-rsvp/build-rsvp-link.ts` — `buildRsvpLink(siteUrl, slug, token)` → `<site>/<slug>?invitacion=<token>`. **RED test**: formato exacto.
- Dep: B1→B2..B6 (independientes tras B1). Cero imports React/Next/`@/lib/supabase/*`. Slice B.

## Slice C — `/[slug]` carve-out + islas + e2e público

- [x] **C1** `src/invitations/shared/components/{GuestGreeting,WhatsAppRSVP}.tsx` (Mod) — prop `identityName?: string|null`; greeting prefiere identityName, whatsapp `identityName ?? guest`; `?guest=` intacto. **RED test**: unit/e2e personalización.
- [x] **C2** `src/app/[slug]/page.tsx` (Mod) — `searchParams: Promise<{invitacion?}>` (await); si token válido vía `getGuestByToken` (client anon server-side) inyecta `guestName` a islands; ausente/inválido ⇒ render idéntico, nunca `notFound()`. **RED test**: e2e valid-token.
- [x] **C3** `e2e/public-invitation-token.spec.ts` (New) — valid-token personaliza greeting+prefill; invalid/absent degrada idéntico sin error; `?guest=` sigue ok. **RED test**: e2e red antes de green.
- Dep: C1→C2→C3; C2 requiere A (RPC) y B (núcleo). Slice C.

## Slice D — Admin guests + actions + e2e + docs

- [x] **D1** `src/lib/validation/guests.ts` + `src/lib/actions/guests.ts` (New) — `ActionResult<T>` (patrón events.ts), `createGuests`/`listGuests`/`updateGuestStatus` con `getAuthorizedClient()`; usa schemas del núcleo. **RED test**: unit actions mock.
- [x] **D2** `src/app/(admin)/admin/events/[id]/guests/` (New) — `page.tsx` RSC lista+conteos por status; islands `MintGuestsForm.tsx`, `GuestStatusToggle.tsx`, `CopyLinkButton.tsx`. **RED test**: admin e2e mint/toggle/counts.
- [x] **D3** `e2e/admin-guests.spec.ts` (New) — mint textarea con error por línea, lista+conteos, copy link `<site>/<slug>?invitacion=<token>`, toggle persiste+conteos. **RED test**: e2e red.
- [x] **D4** Docs — update `features/invitations/README.md` (tabla, RPC, núcleo, `?invitacion=`, guard REVOKE SELECT); create `docs/adr/0005-shared-readonly-anon-rpc-token-transport.md`; sync root `README.md` (modelo/rutas/ADR). **RED test**: doc-review gate.
- Dep: D1→D2→D3; D4 al final; requiere A+B+C. Slice D.

## Orden de implementación

A1→A2→A3 → B1→B2→B3→B4→B5→B6 → C1→C2→C3 → D1→D2→D3→D4. A y B son paralelizables (base=main independientes); C depende de A+B; D depende de todos.

## Amendment (2026-08-25) — guests decoupled to slug context (forward migrations)

El proyecto Astro externo es la superficie de producción activa y necesita la lista compartida SIN crear eventos novi. Los invitados se desacoplan del FK `events` y se keyan por `slug` (contexto de página). Cambios aplicados como forward migrations sobre la rama actual (`feat/guest-rsvp-admin`), sin reescribir historia:

- [x] **A5** `supabase/migrations/20260825000003_guests_slug_context.sql` (New) — backfill `slug` desde el evento, `alter column slug set not null`, `drop constraint guests_event_id_fkey`, `drop column event_id`, `create index idx_guests_slug`. Documenta huérfanos (evento borrado ⇒ guests sobreviven).
- [x] **A6** `supabase/migrations/20260825000004_guest_rsvp_slug.sql` (New) — `drop function` (CREATE OR REPLACE no cambia return type) + `get_guest_rsvp(p_token)` retorna `TABLE(guest_name text, slug text)`, sin join a events, sin filtro published; mismo SECURITY DEFINER / search_path / guard `{24,64}` / grants anon-only.
- [x] **A3 (Mod)** — matrix guests: happy path `{guest_name, slug}`; draft-token-empty y status-flip reemplazados por "resuelve sin importar status del evento" (publication es del page); cascade test reemplazado por orphan-survival (guests sobreviven al delete del evento). Se mantienen: anon select→42501, unknown token vacío, malformed vacío, authenticated rpc→42501, admin CRUD.
- [x] **B1/B5 (Mod)** — `GuestIdentity` → `{name, slug}`, `GuestRow` sin `event_id`; `getGuestByToken` mapea `{guest_name, slug}`; `resolveIdentityName` bindea `slug === pageSlug`. Units actualizados.
- [x] **C2 (Mod)** — comentario del page (el gate `status='published'` del page es el control de publicación; el RPC ya no filtra). Bind via `resolveIdentityName` con el slug del page.
- [x] **D1 (Mod)** — acciones admin slug-derived: `createGuests` resuelve slug del evento primero e inserta `slug`; `listGuests` filtra por `slug = event.slug`; `updateGuestStatus` intacta por guestId. NOT_FOUND por evento no resoluble (reemplaza el mapeo FK 23503). Units actualizados.
- [x] **D3 (Mod)** — seeds e2e usan `slug` en vez de `event_id` (public-invitation-token + admin-guests).
- [x] **D4 (Mod)** — spec guest-rsvp (data model slug, RPC `(guest_name, slug)` sin join ni published, admin slug-derived, huérfanos), ADR-0005 (Consequences: slug key para Astro sin eventos novi + huérfanos), README invitations.

## Amendment 2 (2026-08-25) — cupos column + guest-admin Edge Function (Astro organizer)

Segundo amendment: (1) columna `cupos` (asientos por invitado) y (2) Edge Function `guest-admin` para la página organizadora del sitio Astro externo (estático, sin SSR). Forward migrations/código sobre la rama actual, sin reescribir historia.

- [x] **A7** `supabase/migrations/20260825000005_guests_cupos.sql` (New) — `add column cupos integer not null default 1 check (cupos between 1 and 999)`; aplicada al stack local. **RED test**: integración (insert/select cupos falla antes de la migración).
- [x] **B1/B3/B4 (Mod)** — `GuestRow` + `GuestInput` con `cupos` (int); `GuestInputSchema` cupos zod int min 1 max 999 default 1; `parseGuestLines` acepta `nombre | cupos` (dígitos puros = cupos, default 1; email/teléfono intactos; errores por línea para cupos inválidos `abc`, `0`, `-2`). Units actualizados (schemas/bulk-parse/types).
- [x] **D1 (Mod)** — `createGuests` inserta `cupos`; `listGuests` selecciona `cupos`. Units actualizados.
- [x] **E1** `supabase/functions/guest-admin/index.ts` (New) — Deno self-contained: auth header `x-admin-secret` vs `ADMIN_SECRET` (401), service role auto-inyectado (bypass RLS intencional), `action` en body: `list {slug}`, `mint {slug, lines}` (parse con cupos + token 24-char copiados self-contained en `parse.ts`/`token.ts`), `set_status {id, status}` (valida enum, 404 si no existe). CORS para preflight. Verificado local vía `supabase functions serve --no-verify-jwt` + curl (401/400/404/200 + mint/list/set_status contra stack local).
- [x] **E2** `supabase/functions/guest-admin/README.md` (New) — env vars (ADMIN_SECRET; SUPABASE_URL/SERVICE_ROLE_KEY auto-inyectados), shapes, curl, deploy `--no-verify-jwt`, notas de seguridad.
- [x] **E3** `tests/guest-admin-parse.test.ts` (New) — vitest de la lógica pura copiada (`parseGuestLinesWithCupos`, `generateToken`/`isTokenShape`) sin deps Deno. **RED test**: imports a módulos inexistentes antes de crearlos.
- [x] **E4** `tsconfig.json` (Mod) — excluye `supabase/functions` (código Deno fuera del programa tsc del app Next; los módulos puros se typecheckean vía el import del test).
- [x] **D4 (Mod)** — spec guest-rsvp (cupos en data model + bulk-parse `nombre | cupos`, requirement Edge Function con escenarios), tasks.md, README invitations.

## Amendment 3 (2026-08-25) — friendly mint separators (`;` primary)

Separadores amigables en el textarea de mint: `;` (primario — misma tecla que la coma en teclados es, CSV es estándar), `|` (compat), tab (pegado de planillas) y `,` SOLO cuando el texto después es un entero puro (cupos). Cualquier otra coma queda en el nombre (protege "Apellido, Nombre"); `, N` fuera de rango reporta "Cupos inválido" (el split ocurre, la validación de rango falla). Lógica aplicada IDÉNTICA en ambos parsers.

- [x] **B4 (Mod)** — `splitLine()` con scan de prioridad en `src/lib/guest-rsvp/bulk-parse.ts`; campo con semántica previa (email/teléfono/cupos, vacío → cupos 1). **RED test**: 6 casos nuevos en `bulk-parse.test.ts` (`Ana; 3`, `Rodríguez, María` no split, `Pérez, 3` split, `Ana, 0` error cupos, tab, `|` compat).
- [x] **E3 (Mod)** — espejo idéntico en `supabase/functions/guest-admin/parse.ts` (copy self-contained). **RED test**: 2 casos nuevos en `tests/guest-admin-parse.test.ts`.
- [x] **D2 (Mod)** — placeholder/ayuda de `MintGuestsForm.tsx`: "Formato: nombre; teléfono, email o cupos (también | y ", N")"; placeholder `Ana María; +54 11 5555\nJuan; 3\nMaría; ana@x.com`.
- [x] **D4 (Mod)** — spec (separadores con prioridad + escenario "Separator priority protects names with commas"), README edge function (formato mint + prioridad), README invitations.

## Amendment 4 (2026-08-25) — per-guest treatment (gender salutation)

Saludo por tratamiento para que la invitación Astro diga "Querida/Querido/Querida familia/Queridos": columna `treatment` nullable (`a|d|fam|grupo`), tercer segmento opcional en el mint. NULL = el frontend infiere (FLIA/FAMILIA → familia; si no femenino).

- [x] **A8** `supabase/migrations/20260825000006_guests_treatment.sql` (New) — `add column treatment text check (treatment in ('a','d','fam','grupo'))` (nullable). Aplicada al stack local.
- [x] **A9** `supabase/migrations/20260825000007_guest_rsvp_treatment.sql` (New) — `drop function` (CREATE OR REPLACE no cambia return type) + RPC retorna `TABLE(guest_name text, slug text, treatment text)`; mismo SECURITY DEFINER / search_path / guard `{24,64}` / grants anon-only. Aplicada al stack local.
- [x] **B1/B3/B4/B5 (Mod)** — `GuestTreatment`/`GUEST_TREATMENTS` en types; `GuestRow`/`GuestIdentity` con `treatment: string | null`; `GuestInputSchema` treatment zod enum nullable optional; `parseGuestLines` tercer segmento `a|d|fam|grupo` case-insensitive (se guarda minúscula; inválido ⇒ error "Tratamiento inválido"); `getGuestByToken` mapea `{guest_name, slug, treatment}`. Units actualizados (types/schemas/bulk-parse/get-guest-by-token).
- [x] **D1 (Mod)** — `createGuests` inserta `treatment` (`item.treatment ?? null`); `listGuests` selecciona `treatment`. Units actualizados.
- [x] **E1/E3 (Mod)** — edge `parse.ts` espejo idéntico del tercer segmento; `index.ts` mint inserta `treatment` y list la selecciona (set_status response sin cambios). Tests en `tests/guest-admin-parse.test.ts`.
- [x] **A3 (Mod)** — matrix: RPC happy path ahora `{guest_name, slug, treatment}` (seed publicado con `treatment: 'a'`, borrador NULL); nuevo test de columna treatment (default NULL, `fam` round-trip, CHECK rechaza `señora`).
- [x] **D2 (Mod)** — MintGuestsForm hint/placeholder `nombre; cupos; a|d|fam|grupo` (tratamiento opcional).
- [x] **D4 (Mod)** — spec (treatment en data model + escenario "Reject invalid treatment", RPC `(guest_name, slug, treatment)`, bulk-parse tercer segmento), README edge function (formato + campo treatment), README invitations, tasks.md.
