# Verify Report: novi-test-safety-net

**Change**: novi-test-safety-net
**Mode**: Strict TDD (vitest runner activo) — módulo strict-tdd-verify cargado
**Branch**: `main` (sync, merges PR #24, #25, #26, #28 — 4 PRs del change presentes)
**Fecha**: 2026-08-24

## Completeness

| Métrica | Valor |
|---------|-------|
| Tareas totales | 11 |
| Tareas completas | 11 |
| Tareas incompletas | 0 |
| Fases | PR1 infra (11/11) · PR2 E2E (8/8) · PR3 integración (7/7) |

## Gates en main (ejecución real)

| Gate | Resultado | Evidencia |
|------|-----------|-----------|
| `pnpm lint` | ✅ 0 errores, 2 warnings | warnings: unused vars en `rls-matrix.test.ts:190` y `publish-atomicity.test.ts:18` (tests) |
| `pnpm tsc --noEmit` | ✅ limpio | exit 0 |
| `pnpm test` (hermético) | ✅ **211/211** (40 files, 1.51s) | corrido SIN docker ni stack — tests/integration excluido por `exclude` en vitest.config.ts |
| Fast-fail sin stack | ✅ **1.0s** | `pnpm test:integration` sin stack aborta con "Could not reach the local Supabase stack at http://127.0.0.1:55321 … is `supabase start` running?" — 0 tests, sin bootear docker |
| `pnpm test:integration` (stack 553xx) | ✅ **17/17 ×2** | RLS matrix + storage + filas + atomicidad + characterization |
| `pnpm test:e2e` (prod-build :3100) | ✅ **6/6 ×2** | flujo crítico + aislamiento + 404 + colisión + CHAR-002 + smoke |
| Teardown | ✅ 0 contenedores novi, hidrohuertos 11 intactos | cero interferencia cross-project (R1) |

Coverage: ➖ no disponible (sin @vitest/coverage-v8) — informativo, no bloqueante.

## Matriz de cumplimiento spec (R1–R6)

| Req | Escenario | Test (archivo > caso) | Resultado |
|-----|-----------|------------------------|-----------|
| R1 Guard | Correct stack proceeds | `test-env.test.ts` > "allows operating when the local novi markers respond" + "accepts permission-denied (42501)" | ✅ COMPLIANT |
| R1 Guard | Foreign project aborted | `test-env.test.ts` > "aborts writes when service_requests is missing" + "aborts writes when the invitation-assets bucket is missing" | ✅ COMPLIANT |
| R1 Guard | Non-local URL aborted | `test-env.test.ts` > "rejects hosted or malformed URLs" + "rejects a hosted URL even when the stack would answer 42501 (host check first)" + "aborts non-local URLs before sending any request" + "reads ONLY .env.test.local" | ✅ COMPLIANT |
| R2 Hermetic | Unit run stays hermetic | `vitest.config.ts` exclude `tests/integration/**` + `pnpm test` 211/211 sin docker (medido con stack abajo) | ✅ COMPLIANT |
| R2 Hermetic | Integration runs explicitly | `pnpm test:integration` 17/17 ×2 contra stack real 553xx | ✅ COMPLIANT |
| R3 Matriz | Matrix enforced by policy name | `rls-matrix.test.ts` (events `public can read published only`: anon pub ✅/draft ❌/muta ❌; `authenticated admin all`: admin CRUD ✅, auth-sin-rol ❌) + `storage-policies.test.ts` (`invitation-assets`: anon upload ❌ verificado por no-persistencia, admin insert/update/delete ✅) | ✅ COMPLIANT |
| R3 Matriz | Draft save verifies affected rows | `draft-config-rows.test.ts` > "persisting a valid draft for an EXISTING id really affects ≥1 row" (.select prueba fila real) | ✅ COMPLIANT |
| R3 Matriz | (cuerpo) publish atómico | `publish-atomicity.test.ts` > `published_config` == `draft_config` (fila completa) + sin estado mixto + edits post-publish | ✅ COMPLIANT |
| R4 CHAR | Current behavior pinned | CHAR-001 (`draft-config-rows.test.ts`) + CHAR-002 (`e2e/characterization.spec.ts` + capa DB `characterization.test.ts`) — ambos pasan fijando el hallazgo | ✅ COMPLIANT |
| R4 CHAR | Future fix forces conscious update | Revisión estática: CHAR-001 aserta `error null` con id inexistente; CHAR-002 aserta leak PRESENTE → ambos fallan si el fix aterriza (bloques `@characterization` citan el fix futuro) | ✅ COMPLIANT (por diseño) |
| R5 E2E | Suite green twice | `pnpm test:e2e` **6/6 ×2** corridas seguidas (slugs únicos D9, sin teardown) | ✅ COMPLIANT |
| R5 E2E | Published isolation and 404 | `published-isolation.spec.ts` (2 tests: draft post-publish invisible al anónimo; slug nunca publicado → 404) | ✅ COMPLIANT |
| R5 E2E | (SHOULD) colisión slug | `slug-collision.spec.ts` > "Slug already taken" (vía SLUG_TAKEN observable, D10-b; sin deferral — consta en tasks 2.7) | ✅ COMPLIANT |
| R6 Seed | Seed rerun safe | `seed-admin.test.ts` (2 unit: create+promote / update-only) + EN VIVO: 1ª "created", 2ª "promoted existing" mismo id | ✅ COMPLIANT |

**Compliance summary**: 13/13 escenarios (12 del spec + atomicidad del cuerpo R3) COMPLIANT.

## TDD Compliance (Strict TDD)

| Check | Resultado | Detalle |
|-------|-----------|---------|
| Evidencia TDD reportada | ✅ | tablas RED-GREEN en apply-progress (batches 1 y 3) |
| Todas las tareas con tests | ✅ | 4 archivos unit nuevos (test-env, seed-admin, naming, invitation-fixtures) + 5 suites integración + 5 specs E2E |
| RED confirmado (tests existen) | ✅ | 4/4 archivos verificados en el código |
| GREEN confirmado (pasan al ejecutar) | ✅ | 211/211 unit · 17/17 integración ×2 · 6/6 E2E ×2 |
| Triangulación adecuada | ✅ | guard 15 casos, naming 4, fixtures 4, seed 2; escenarios multi-caso cubiertos |
| Safety Net para archivos modificados | ✅ | progresión consistente 184→200→203→207→211 |

## Test Layer Distribution

| Capa | Tests | Archivos | Herramienta |
|------|-------|----------|-------------|
| Unit | 211 (36 pre-existentes + 25 nuevos) | 40 | vitest |
| Integration | 17 | 5 | vitest + supabase-js contra stack local |
| E2E | 6 | 5 | Playwright Chromium, prod-build :3100 |
| **Total** | **234** | **50** | |

## Assertion Quality

**✅ Todas las aserciones verifican comportamiento real** — sin tautologías, sin ghost loops, sin smoke-only, sin aserciones de detalle de implementación. Invariantes de no-persistencia con ground truth vía service client (RLS deny surfaces no asumidos).

## Correctness (evidencia estática)

| Requisito | Estado | Nota |
|-----------|--------|------|
| R1 guard | ✅ Implementado | host loopback + sondas service_requests/invitation-assets; GuardError nombra check; `.env.local` jamás leída |
| R2 comando separado | ✅ Implementado | script `test:integration` + proyecto vitest propio + exclude raíz |
| R3 matriz real | ✅ Implementado | anclaje por NOMBRE en describe/títulos + comportamiento (nunca conteos) |
| R4 characterization | ✅ Implementado | CHAR-001/002 greppables (`grep @characterization` → ambos en tests/, CHAR-002 también en e2e/) |
| R5 E2E | ✅ Implementado | testids contrato (2, verificados), login real, runId único, gating, aislamiento, 404 |
| R6 seed | ✅ Implementado | upsert puro unit-testeado + idempotencia probada en vivo |

## Coherence (design)

| Decisión | Seguida | Nota |
|----------|---------|------|
| D2/D3 guard + env propio | ✅ | con refinamientos documentados (42501 como marcador; guard en globalSetup) |
| D4 login real / seed idempotente | ✅ | sin inyección de cookies; buffers en memoria |
| D5 proyecto vitest separado | ✅ | fast-fail verificado |
| D6 harness Playwright prod-build :3100 | ✅ | + PORT explícito y reuseExistingServer:false (C2) |
| D7 testids contrato | ✅ | grep == 2 |
| D8 etiquetas @characterization | ✅ | bloques cabecera con fix futuro citado; tabla espejo en README |
| D9 slugs únicos por run | ✅ | runId + salt; suites verdes ×2 |
| D10 colisión slug | ✅ | vía SLUG_TAKEN observable (sin deferral) |
| C1 env names reales de la app | ✅ | NEXT_PUBLIC_* + SUPABASE_SECRET_KEY inyectados; C1 re-verificado post-merge en este verify (bundle sirve 55321, sin valores hosteados) |

## Issues

**CRITICAL**: Ninguno.

**WARNING**:
1. **[SEGURIDAD — fuera de alcance, PINNED, NO corregido] CHAR-002 — fuga de `draft_config` a anónimos**: un visitante anónimo recibe `draft_config` de un evento publicado por dos vías: (a) el payload RSC de la ruta del editor (el gate 404 del layout no impide que la página hija streamée `eventMeta`+`initialConfig` en el body — confirmado E2E, pinneado en `e2e/characterization.spec.ts`); (b) `SELECT` anon de eventos publicados devuelve TODAS las columnas incluida `draft_config` (RLS row-level sin control de columnas — pinneado en `characterization.test.ts`). **NO es un fallo de este change** (R4 exige fijarlo); registrarlo como hallazgo de seguridad para un change separado (fix sugerido: gate en la propia página y/o column-level security / separar draft en columna restringida; al aterrizar, revertir conscientemente ambos tests).
2. **`auto_expose_new_tables = true` en `supabase/config.toml`**: restaura grants tipo hosted en stacks locales frescos (CLI actual ya no auto-grantea), necesario para el stack local. Campo **DEPRECADO** — el CLI lo remueve el 2026-10-30; sin una migración explícita de grants (seguimiento ya propuesto en apply), el stack local romperá. Afecta también a dev local (hallazgo pre-existente, no solo de tests).

**SUGGESTION**:
1. Server actions no importables en vitest → reproducción a nivel DB con la misma forma de query: **aceptable** (invariantes de fila/RLS/atomicidad que pide el spec verificados; el action real se ejercita vía E2E). Mejora futura: harness de server actions.
2. Anclaje por nombre sin acceso a `pg_policies`: **acepta el espíritu del spec** (nunca conteos; policy renombrada/eliminada rompe su test). Opcional: RPC de solo-lectura para pg_policies (machine-checkable).
3. 2 warnings de lint (unused vars) en suites de integración — trivial.
4. `openspec/config.yaml` capabilities `integration`/`e2e` siguen `available: false` — pendiente de sync en archive (doc-review item 3).
5. Warning `MODULE_TYPELESS_PACKAGE_JSON` al correr `node scripts/seed-admin.ts` (reparse ESM) — cosmético.

## Desviaciones — veredicto

Todas documentadas en apply-progress con justificación y aceptables frente al spec: reproducción DB de server actions (invariantes preservadas, E2E cubre el action), auto_expose (WARNING de durabilidad), anclaje por nombre sin pg_policies (spec respetado). Ninguna rompe un requisito.

## Veredicto

**PASS WITH WARNINGS** — 13/13 escenarios del spec cubiertos con tests pasando en ejecución real (211 unit hermético + 17 integración + 6 E2E ×2, gates lint/tsc verdes, fast-fail 1.0s). Los dos hallazgos son conocidos y fuera del alcance: CHAR-002 queda **PINNED como hallazgo de seguridad para change separado** (no fallo de este change); auto_expose deprecado con seguimiento propuesto.