# Verify Report: fix-char002-draft-leak

**Fecha**: 2026-08-24
**Modo**: Strict TDD (3 runners: unit / integration / e2e) — verificado contra main @ `302e512` (PR #29 mergeado)
**Rama**: `main` local sincronizado con `origin/main` — working tree limpio
**Stack**: novi local 553xx (Kong :55321, DB :55322) — migración `00006` aplicada; admin seedado

## Resumen ejecutivo

**PASS WITH WARNINGS.** El requisito MUST NOT no-fuga de `draft_config` se cumple de verdad en las tres capas declaradas por el delta: DB (anon `select("draft_config")` → **42501** verificado por llamada REST directa y por 2 tests), payload RSC del editor (e2e invertido: 404 + sin `editor-shell` + marcador `draftMarker` ausente del HTML), y proyección app (public page sigue leyendo solo `published_config`; superficie publicada intacta). Los 5 escenarios del delta tienen cobertura real y pasando. Gates completos verdes: unit 211/211 (hermético), integration 22/22, e2e 6/6, lint 0 errores (2 warnings pre-existentes), tsc limpio. Evidencia RED→GREEN honesta y verificable (commit de inversión `58e57a2` precede al fix `17038fc`; fallas RED documentadas con detalle; todos los tests invertidos pasan hoy). Dos WARNING no bloqueantes: (1) drift local DB↔migración mergeada (columna `type` ausente del re-grant aplicado — sin impacto funcional ni de seguridad); (2) tabla de evidencia TDD en formato por capa, no el esquema canónico por tarea.

## Compleción de tareas

| Estado | Conteo |
|--------|--------|
| Tareas completadas | **14/14** (`[x]` en tasks.md) |
| Sin tareas pendientes | ✅ |

## Evidencia de gates (ejecutada en esta verificación)

| Gate | Resultado | Notas |
|------|-----------|-------|
| `pnpm lint` | ✅ 0 errores / 2 warnings | `service` (publish-atomicity) y `updErr` (rls-matrix) — pre-existentes en main, no introducidos |
| `pnpm tsc --noEmit` | ✅ limpio | exit 0 |
| `pnpm test` (unit, hermético) | ✅ 211/211 (40 archivos) | sin docker, sin stack |
| `pnpm test:integration` | ✅ 22/22 (5 suites) | contra stack novi 553xx; guard de identidad OK |
| `pnpm test:e2e` | ✅ 6/6 specs | webServer build + start :3100; incluye "CHAR-002 fixed regression" |
| Cobertura | ➖ No disponible | sin `@vitest/coverage-v8` (declarado en config.yaml) |

## Matriz de cumplimiento de escenarios (delta event-management)

| # | Escenario | Test que lo cubre (passing hoy) | Resultado |
|---|-----------|---------------------------------|-----------|
| 1 | Anon select explícito de draft_config → 42501 + superficie publicada OK | `characterization.test.ts` L46-63 (anonErr.code 42501, `select("id,status,published_config")` sin error) + `rls-matrix.test.ts` L115-123 (42501) + verificación REST directa (código 42501, HTTP 401) | ✅ |
| 2 | Anon select=* omite draft_config (outcome observable) | `rls-matrix.test.ts` L125-144 (invariante: 42501 **o** filas sin `draft_config`) + verificación REST directa: 42501 (PostgREST v14 expande `*`) | ✅ |
| 3 | Authenticated sin rol admin lee 0 filas (NO 42501) | `rls-matrix.test.ts` L146-156 (plain user: error null, data length 0) — fija el supuesto del delta §3.2b; grants DB confirman `authenticated` conserva SELECT columnar sobre `draft_config` | ✅ |
| 4 | Anon en ruta del editor → 404, sin editor-shell, payload sin draft_config | `e2e/characterization.spec.ts` L52-61 (status 404, `editor-shell` count 0, `draftMarker` ausente de `page.content()`) + inspección `edit/page.tsx`: gate `getAuthorizedClient()` L22-23 ANTES del fetch L25-29; `hasAdminAccess` exige `app_metadata.role==="admin"` | ✅ |
| 5 | Admin lee draft_config (regresión) | `characterization.test.ts` L66-73 (adminRow.draft_config toEqual config) + `rls-matrix.test.ts` L158-168 (admin lee con propiedad) | ✅ |

**5/5 escenarios cubiertos con tests reales y pasando.** No hay escenario sin cobertura (sin UNTESTED/FAILING).

## NO-FUGA real (verificación independiente de la suite)

Llamadas REST directas contra PostgREST novi con anon key:
- `select=draft_config` → `{"code":"42501","message":"permission denied for table events"}` ✅
- `select=id,status,published_config` → 200, published_config íntegro ✅ (superficie publicada OK)
- `select=*` → 42501 ✅ (sin fuga; outcome observable más fuerte que omisión)

Grants DB (`information_schema.role_column_grants`): anon **sin** SELECT sobre `draft_config` (conserva INSERT/REFERENCES/UPDATE — solo lectura revocada); `authenticated` **con** SELECT sobre `draft_config` (protegido por RLS row-level, consistente con el supuesto del delta). Admin (rol `authenticated`) y `service_role` leen sin error (verificado en tests). Public page (`src/app/[slug]/page.tsx`) lee solo `id, slug, status, published_config, template` — nunca `draft_config` (requisito existente conservado).

## Correctness / tabla de TDD (strict module)

| Check | Resultado | Detalles |
|-------|-----------|----------|
| Evidencia TDD reportada | ✅ | Tabla "Evidencia TDD (RED → GREEN)" en apply-progress (3 capas, con detalle de fallas RED) |
| Todas las tareas con tests | ✅ | 14/14; tests en integration + e2e (gate sin test unitario por diseño D4 — justificado) |
| RED confirmado (tests existen) | ✅ | `characterization.test.ts`, `rls-matrix.test.ts`, `e2e/characterization.spec.ts` existen con aserciones invertidas |
| GREEN confirmado (pasan hoy) | ✅ | 22/22 integration + 6/6 e2e ejecutados en esta verificación |
| Orden RED→GREEN | ✅ | Commit de inversión `58e57a2` precede al fix `17038fc`; fallas RED documentadas (3 failed integration / 2 de 5 rls-matrix / e2e con 5 ocurrencias del marker) |
| "Pasa solo con migración+gate" | ✅ | Estructuralmente verificable: sin 00006, `anon` conservaría el grant table-level de `auto_expose_new_tables` (SELECT sobre todas las columnas) → `select("draft_config")` resolvería sin error y el e2e encontraría el marker; hoy ambos fallarían. Confirmado por el estado de grants post-migración |
| Triangulación | ✅ | Cada escenario cubierto por ≥1 test; S1 y S5 por 2 tests en archivos distintos (characterization + rls-matrix); el supuesto S3 fijado con assert explícito de "0 filas, no 42501" |
| Safety net (modificados) | ✅ | Baseline documentado: integration 17/17 previo → 22/22 (5 nuevos); e2e 6/6 previo; unit 211/211 |
| REFACTOR | ➖ | Subjetivo — no verificado (módulo permite confiar) |

**TDD Compliance**: sustancia completa y verificada. ⚠️ Formato: la tabla de evidencia es por capa (3 filas RED/GREEN), no el esquema canónico por tarea (RED/GREEN/TRIANGULATE/SAFETY NET/REFACTOR) del strict module. Los checks sustantivos del módulo pasan todos (archivos existen, tests pasan, orden verificado) — desviación de formato, no de protocolo. Ver hallazgo W2.

## Test Layer Distribution

| Capa | Tests | Archivos | Herramienta |
|------|-------|----------|-------------|
| Unit | 211 | 40 | vitest (hermético) |
| Integration | 22 | 5 suites | vitest + supabase-js contra stack 553xx |
| E2E | 6 | 5 specs | Playwright Chromium, prod-build :3100 |
| **Total** | **239** | | |

## Assertion Quality (Step 5f)

Escaneo de `characterization.test.ts` (9 expects), bloque column-level de `rls-matrix.test.ts` (5 casos, asserts de valor), `e2e/characterization.spec.ts` (8 expects): **0 mocks**, sin tautologías, sin ghost loops, sin smoke-only. Los asserts verifican comportamiento real: código de error 42501, igualdad de `published_config`, ausencia de la propiedad `draft_config`, `data.length === 0` con error null (diferenciador S3), marcador ausente del payload. El assert `not.toHaveProperty("draft_config")` del ramo no-error de `select=*` está respaldado por el compañero que asevera el 42501 — invariante, no orfanato.

**Assertion quality**: ✅ Todas las aserciones verifican comportamiento real.

## Quality Metrics

**Linter**: ✅ 0 errores (2 warnings pre-existentes) · **Type Checker**: ✅ limpio · **Formatter**: ➖ no instalado

## Desviaciones de design.md — evaluación

| Desviación | ¿Aceptable? | ¿Consistente con spec? | ¿Ajuste de wording en archive? |
|------------|-------------|------------------------|-------------------------------|
| **D1 mecanismo**: revoke table-level + re-grant de superficie publicada en vez de revoke column-level aislado | ✅ Aceptable — verificado empíricamente: el revoke column-level aislado no frena el grant table-level de Supabase (`set role anon; select draft_config` seguía resolviendo). Es el único mecanismo que logra el outcome requerido. Intención preservada: solo `anon` pierde lectura de `draft_config`; `authenticated`/admin/`service_role` intactos; rollback simétrico 1 línea | ✅ Sí — el requisito MUST NOT ("anon MUST NOT leer draft_config por SELECT directo") y el outcome 42501 de S1 se cumplen exactamente; el supuesto `authenticated`-sin-rol del delta se conserva (verificado en grants) | 🟡 SUGGESTION — la capa 2 del spec dice "privilege de columna a nivel DB"; el mecanismo real es "revoke table-level + re-grant columna a columna (equivale a privilege de columna para draft_config)". Clarificar en archive para que el spec hable el mismo lenguaje que la migración |
| **PostgREST 42501 en `select=*`** (no omisión silenciosa) | ✅ Aceptable — resultado **más fuerte** que el asumido: PostgREST v14 expande `*` a la columna revocada y falla. El test asevera la invariante de no-fuga (42501 o filas sin la columna); el spec ya declara el outcome como "observable, no garantía declarada" | ✅ Sí — el spec nunca garantizó la omisión; el escenario S2 sigue siendo verdadero (no hay fuga) | 🟡 SUGGESTION — opcional: anotar el outcome observado (42501) en S2 al archivar; no es un cambio de requisito |

## Hallazgos

### WARNING (no bloqueantes)

- **W1 — Drift local DB ↔ migración mergeada**: el stack 553xx tiene aplicada la versión pre-`71aabfa` de `00006` (re-grant sin `type`), mientras el archivo mergeado incluye `type` en la superficie anon. Verificado: `role_column_grants` no lista `type` para anon. **Sin impacto**: `draft_config` correctamente revocado, la public page no lee `type`, todos los gates pasan. Acción: realinear con `supabase db reset` cuando sea conveniente. Dirección del drift es conservadora (anon lee menos, no más).
- **W2 — Formato de evidencia TDD**: tabla "Evidencia TDD (RED → GREEN)" organizada por capa, no el esquema canónico por tarea del strict module (faltan columnas TRIANGULATE/SAFETY NET/REFACTOR). Sustancia completa y verificada (ver tabla TDD) — desviación de formato, no de protocolo. Alinear en futuros apply-progress para machine-checkability.

### SUGGESTION

- **S1 — Wording de archive para D1 y S2** (ver tabla de desviaciones): precisar el mecanismo de la capa 2 ("revoke table-level + re-grant de superficie publicada") y el outcome observado de `select=*` (42501). Ninguno cambia requisitos ni escenarios.

### CRITICAL

- Ninguno.

## Verdicto

**PASS WITH WARNINGS** — todos los gates verdes, 5/5 escenarios con cobertura real y pasando, no-fuga demostrada en DB y payload, desviaciones aceptables y consistentes con el spec, TDD RED→GREEN honesto y verificado. Los 2 WARNING no bloquean ni requieren corrección de código (uno es higiene de stack local, otro de formato de documentación). No se realizó ningún cambio de código.