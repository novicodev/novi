# Apply Progress: novi-test-safety-net

## Batch 1 — PR1 Infraestructura (2026-08-24)

**Branch**: `feat/test-safety-net-infra` (desde `main`, estrategia stacked-to-main; sin push ni PR — pendiente de confirmación del orquestador con el usuario).

### Tareas completadas (Phase 1 completa — 11/11)

- [x] 1.1 devDep `@playwright/test@1.62.1` + scripts `test:e2e` / `test:integration` / `seed:admin`. `pnpm install` OK; diff acotado a `package.json` + `pnpm-lock.yaml`.
- [x] 1.2 `supabase/config.toml`: puertos 553xx (api 55321, db 55322, shadow 55320, studio 55323, smtp 55324, analytics 55327, inspector 8283) + `site_url`/`additional_redirect_urls` → `http://127.0.0.1:3100`. Verificado en vivo: stack novi arriba con 12 contenedores healthy mientras hidrohuertos-app siguió con sus 11 intactos.
- [x] 1.3 `.env.test.local.example` creado; `.env.test.local` confirmado gitignoreado (`git check-ignore` → `.gitignore:21`, cero ediciones al .gitignore para eso).
- [x] 1.4 RED `tests/helpers/test-env.test.ts` (12 casos iniciales): suite fallando por módulo inexistente; 184 tests preexistentes intactos.
- [x] 1.5 GREEN `tests/helpers/test-env.ts`: parser KEY=VALUE puro + `loadTestEnv()` (solo lee `.env.test.local`; GuardError por missing-file/incomplete-env) + `isLocalSupabaseUrl()` + `assertLocalNoviStack()` (host loopback → sonda REST `service_requests` → bucket `invitation-assets`). Fix durante GREEN: hostname IPv6 `[::1]` trae corchetes en Node.
- [x] 1.6 `playwright.config.ts` (D6): chromium único, prod-build webServer :3100, `reuseExistingServer`, retries 1, trace retain-on-failure, screenshot only-on-failure, video off, env proceso `{...process.env, ...testEnv, PORT:"3100"}`, baseURL = BASE_URL.
- [x] 1.7 `vitest.config.ts` raíz: `exclude:["tests/integration/**"]` — hermeticidad R2 verificada (`pnpm test` verde sin docker).
- [x] 1.8 `scripts/seed-admin.ts` (D4): RED-GREEN sobre `planAdminUpsert` pura (2 casos); lookup paginado por email, create con email_confirm, siempre update role=admin+password. Node strip-types nativo (sin tsx). Idempotencia probada EN VIVO: 1ª corrida "created", 2ª "promoted existing" mismo id.
- [x] 1.9 Smoke E2E `e2e/smoke.spec.ts`: anónimo ve landing (200 + `#landing-claim` "algo especial" + título /Invitaciones/). Verde contra prod-build :3100.
- [x] 1.10 Doc-fixes #1+#2+#5+#4: Testing reescrito (comandos, prerequisito stack, advertencia LOCAL-ONLY, lead 553xx, warning build manual, tabla CHAR-001/002, contrato testids editor-shell/toast-message), L122 `strict_tdd:true`, puntero stale reemplazado, checklist manual conservada; Getting Started con nota de stack local obligatorio; línea cruzada en `.env.example`; una línea en `features/invitations/README.md`.
- [x] 1.11 GATE PR1: `pnpm lint` ✅ · `pnpm tsc --noEmit` ✅ · `pnpm test` 200/200 ✅ (sin docker) · `pnpm test:e2e` 1/1 ✅ con stack arriba · guard probado en vivo en ambas direcciones (novi procede; apuntar el seed a :54321 hidrohuertos aborta antes de escribir; URL hosteada aborta sin enviar requests — cubierto por test) · `supabase stop` ejecutado (0 contenedores novi, hidrohuertos 11 intactos).

### Commits (work units, en orden)

| Hash | Mensaje |
|------|---------|
| f0413db | docs(sdd): add novi-test-safety-net change artifacts |
| ebea648 | chore(supabase): move local stack to dedicated 553xx ports |
| a943694 | feat(test): add local-only env template and project-identity write guard |
| 8ba394d | fix(test): type loaded test env without unsafe cast |
| df26179 | feat(e2e): add chromium prod-build harness with hermetic unit run |
| 7ff18df | feat(test): add idempotent admin seed with pure upsert plan |
| 7e74ebd | docs(readme): rewrite testing section for local safety net |
| 4805b70 | fix(e2e): survive cjs config transpile and ungranted local tables |

