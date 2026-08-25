# Exploration: fix-char002-draft-leak

> Cierre del hallazgo de seguridad CHAR-002 (fuga de `draft_config` a visitantes anónimos), confirmado en el change `novi-test-safety-net` y pinneado por dos characterization tests. Esta fase es solo investigación: no se implementa nada.

## Decisión ejecutiva

**Aplicar dos capas independientes, ambas baratas:**
1. **Column-level security (fix principal, cierra ambas vías):** `revoke select (draft_config) on public.events from anon` en una migración nueva. Patrón ya probado en este repo con `service_requests` (REVOKE/GRANT por columna a mano). Cierra la fuga a nivel DB **y** de paso el payload RSC del editor (el fetch anon de `draft_config` falla con 42501 antes de streamear props).
2. **Gate en la propia página del editor (defensa en profundidad, cierra la vía RSC por construcción):** usar `getAuthorizedClient()` en `edit/page.tsx` ANTES del fetch, como ya hacen todas las Server Actions (`events.ts`, `service-request-admin.ts`). Hoy la página es el único lugar del admin que usa `createClient()` sin gate propio.

No se necesita vista publicada ni split de tablas. El gate del layout (`requireAdmin()` en `(admin)/layout.tsx`) se conserva: sigue produciendo el shell 404; lo que se corrige es que la página hija ya no streamée `draft_config` (ni por fetch fallido ni por gate propio).

## Estado actual (hechos verificados en código)

### Vía 1 — Payload RSC de la ruta del editor
- `src/app/(admin)/layout.tsx:8` — gate fail-closed `requireAdmin()` → `notFound()`. **El único gate del route group.**
- `src/app/(admin)/admin/events/[id]/edit/page.tsx` — server component `force-dynamic` que:
  - usa `createClient()` (anon key + cookies, **sin** `getAuthorizedClient`),
  - hace `select("id, slug, name, template, status, draft_config, updated_at")` **incondicionalmente**,
  - pasa `initialConfig` (= `draft_config` parseado) a `EditorClientWrapper` como props serializables en el RSC payload.
  - **No hay ningún check de autorización en la página.** Para un anónimo, RLS permite leer la fila si `status='published'` → el fetch resuelve → el payload con `draft_config` viaja.
- **Por qué el gate no frena el stream (inferencia alta, 4/4 observaciones E2E pinneadas):** carrera de streaming layout-async/page-async — el fetch de la página resuelve y su payload se emite antes de que el `await requireAdmin()` del layout rechace con `notFound()`. El shell HTML no se renderiza (status 404, sin `editor-shell`), pero el body del response 404 contiene el config completo del borrador (assert del E2E: `draftMarker` presente).
- `src/proxy.ts` (middleware) solo refresca cookies Supabase (`updateSession`) — no corta nada; no participa del fix.

### Vía 2 — SELECT anon directo en `events`
- RLS vigente (`20260823000002_lock_down_internal_events.sql`):
  - `events public can read published only` — `for select to anon using (status = 'published')` → **row-level únicamente; devuelve TODAS las columnas**, incluida `draft_config`.
  - `events authenticated admin all` — admin autenticado con `app_metadata.role='admin'`.
- No existe ningún `GRANT`/`REVOKE` sobre `events` en ninguna migración. `supabase/config.toml:26` tiene `auto_expose_new_tables = true` → el rol `anon` recibe el grant por defecto de tabla (SELECT de todas las columnas); RLS solo filtra filas.
- `service_requests` **sí** usa el patrón de grants por columna (ver abajo) — es el precedente interno del fix.

### Alcance exacto del leak
- **Solo eventos `published`:** los drafts quedan filtrados por RLS row-level (test `rls-matrix`: anon lee 0 filas de un draft). Conocer el slug/id de un **draft** no expone nada (404/empty).
- El `draft_config` de un evento publicado es el estado de trabajo: puede divergir del publicado (el E2E planta un marcador de draft DESPUÉS de publicar) y puede contener copy/imágenes/section content aún no aprobado. No es PII directa, pero es estado interno confidencial.
- **Otros datos sensibles en el payload del editor:** no hay — el payload es `eventMeta` + `initialConfig` + `eventName`/`eventStatus`. No viajan `service_requests`, emails ni contactos.
- `service_requests`: ya blindado por completo — `revoke select, update, delete from anon, authenticated` + políticas admin (`20260823000001`, `20260824000003`) + grants por columna para insert. El test `rls-matrix` ya espera 42501 para anon. Las páginas `/admin/requests*` van por acciones con `getAuthorizedClient()` — la misma carrera de streaming existe estructuralmente pero no hay nada que fugar (el fetch anon falla 42501 → la acción retorna failure → `notFound()` sin payload).

### Patrón de grants por columna ya probado en el repo
- `20260823000001_create_service_requests.sql` y `20260824000005_close_service_request_anonymous_insert.sql` usan `revoke ... (columnas)` / `grant insert (columnas) to anon/service_role`. El rls-matrix confirma comportamiento PostgREST esperado (42501). **El fix propuesto no introduce técnica nueva.**

## Opciones evaluadas

