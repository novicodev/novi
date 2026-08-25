# Documentation Review Report: fix-char002-draft-leak

**Date**: 2026-08-24
**Reviewer**: sdd-doc-review (automated)
**Mode**: Review-only launch — NO documentation files were modified in this phase. All verdicts + approved fixes below are to be folded into `tasks.md`, the delta spec (sdd-spec), and archive-sync, per orchestrator instruction.

## 0. Inputs Parsed

From `proposal.md ## Documentation Impact`:
- `[x]` Architecture Docs — delta spec `event-management` (merge at archive) + sync `test-safety-net` (CHAR-002 resuelto, aserciones invertidas) al archivar.
- `[x]` ADR — "Not required" → verdict §2 (confirmado).
- `[x]` Feature Documentation — "No changes required" → sanity-checked, confirmed correct (§1.3).
- `[x]` Other Documentation — README mirror table (CHAR-002 → corregido) → verdict refinado (§1.1).

Inventory reviewed: root `README.md` (L117, L123, L145–146, L97), `openspec/specs/event-management/spec.md`, `openspec/config.yaml` (`project_status.next_action`, `testing.layers`), `features/invitations/README.md`, archived `test-safety-net` spec (requirement "Characterization Tests Pin Known Findings"), migrations `20260820000001_create_events.sql` + `20260823000002_lock_down_internal_events.sql` (grants de `events` — ninguno explícito), `tests/integration/rls-matrix.test.ts` y `characterization.test.ts`, `e2e/characterization.spec.ts`, `docs/adr/` (0001–0004).

## 1. Per-Document Impact Verdicts

| # | Document | Verdict |
|---|----------|---------|
| 1 | `README.md` (mirror L145–146 + L123) | **update-in-this-change** — refinar: eliminar fila CHAR-002, no marcarla "corregido" |
| 2 | `openspec/specs/event-management/spec.md` | **delta coherente** — 2 precisiones requeridas (§3) |
| 3 | `features/invitations/README.md` | **unchanged** (confirmado) |
| 4 | `docs/adr/0001–0004` | **unchanged** — ADR no requerido (§2) |
| 5 | `openspec/config.yaml` | sin cambio en este change; **2 updates al archivar** (§4) |
| 6 | archived `test-safety-net` spec | **sync al archivar** (reword escenario (b), CHAR-002 ya no pinneado) |

### 1.1 Root `README.md` — update-in-this-change (refinado)

- **L145–146 (tabla "Known-but-unfixed behaviors pinned")**: el contrato de la tabla es fijar comportamientos **no corregidos** (docblock L141: *"If a future change fixes the behavior, the pinned test WILL fail by design — update it consciously"*). Una fila marcada "corregido" contradice la definición de la propia tabla. Recomendación: **eliminar la fila CHAR-002** y añadir una nota breve bajo la tabla — "CHAR-002 resuelto en fix-char002-draft-leak (2026-08-24); aserciones invertidas en integration y e2e". El proposal dice "CHAR-002 → corregido" (scope item 3 y Documentation Impact): refinar ese wording en tasks.
- **L123 (parenthetical de `pnpm test:integration`)**: "(RLS matrix by policy name, storage, publish atomicity, CHAR-001/002)" — CHAR-002 deja de ser pin; tras el change queda "CHAR-001 + regresión column-level (anon 42501/omitido, admin OK)". Mismo edit que L146, en este change.
- **L117 (`auto_expose_new_tables` note)**: no requiere cambio — el riesgo de re-grant futuro queda cubierto por el comentario de la migración + el requisito MUST NOT del delta. Opcional (no requerido por el proposal, se omite por regla de no generar docs no solicitados): una cláusula en el blockquote "Security boundary" L97 sobre el revoke column-level de `draft_config`.

### 1.2 Spec `event-management` — delta coherente; 2 precisiones (§3)

### 1.3 `features/invitations/README.md` — unchanged, confirmado

El change toca gate de auth + migración + tests + specs; el file ya documenta el gate fail-closed (L20) y que la superficie pública no expone draft data (L18). No requiere actualización. Staleness pre-existente (blocklist L47 vs spec `event-management` L45) se difiere a pase de higiene, no a este change.

### 1.4 `docs/adr/0001–0004` — unchanged

Ninguno requiere cross-ref: el change no altera la decisión dual-jsonb; la **refuerza** a nivel DB (el requisito "Public page reads only published_config" ya declarado en spec pasa a estar además enforced por privilege).

## 2. ADR — Verdict: **NO REQUERIDO** (confirmado)

El patrón de grants/revokes por columna ya está probado en el repo: migraciones `20260824000003`/`00004`/`00005` sobre `service_requests` (revoke por columna + re-grant angosto, p.ej. `revoke insert (id, public_ref, …)`). Sin tecnología ni arquitectura nueva; un ADR no añadiría información. El "cómo" (privileges vs policies, por qué no se revoca de `authenticated`) debe ir en `design.md`, no en un ADR.

## 3. Delta spec `event-management` — coherencia verificada + precisiones

**Verificación**: el delta propuesto ("anon MUST NOT leer `draft_config` — ni select explícito → 42501, ni dentro de `select=*`; admin MUST poder leerla") es coherente y **refuerza** los requisitos existentes "Public page reads only published_config" (proyección a nivel query, L39–42) y "Draft edits do not leak after publish" (L86–89). No hay contradicción. Sin embargo:

1. **Layering (precision para el delta)**: el spec existente gobierna proyección a nivel app; el delta introduce el **primer requisito de privilege por columna sobre `events`** (mecanismo: `revoke select (draft_config) on public.events from anon`, nota no-re-grant). El delta debe declarar las tres capas — proyección app (existente) + column-level DB (nuevo) + gate (defensa en profundidad) — con escenarios Given/When/Then y RFC 2119 (MUST NOT / MUST), como exige `config.yaml` `rules.specs`.
2. **Gap authenticated-sin-rol (el punto más importante para spec/design)**: `events` no tiene grants explícitos (privileges por defecto de Supabase: `anon` **y** `authenticated` tienen SELECT de tabla; RLS filtra filas). Revocar solo de `anon` deja a `authenticated`-sin-rol con acceso column-level a `draft_config` — hoy inofensivo porque RLS no tiene policy de select para ese rol (0 filas), pero la protección es **row-level, no column-level**: una policy futura (owner/team) reabriría la fuga por ese rol. Decisiones a resolver:
   - (a) **añadir `authenticated`-sin-rol a la regresión rls-matrix** (`select("draft_config")` → 0 filas, NO 42501) para fijar el supuesto; y
   - (b) **registrar el supuesto en el delta spec**: "authenticated-sin-rol está protegido por filtrado RLS de filas, no por privilege de columna; si se añade una policy de select para `authenticated`, revisar este requisito" — o documentar por qué se descarta revocar de `authenticated` + grant explícito a rol DB admin (hoy imposible limpiamente: admin es app-metadata role, no DB role).
3. **PostgREST `select=*` omisión**: correcto tratarlo como comportamiento observable documentado de PostgREST y verificarlo en stack local (riesgo Med del proposal, mitigado por integración local previa). El spec **no debe declarar la omisión como MUST del sistema** (es comportamiento del middleware); los escenarios deben enumerar los dos outcomes observables (select explícito → 42501; `select=*` → columna omitida).
4. **Gate: `notFound()` vs redirect**: `notFound()` es la elección correcta — consistente con los `notFound()` ya existentes en el page (L23, L33) y con el E2E "404 sin `editor-shell`"; un redirect revelaría existencia y añade bucles. Sin gap pendiente: el E2E ya asevera 404 + `draftMarker` ausente. Detalle para apply: gate **antes del fetch y antes de crear el client**.

## 4. `config.yaml` — nada obsoleto durante el change; 2 updates al archivar

- `project_status.next_action` (L85): lista "CHAR-002 (fuga draft_config a anónimos) → change de seguridad separado" como follow-up pendiente → **este change lo resuelve**; quitar de follow-ups al archivar (permanece la migración de grants explícita pre-2026-10-30).
- `testing.layers.integration` (L21: "17 tests / 5 suites …") y `e2e` (L22: "… CHAR-002"): los conteos cambian (rls-matrix +1–2 tests; characterization sin cambio de conteo pero CHAR-002 invertido; e2e describe renombrado "CHAR-002 fixed regression") → actualizar al archivar.
- **Rules cumplidas por el proposal**: rollback plan presente ✓ (`## Rollback Plan`, simétrico 1 línea — satisface `rules.proposal` "Incluir plan de rollback para cambios con RLS o migraciones Supabase"); sin deps nuevas ✓ (verificado: solo SQL nativo + `getAuthorizedClient`/`notFound` existentes; `stack_constraints` OK — la sección Dependencies del proposal es veraz); RFC 2119 ya en el wording del delta ✓.

## 5. Contradicciones / ambigüedades

1. **README L146 "corregido" vs contrato de la tabla** de pins (§1.1) — resolver eliminando la fila.
2. **Revocar solo `anon` vs `authenticated`-sin-rol** (§3.2) — el mayor riesgo documental de este change; debe quedar fijado por regresión + supuesto en spec.
3. **"`select=*` omite la columna"** — no declarar como garantía del sistema, solo como outcome observable (§3.3).
4. **Numeración de migración**: `20260824000006` es el siguiente libre ✓ (último: `20260824000005`); sin colisión.
5. **Verificadas NO-contradicciones**: "patrón ya probado con `service_requests`" es cierto (revokes por columna en 00003/00004/00005); gate `notFound()` consistente con el patrón del page; ADR no requerido corroborado por la ausencia de tecnología nueva.

## 6. Approved Doc Fixes (fold into tasks.md / delta spec / archive)

1. **`README.md` L146** — eliminar la fila CHAR-002 de la tabla de pins + nota "resuelto en fix-char002-draft-leak"; no marcarla "corregido". *Owner: este change (scope item 3; refinar wording).*
2. **`README.md` L123** — parenthetical "CHAR-001/002" → "CHAR-001 + regresión column-level". *Owner: este change (mismo edit que #1).*
3. **Delta spec `event-management`** — requisito no-fuga con RFC 2119 + escenarios Given/When/Then; declarar el layering (proyección app / column-level DB / gate); supuesto `authenticated`-sin-rol (§3.2b); outcomes PostgREST como escenarios observables, no MUST (§3.3). *Owner: sdd-spec.*
4. **`tests/integration/rls-matrix.test.ts`** — añadir caso `authenticated`-sin-rol `select("draft_config")` → 0 filas (no 42501). *Owner: apply (tests).*
5. **Al archivar** — `config.yaml`: `project_status.next_action` (quitar CHAR-002) + `testing.layers` conteos; sync `test-safety-net` (reword escenario (b) del requirement "Characterization Tests Pin Known Findings" — CHAR-002 ya no está pinneado). *Owner: sdd-archive.*
6. *(Diferido — pase de higiene, NO este change)*: `features/invitations/README.md` staleness + blocklist L47 drift.

## Summary

- Architecture docs changed (this phase): **0** (review-only; delta spec queued para sdd-spec: item 3)
- ADRs created (this phase): **0** (verdict: no requerido)
- Feature docs changed: **0** (confirmado "no changes required")
- Other docs changed: **0** (fixes README queued para este change: items 1–2; archive queued: item 5)