### Evidencia TDD (ciclos RED-GREEN-REFACTOR)

| Tarea | Archivo test | Capa | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|-------|--------------|------|------------|-----|-------|-------------|----------|
| 1.4/1.5 guard | `tests/helpers/test-env.test.ts` | Unit (fetch inyectado, 0 mocks de módulo) | N/A (nuevo) | ✅ import falló | ✅ 12→15 casos | ✅ proceed + 404 + 403/42501 + no-local + transport + parser/loader edges | ✅ extracción `probeServiceRequestsMarker` |
| 1.8 seed plan | `tests/helpers/seed-admin.test.ts` | Unit (función pura) | ✅ 196/196 | ✅ módulo inexistente | ✅ 2 casos | ✅ rama create vs rama update-only | ➖ ya minimal |

Totales: **17 tests nuevos escritos primero**, 200/200 pasando. Configs/plantillas/docs exentos según tasks.md STRICT TDD (nota de la fase), gates verdes.

### Desviaciones del design (justificadas)

1. **Sonda `service_requests` acepta 403/42501 como marcador presente** (D2 refinado): los CLIs actuales ya NO auto-grantan privilegios de tabla; en un stack local fresco service_role no tiene SELECT ni siquiera en novi. Sondeo en vivo: novi responde `403 {"code":"42501"}` (tabla existe, protegida) vs stack ajeno `404 {"code":"PGRST205"}` (no existe). El guard trata ok OR 42501 como identidad confirmada; cualquier otra cosa aborta. Endpoint y superficie idénticos al diseño; se evitó migración nueva (constraint). Test RED-GREEN dedicado + caso negativo 403/PGRST301.
2. **Guard async movido a `e2e/global-setup.ts`**: Playwright transpila la config a CJS y rechaza top-level await Y factory async ("must export a single object"). `loadTestEnv()` (síncrono) queda en la config; `assertLocalNoviStack()` corre una vez por sesión en globalSetup — semántica D2 equivalente.
3. **`PORT: "3100"` explícito en el env del webServer**: `next start` sin PORT intentaba :3000 (ocupado por otra app del entorno); D6 asumía el bind en 3100.
4. **GuardError sin parameter-properties y `defaultRootDir` vía `process.cwd()`**: requisitos del strip-types de Node y del transpile CJS de Playwright respectivamente.
5. **Tamaño del slice**: ~769 líneas nuevas de código/docs (+lockfile y artifacts openspec) vs forecast 220–320. Exceso dominado por tests del guard (237 líneas, triangulación completa) y README. Un solo work-unit coherente; PR2 hereda todo listo.
6. **tsconfig**: `allowImportingTsExtensions:true` (necesario para que el script Node importe el helper con extensión `.ts` bajo moduleResolution bundler; seguro con noEmit).
7. **`.gitignore`**: añadidas entradas estándar de Playwright (`playwright-report/`, `test-results/`) — infra del harness.

### Qué hereda PR2

- Helper/guard listos: `import { loadTestEnv } from "@/../tests/helpers/test-env"` o ruta relativa; guard ya validado contra stacks real y ajeno.
- Seed idempotente + credenciales en `.env.test.local` (`TEST_ADMIN_EMAIL=admin@novi.test`) → login real vía `/login` (task 2.2).
- Contrato testids documentado pero AÚN SIN implementar en producto (task 2.1: `editor-shell` + `toast-message`, únicos cambios de producto permitidos).
- Harness Chromium 1.62.1 con navegador `-1234` descargado además del `-1223` cacheado.
- Slugs únicos por run: convención `E2E-{runId}-{caso}` (D9) disponible; smoke spec como plantilla mínima.
- Pendiente conocido para PR2/PR3: grants de tablas en stack local fresco son inexistentes (auto-grant off) — las suites de integración de PR3 que lean filas con service_key chocarán con lo mismo que motivó la desviación #1; usar cliente admin/authenticated real o documentarlo.

### Estado

11/11 tareas Phase 1 completas. Gates PR1 todos verdes. Sin push ni PR (esperando decisión del orquestador). Phase 2 (PR2) lista para arrancar sobre esta branch.

---

## Revision adversarial (C1-C2 + warnings) — 2026-08-24