| Opción | Pros | Contras | Complejidad |
|---|---|---|---|
| **a. Gate en la página del editor** (`getAuthorizedClient()` antes del fetch → `notFound()`) | Cierra la vía RSC por construcción; alinea la página con el patrón de las Server Actions; independiente del estado de la DB | No cierra la fuga DB directa (anon puede consultar `draft_config` por PostgREST con la anon key) | Baja (~5 líneas) |
| **b. Column-level security** (`revoke select (draft_config) on public.events from anon`) | Cierra AMBAS vías: el fetch del editor anon falla 42501 antes de streamear, y el select directo falla 42501; patrón ya probado con `service_requests`; service_role no se afecta (bypasea grants, y en app solo se usa para el intake de `service_requests`, nunca lee `draft_config`); rollback simétrico | PostgREST expande `select=*` solo a columnas concedidas (draft_config desaparece del `*` anon) y `select=draft_config` explícito da 42501 — hay que verificar ambos en el test de integración local | Baja (1 migración + tests) |
| **c. Vista publicada** (`published_events` con solo columnas públicas) | Frontera limpia a nivel DB | Redundante: la ruta `/[slug]` ya selecciona solo `published_config` y (b) ya lo hace cumplir en DB; agrega segundo source of truth, endpoint PostgREST nuevo y churn de código | Media |
| **d. Split de tablas draft/published** | Separación física total | Rompe el publish atómico (`UPDATE published_config = draft_config`, pinneado en `publish-atomicity.test.ts`); migración de datos pesada; nada lo exige | Alta |

**Recomendación: (b) como fix principal + (a) como defensa en profundidad.** (b) es el fix de seguridad real (DB-enforced, cierra ambas vías de forma independiente de la app); (a) protege contra drift futuro (p. ej. si una migración futura re-grantea la columna, o se agrega una columna sensible nueva y nadie repite el revoke) y corrige la inconsistencia de patrón. Ambas juntas están muy por debajo del presupuesto de 400 líneas de review.

## Migración y rollback (obligatorio por config.yaml)

- **Nueva migración:** `supabase/migrations/20260824000006_revoke_anon_events_draft_config.sql` (la última existente es `20260824000005`; no hay dependencias en conflicto — toca privileges, no policies, ortogonal a RLS).
  ```sql
  -- CHAR-002 fix: anon pierde lectura de draft_config a nivel columna.
  revoke select (draft_config) on public.events from anon;
  ```
  - **NO revocar de `authenticated`**: el editor admin corre bajo ese rol y necesita `draft_config`.
  - Comentario en la migración advirtiendo: no re-grantear la columna a anon (vigente hasta la migración de grants explícita planeada para `auto_expose_new_tables`, antes 2026-10-30).
- **Rollback:** `grant select (draft_config) on public.events to anon;` (simétrico, una línea).
- Verificación en stack local (`pnpm test:integration` contra el stack local 553xx) ANTES de considerar aplicada.

## Tests a revertir / transformar

1. `tests/integration/characterization.test.ts` (CHAR-002 DB layer) — **invertir**: anon `select("draft_config")` sobre evento publicado → `error` no nulo (42501); anon `select("id, status, published_config")` sigue funcionando; admin sigue leyendo `draft_config`. Actualizar el docblock `@characterization` y la tabla espejo del README (CHAR-002 deja de estar pinneado → fila marcada como corregida o eliminada).
2. `e2e/characterization.spec.ts` (CHAR-002 RSC payload) — **invertir**: anon golpea la URL del editor → 404, sin `editor-shell`, y `draftMarker` **NO** presente en `page.content()` (assert de no-fuga). Renombrar el describe a algo como "CHAR-002 fixed regression" y actualizar el header.
3. `openspec/specs/test-safety-net/spec.md` — el requirement "Characterization Tests Pin Known Findings" ya anticipa este momento (escenario "Future fix forces conscious update"); el delta spec del change debe declarar CHAR-002 resuelto y las aserciones invertidas (sync en archive).

## Tests nuevos que cubren la regresión

- **Integración (núcleo del fix, TDD):** en `rls-matrix` o suite nueva —
  - anon `select=draft_config` → error 42501 (fuga DB cerrada);
  - anon `select=*` no incluye `draft_config` (verificación del comportamiento PostgREST);
  - anon `select(id,status,published_config)` sigue OK (público intacto);
  - admin `select=draft_config` OK (editor intacto, guard contra revocar del rol equivocado);
  - service_role sigue leyendo todo (ground truth intacto).
- **E2E:** el E2E invertido cubre la regresión del streaming (marcador ausente en body 404).
- **Unitario:** solo si se extrae un helper para el gate del editor (p. ej. `loadEventForEditor(id)` que gatea primero); la lógica de `getAuthorizedClient()` ya es visible/unit-testable. Si la página queda delgada (gate inline), E2E + integración son suficientes.

## Riesgos

- **Comportamiento PostgREST con columna revocada** (42501 en select explícito, omisión en `select=*`): verificar primero con el test de integración invertido en stack local antes de aplicar la migración a cualquier entorno compartido.
- **Revocar del rol equivocado** (`authenticated`) rompería el editor admin: revocar solo de `anon`; el test de integración "admin lee draft_config" lo protege.
- **Carrera de streaming sutil:** el gate de página debe ir ANTES del fetch; si se coloca después, no ayuda. El E2E invertido lo prueba empíricamente.
- **Drift de grants futuro:** `auto_expose_new_tables=true` y la migración de grants explícita planeada (antes 2026-10-30) podrían re-exponer columnas; documentar el patrón (revoke por columna para anon) en la migración y en el delta spec.

## Ready for Proposal

**Sí.** La propuesta debe fijar: (1) migración `20260824000006` con revoke por columna + rollback simétrico; (2) gate `getAuthorizedClient()` en `edit/page.tsx` antes del fetch; (3) inversión consciente de los dos characterization tests (integración y E2E) + tests nuevos de regresión; (4) actualización del requirement CHAR-002 en test-safety-net al archivar. Alcance acotado, sin vista publicada ni split de tablas.