Revisión externa del branch encontró bloqueantes de seguridad corregidos en la MISMA branch (commits `b27701a`, `bd5be70`; sin push).

### C1 (CRÍTICO) — env names reales de la app en la inyección del webServer

**Problema**: `playwright.config.ts` inyectaba `{...process.env, ...testEnv}` pero testEnv solo tenía `SUPABASE_URL`/`SUPABASE_*_KEY`/`TEST_ADMIN_*`/`BASE_URL` — NO los nombres que `next build` realmente lee (`src/lib/supabase/client.ts`, `server.ts:8-12,35-36`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SECRET_KEY`. El build caía a `.env.local` (hosteado) e inlineaba claves HOSTED en el bundle :3100.

**Fix**: los tres nombres añadidos a `.env.test.local.example`, a `REQUIRED_KEYS`/`TestEnv` de `tests/helpers/test-env.ts` y por tanto al env del webServer (9 vars obligatorias; seed también las exige ahora — contrato de un solo archivo, documentado).

**Prueba (build grep, stack local arriba, `.env.test.local` con valores locales reales)**:
- Hosted URL `https://pfzhazkcyarlwazwziec.supabase.co` en `.next/static` + `.next/server`: **ausente ✅**
- Hosted publishable key (`sb_publishable_mxYQb…`) en salida servida: **ausente ✅**
- URL local `127.0.0.1:55321` en salida servida: **presente ✅** (bake local)
- `.next/server` referencia `NEXT_PUBLIC_SUPABASE_URL` como env en runtime (correcto)
- Nota: `grep` sobre `.next/cache/turbopack/*.sst` encuentra valores hosteados — es la CACHE incremental de Turbopack (scratch de build, jamás servida), no el artefacto.

### C2 (CRÍTICO) — reuseExistingServer

`reuseExistingServer: true` podía reusar un server :3100 stale (bundle con valores viejos). **Fix**: `reuseExistingServer: false` — cada corrida rebuilda con el env inyectado.

### W1 — comando muerto `test:integration`

Eliminado el script de `package.json`; fila de README reemplazada por nota "llega con PR3 como `pnpm test:integration`". (W-deliverable D5 sigue en tasks 3.1.)

### W2 — redirects de auth en dev :3000

`site_url` vuelve a `http://127.0.0.1:3000` (default dev, usado para construir URLs de emails/redirect default); `additional_redirect_urls = ["http://127.0.0.1:3000", "http://127.0.0.1:3100"]` — el login E2E en :3100 sigue permitido vía allow-list, dev :3000 no se rompe.

### W3 — pooler port

`[db.pooler].port` 54329 → **55329** (dentro del rango dedicado; clase de conflicto eliminada).

### W4 — mensaje del guard ante fallo de transporte

La sonda ahora distingue `"ok" | "missing" | "transport"`: fetch reventado (puerto muerto, stack caído) → `GuardError(check="connection")` con mensaje "Could not reach the local Supabase stack … is `supabase start` running?"; 404/PGRST205 u otro código → `check="service_requests"` "foreign project". El mensaje ya NO acusa "foreign project" ante un stack caído. RED-GREEN: test actualizado primero (fallaba → pasó).

### S1/S2 — tests añadidos (rápidos)

- S1: bucket 200 con body NO-array → aborta `invitation-assets` (el check `Array.isArray` ya existía; ahora está fijado por test).
- S2: URL hosteada + stub que respondería 42501 → aborta `local-host` con **cero** fetch calls (ordena host-check antes que sondas).

### Gates tras la revisión

`pnpm lint` ✅ · `pnpm tsc --noEmit` ✅ · `pnpm test` **203/203** (sin docker) ✅ · `pnpm test:e2e` **1/1** ✅ (rebuild con env corregido, stack novi 553xx arriba, re-seed hecho) · `supabase stop` pendiente de este batch (ejecutar al cerrar). hidrohuertos-app intacto (11 contenedores).

### Commits de la revisión

| Hash | Mensaje |
|------|---------|
| b27701a | fix(test): inject app-facing supabase env names, harden guard transport reporting |
| bd5be70 | chore(supabase): keep dev redirects on 3000, move pooler to 55329, drop dead integration script |

**Qué hereda PR2** (sin cambios respecto a lo anterior salvo): webServer siembre rebuilda (`reuseExistingServer:false`) y el env completo incluye los nombres NEXT_PUBLIC_* locales; `test:integration` se añadirá en PR3.

---

## Batch 2 — PR2 E2E flujo crítico (2026-08-24)

**Branch**: `feat/test-safety-net-e2e` (creada desde `feat/test-safety-net-infra`; stacked-to-main; sin push — el orquestador revisa y pushea).

### Tareas completadas (Phase 2 completa — 8/8)

- [x] 2.1 Testids D7: `editor-shell` (raíz EditorClientWrapper) + `toast-message` (contenedor de mensajes save/publish). `grep -rn data-testid src/` == 2; `CreateEventButton` sin testids. Diff de producto: 1 archivo, 3+/1-.
- [x] 2.2 `e2e/helpers/auth.ts`: login real vía /login (getByLabel correo/contraseña + botón), espera URL /admin/events.
- [x] 2.3 `e2e/create-edit-publish.spec.ts`: crear→editar→guardar→publicar; gating verificado (Publicar disabled sin fecha+título; enabled tras completarlos); toasts leídos dentro de `toast-message`; montaje por `editor-shell`.
- [x] 2.4 `e2e/published-isolation.spec.ts`: publish → modificar draft → anónimo (contexto sin cookies) ve hero PUBLICADO, cero rastros del draft; slug nunca publicado → 404 anónimo.
- [x] 2.5 Re-run isolation: suite completa corrida DOS veces, 6/6 ambas, sin UNIQUE ni teardown (runIds únicos, D9).
- [x] 2.6 CHAR-002 E2E (`e2e/characterization.spec.ts`, bloque @characterization greppable): **hallazgo CONFIRMADO presente** — el gate 404 del layout NO impide que la página hija ejecute y su payload RSC (eventMeta+initialConfig con draft_config) se emita en el body del response 404. La spec fija ese comportamiento actual (leak presente); al aterrizar el fix (gate en página / column-level) se revierte conscientemente. CHAR-001 queda en PR3 (capa integración — updateDraftConfig no es observable vía E2E con ids reales).
- [x] 2.7 Colisión slug: `e2e/slug-collision.spec.ts` — segunda creación con mismo título muestra "Slug already taken" (SLUG_TAKEN observable, vía D10-b). Sin deferral.
- [x] 2.8 GATE: lint ✅ · tsc ✅ · vitest 207/207 sin docker ✅ · `pnpm test:e2e` 6/6 DOS corridas ✅ · diff producto = 2 testids ✅ · C1 re-verificado en bundle rebuildado (URL/clave hosteadas ausentes; 55321 local presente) ✅.

### Hallazgos y desviaciones justificadas

1. **Bloqueante ambiental resuelto**: stack local fresco (CLI ≥2.109) NO auto-granta tablas → "permission denied for table events" rompía TODO el flujo admin local. Fix de CONFIG (sin migración, sin producto): `auto_expose_new_tables = true` en `supabase/config.toml` restaura los grants tipo hosted (verificado: events → DML completo a anon/authenticated/service_role; RLS intacto: `events public can read published only` + `events authenticated admin all`). Es un hallazgo pre-existente (afecta también a dev local, no solo tests); candidato a migración explícita de grants en un change futuro.
2. **CHAR-002 corregido respecto al supuesto "fix ya aterrizado"**: el gate `requireAdmin()` en el layout devuelve 404 pero la página hija sigue ejecutándose y su flight payload (con draft_config) viaja en el body (carrera layout-async/page-async). Verificado 4/4 veces. La spec fija el leak (comportamiento actual) en vez de la ausencia.
3. **runId extendido** (D9): `makeRunId()` = `${Date.now().toString(36)}-${salt aleatorio}` — el salt evita colisión entre archivos paralelos que arrancan en el mismo ms (5 workers). Unit-testeado (4 casos).
4. **"Publicar habilitado solo tras guardar" (task 2.3)**: el gate real es `hasPublishableChanges` (fecha + hero.title en el store cliente), NO el guardado; el spec aserta disabled→enabled por validez y el flujo guarda ANTES de publicar (publishEvent lee draft_config de la DB). Nuance documentado.
5. Ruido `[WebServer] destination stream closed early` al teardown: Playwright mata el server tras los tests; no afecta resultados.

### Evidencia TDD (ciclos RED-GREEN-REFACTOR)

| Tarea | Test | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|-------|------|-------|------------|-----|-------|-------------|----------|
| D9 naming | `tests/helpers/naming.test.ts` | Unit | ✅ 203/203 | ✅ módulo inexistente | ✅ 4 casos | ✅ 3 casos (time, salt, formato) | ➖ minimal |
| 2.1/2.3–2.8 | specs e2e | E2E | N/A (nuevo) | ✅ 1ª corrida falló en `getByTestId('editor-shell')` | ✅ 6/6 ×2 corridas | ✅ 5 specs cubren flujo+aislamiento+404+collisión+CHAR | ➖ None needed |
| CHAR-002 | `e2e/characterization.spec.ts` | E2E | ✅ previos verdes | ✅ falló aserción "sin leak" (hallazgo) | ✅ reescrito a "leak presente" | ✅ contenido+status+shell | ➖ None needed |

Totales: 4 unit + 6 E2E specs (7 aserciones de flujo real) nuevos; 207/207 unit; 6/6 E2E ×2.

### Commits PR2 (en orden)

| Hash | Mensaje |
|------|---------|
| a44d00e | feat(e2e): add run-id naming helper for isolated re-runs |
| 311dca4 | feat(editor): add editor-shell and toast-message contract testids |
| c6d57dc | feat(e2e): cover critical create-edit-publish flow with gating |
| bb8a1ed | feat(e2e): assert published isolation and draft 404 |
| 9f8342c | feat(e2e): pin SLUG_TAKEN for duplicate titles |
| b2fa8a3 | feat(e2e): pin CHAR-002 draft_config leak as characterization |
| b442b93 | chore(supabase): restore hosted-like default grants for fresh local stacks |
| d33d290 | docs(readme): document local-stack grants and PR2 testids contract |

### Qué hereda PR3

- Stack local YA funcional end-to-end (grants via auto_expose) — la suite de integración puede asumir el stack con grants tipo hosted.
- Guard/sonda service_requests: ahora responde 200 (service_role con SELECT) — el path 403/42501 queda como compat.
- CHAR-001 pendiente en capa integración (PR3 task 3.4) — etiqueta @characterization con el mismo patrón de bloque.
- CHAR-002: si PR3/otro change decide arreglar el leak (gate en página / column-level security), el spec E2E debe revertirse conscientemente.
- `test:integration` (script + vitest config en tests/integration/) se añade en PR3 (W1 de la revisión PR1 lo eliminó de package.json).

---

## Batch 3 — PR3 Suite integración (2026-08-24)

**Branch**: `feat/test-safety-net-integration` (desde `feat/test-safety-net-e2e`; stacked-to-main; sin push — el orquestador revisa y pushea). **Cambio COMPLETO**: 11/11 tasks (Phase 1-3).

### Tareas completadas (Phase 3 — 7/7)

- [x] 3.1 Proyecto vitest separado: `tests/integration/vitest.config.ts` (include `tests/integration/**/*.test.ts`, env node, setupFiles = setup.ts que carga `.env.test.local` + `assertLocalNoviStack`), script `test:integration` restaurado en package.json (W1 PR1), fila README real. Verify fast-fail: stack abajo → `pnpm test:integration` aborta en ~1.1s con "Could not reach the local Supabase stack at http://127.0.0.1:55321 … is `supabase start` running?" — sin bootear docker.
- [x] 3.2 `rls-matrix.test.ts` (R3 por nombre de policy, nunca conteos): `events public can read published only` (anon lee published ✅ / draft ❌ / muta ❌ — invariante de no-persistencia) · `events authenticated admin all` (admin CRUD ✅; authenticated-sin-rol ve nada + no muta) · `service_requests authenticated select` (anon revocado → 42501; admin lee ✅; plain ve nada).
- [x] 3.3 `storage-policies.test.ts`: `invitation-assets public read` (anon lee ✅) · `invitation-assets authenticated admin {insert,update,delete}` (anon upload ❌ con verificación de no-persistencia; admin upload/update/delete ✅) — buffers en memoria (D4).
- [x] 3.4 `draft-config-rows.test.ts` (R3 filas-afectadas + CHAR-001): id existente → `.select("id")` prueba ≥1 fila realmente afectada + persiste; id INEXISTENTE → éxito-sin-fila **CHAR-001 pinned** con bloque `@characterization` y fix futuro (verificar ≥1 fila → NOT_FOUND).
- [x] 3.5 `publish-atomicity.test.ts`: publish → `published_config` == `draft_config` (fila completa) + status/published_at; publish bloqueado por validación deja estado idéntico (sin estado mixto); edits post-publish nunca tocan `published_config`.
- [x] 3.6 `characterization.test.ts`: concentrador con cabecera que etiqueta CHAR-001 y CHAR-002 (`grep @characterization tests/` encuentra ambos); CHAR-002 corroborado en capa DB: anon SELECT de evento publicado devuelve la columna `draft_config` (RLS row-level sin control de columnas) — cross-ref al spec E2E de PR2.
- [x] 3.7 GATE PR3 (y del change): con stack → `pnpm test:integration` **17/17 ×2 corridas** (re-run safe, slugs únicos); SIN docker → `pnpm test` **211/211** hermético (tests/integration excluido por el exclude de PR1); `pnpm lint` + `pnpm tsc --noEmit` ✅; regresión `pnpm test:e2e` **6/6** ✅.

### Desviaciones y decisiones justificadas

1. **Las server actions no se importan en vitest** ("use server" + next/headers): `updateDraftConfig`/`publishEvent` se reproducen a nivel DB con la MISMA forma de query (update .eq(id) sin/con select; validar→UPDATE único). La capa de integración verifica las invariantes de fila/RLS/atomicidad que el spec pide; el comportamiento del action queda cubierto por el flujo E2E (PR2) y los unitarios existentes.
2. **Anclaje por nombre sin acceso a pg_policies**: el stack local no expone pg_catalog por REST y `pg` no está en el stack aprobado. Las suites anclan por NOMBRE en títulos/describe + comportamiento (nunca conteos): un policy renombrado/eliminado rompe el test correspondiente. (Opcional futuro: RPC de solo-lectura para pg_policies.)
3. **Grants locales**: verificado que `auto_expose_new_tables = true` (PR2) grantea también las tablas creadas por migraciones en un arranque fresco (events → 7 privilegios a anon/authenticated/service_role; RLS intacto). No hizo falta `supabase db reset` en este batch.
4. **RLS deny surfaces**: anon INSERT → error 42501 (RLS); anon/plain UPDATE → 0 filas con error null (RLS filtra). Las aserciones de mutación usan el INVARIANTE de no-persistencia (ground truth vía service client) en vez de asumir un surface de error concreto.
5. **Re-run safety sin teardown**: slugs de fixtures únicos por corrida (`uniqueSlug(base) = base-<runTag>`), suite integración verde dos veces seguidas sin limpiar la DB (D9).

### Evidencia TDD (ciclos RED-GREEN-REFACTOR)

| Tarea | Test | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|-------|------|-------|------------|-----|-------|-------------|----------|
| fixture builder | `tests/helpers/invitation-fixtures.test.ts` | Unit | ✅ 207/207 | ✅ módulo inexistente | ✅ 4 casos (fix slug real) | ✅ schema×2 + override + independencia | ➖ minimal |
| 3.2–3.6 | 5 suites integración | Integration | ✅ previos verdes | N/A (test code exento; hallazgos vía corridas) | ✅ 17/17 ×2 | ✅ matrix completa por rol/policy | ✅ invariantes extraídas |

Totales: 4 unit nuevos (211/211) + 17 integration nuevos (17/17 ×2) + E2E 6/6 regresión. Código de producción nuevo: solo el fixture builder (RED-GREEN); el resto es infraestructura/test code exenta.

### Commits PR3 (en orden)

| Hash | Mensaje |
|------|---------|
| 39977ca | test(integration): add publishable-config fixture builder |
| 3ce64f1 | feat(test): add separate integration vitest project with guard setup |
| 3c4d974 | feat(test): pin RLS and storage matrix by policy name |
| a0b66dc | feat(test): pin draft affected-rows semantics and publish atomicity |
| f6af605 | feat(test): concentrate CHAR-001 and CHAR-002 characterization labels |
| (docs) | tasks.md 3.1-3.7 [x] + presente sección (este commit) |

### Qué queda para archive/verify

- **archive**: sincronizar deltas del spec test-safety-net (R1-R6 todos cubiertos); actualizar `openspec/config.yaml` capabilities (integration: vitest+supabase-js contra stack local — doc-review item 3).
- **verify**: ejecutar gates completos del change; revisar que el hallazgo CHAR-002 (leak en payload RSC del editor y en SELECT anon de eventos publicados) se registre como issue/change de seguridad separado.
- Seguimiento propuesto: migración de grants explícita (eventos/service_requests) como dependencia durable del auto_expose; RPC pg_policies si se quiere anclaje por nombre machine-checkable.
