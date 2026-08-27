# Verify Report — novi-template-3-demo

**Change**: Template #3 — registration-economy demo (`elegante-v1`) + CHECK migration (issue #40)
**Mode**: STRICT TDD (pnpm test / vitest hermetic node-env; test:integration; test:e2e prod-build :3100)
**Branch**: `feat/template-3-elegante-demo` (from main @ 2c9d583, 7 commits, NOT pushed, no PR)
**Verified on**: branch HEAD `69d34c9` (working tree clean); pristine main @ `2c9d583` for attribution
**Date**: 2026-08-27
**Verdict**: **PASS WITH WARNINGS** (no CRITICAL; 1 budget WARNING + 1 pre-existing main-level red gate annotated)

## Executive Summary

`elegante-v1` está implementado exactamente como especifica el cambio: folder data-only de 5 archivos (index/config/theme/definitions/compose) reutilizando las 7 secciones compartidas + `gallery` bespoke, las 3 registraciones de una línea (registry, enum `TemplateIdSchema`, COMPOSES del renderer), los 3 syncs de test-guard, la migración CHECK pre-rows con rollback, la suite de integración (4/4: 0 pre-rows, 3 ids OK, unknown→23514, cleanup) y el caso e2e (crear→editar→guardar→publicar→render público). **Cero edits de lógica de editor/renderer** (grep + diff probado). Todas las gates verdes: unit 435/435 (baseline main 425, +10 exacto), tsc 0, lint 0 errores, build 0, e2e 18/18 efectivos (1 flake pre-existente que pasó en retry). Las 3 fallas de integración en `rls-matrix.test.ts` son **PRE-EXISTENTES** — verificadas idénticas en main pristino @ 2c9d583 (3 failed | 31 passed en main vs 3 failed | 35 passed en la rama: la rama agrega exactamente los 4 tests de elegante, todos pasando). Causa probable: drift del cambio `guest-rsvp` (migración 00008 aplicada out-of-band, commit 15d62f0) — el RPC `get_guest_rsvp` ahora retorna `TABLE(..., cupos)`, pero las 3 expectativas deep-equal en rls-matrix.test.ts (L390/L412/L426) aún asertan solo 3 campos. Documentada también la dependencia de orden de gates (e2e deja filas `elegante-v1` por diseño sin cleanup; re-correr integración tras e2e falla el proof pre-rows hasta limpiar el artefacto — riesgo #3 de apply-progress, confirmado y limpiado durante esta verificación).

## Completeness Table (spec requirement → coverage → evidence)

| Spec requirement / scenario | Coverage | Evidence |
|---|---|---|
| **template-elegante-v1 — Data-Only Template Entry** | [U][S] | Folder 5 archivos data-only; `tsc --noEmit` 0; purity suite 3/3 (JSON round-trip, zero value imports, index data-siblings); registration-economy deep-equals 3/3 |
| ↳ Registry parity with three ids | [U] | `registry.test.ts` parity green (Object.keys ≡ enum 3/3); 435/435 |
| ↳ Data-only purity | [U] | purity suite incl. elegante: `JSON.parse(JSON.stringify(defs))` ≡ defs; `^import (?!type\b)` = [] |
| **Shared Section Reuse with Documented Exemptions** | [U] | 7 shared sections + gallery bespoke; `EXEMPT_LEAF_KEYS["elegante-v1"]` = set de basic (SHARED_LEAF + EDITORIAL_ONLY_LEAVES), `EXEMPT_SECTIONS` = ["footer"]; diff muestra reuso de consts de módulo, cero keys nuevas |
| ↳ Completeness green with documented exemptions | [U] | guard de completitud verde en 435/435 |
| ↳ E2E anchors hold | [U] | it.each 3/3: Fecha (event.date), Título (hero.title), tab Hero, placeholder "Georgia, serif" |
| **Public Render and Generated Editor Editable** | [E][S] | e2e case2: editor-shell visible, gating Publicar disabled→enabled, Guardado ✓, ¡Publicado ✓!, render público en slug derivado sin 404 |
| ↳ Public render of third template | [E] | case2 pasa: `Bienvenidos a {title}` visible en `/{slug}` |
| ↳ Editor fully editable | [E] | case2 edita Fecha (Información) + Título (Hero), guarda y publica |
| ↳ Zero editor/renderer-logic edits | [S] | `git diff main...HEAD -- src/lib/editor/ src/invitations/editor/` vacío; sin BESPOKE_PANELS/EditorClientWrapper; renderer +4 líneas (import+entry); literales fuera de src/templates/** = solo las 2 registraciones sancionadas (enum, COMPOSES) + DEFAULT_TEMPLATE_ID y fixtures e2e pre-existentes |
| **Registration Economy** | [U][S] | 3 registros de 1 línea (registry.ts +2, event.ts +1, COMPOSES +2) + 3 syncs (definitions.test.ts, registry.test.ts, source-contracts.test.ts) + migración; parity + economy = únicos pick-ups automáticos |
| ↳ Economy verified by unit guards | [U] | "registration economy" describe: entry.definitions ≡ module import, it.each 3 ids |
| **Pre-rows CHECK Migration** | [I][S] | `20260827000001_elegante_template_check.sql` aplicada local (migration list: Local ✓, Remote vacío); DB `events_template_check` = 3 ids (pg_constraint); 0 filas elegante en estado limpio; bloque rollback restaura CHECK de 2 ids; sin RLS/backfill/ALTER |
| ↳ CHECK accepts the three ids | [I] | elegant suite 4/4: 3 ids insertan OK; unknown-v99 → 23514 (segunda defensa) |
| ↳ Rollback restores two-id CHECK | [S] | bloque `-- Rollback (down):` en el archivo restaura `check (template in ('basic-event-v1','editorial-calida-v1'))` |
| **invitation-template — Typed Template Registry** | [U][S] | registry 3 entradas `as const`; parity 3/3; TemplateId = keyof |
| ↳ Resolve template for renderer | [U] | suites registry verdes |
| ↳ Unknown key handled gracefully | [U] | getTemplate → null (guard existente, suite verde) |
| ↳ Add second template without table | [U] | sin ALTER de columnas ni tabla templates; solo CHECK |
| **basic-event-v1 Section Contract** | [U] | renderOrder 7 secciones; adapters↔renderOrder it.each cubre 3 templates |
| ↳ Render order respects registry | [U] | `Object.keys(adapters)` ≡ renderOrder, it.each 3/3 |
| ↳ Add template with pre-rows CHECK migration | [I][S] | migración + DB verificados (arriba) |
| **TemplateIdSchema ↔ Registry Parity Guard** | [U] | parity green 3/3 |
| ↳ Parity green / Drift caught | [U] | parity test es el test RED del ciclo TDD (evidencia en apply-progress) |
| **Declared Font-Variable Lifecycle** | [S] | theme.ts de elegante usa serif VIVO (`Georgia, 'Times New Roman', serif`) — sin `var(--font-geist-sans)` colgante; placeholder "Georgia, serif" pineado 3/3; basic-event-v1 theme.ts sin diff (kept-as-is) |
| **component-definitions — Definition Completeness Guard** | [U] | guard verde; exenciones documentadas, sin keys nuevas |
| ↳ Editable-surface coverage / No dead controls / Exemption drift caught | [U] | guard exhaustivo (schema leaf coverage + dead keys) verde 3/3 |
| **Registration Economy (ADR-0002 amendment)** | [U][S] | 3 registros + 3 syncs scoped; cero lógica editor/renderer |
| ↳ Editor consumes registry generically | [S] | grep: sin literales de template-id en código de editor |
| ↳ Test guards sync, not editor logic | [U] | suite queda RED sin los syncs (mecanismo TDD); verde solo tras syncs |
| **event-management — Event Row with Registry-Key Template** | [U][I] | CHECK 3 ids; TemplateIdSchema (Zod) valida antes de DB |
| ↳ Create event with valid registry key | [I] | 3 ids insertan con draft_config del registry |
| ↳ Reject unknown template key | [I] | unknown-v99 → 23514 |
| ↳ Migration idempotent all keys | [I][S] | DB: 3 valores permitidos; filas existentes intactas (473 basic + 304 editorial) |
| **public-landing — Source-Contract Guard Suite** | [U] | caso 6 pin 3 ids; suite 435/435 verde; R8 intacta |
| ↳ Template parity unaffected | [U] | caso 6 deep-equal 3 ids; la landing no introduce templates |

## Build / Tests / Coverage Evidence

| Gate | Result | Proof |
|---|---|---|
| `pnpm test` (unit) | ✅ 435 passed / 54 files | branch HEAD; baseline main 425 (verificado por checkout) → +10 exacto |
| `pnpm test:integration` | ⚠️ 3 pre-existing failures | branch: 5 suites pass + elegant 4/4 + 3 rls-matrix guest failures; main pristino: idénticas 3 (3 failed / 31 passed) |
| `pnpm test:e2e` | ✅ 18/18 efectivo (exit 0) | 17 passed + 1 flaky (save-validation-issues, retry pass); case2 elegante-v1 ✓ |
| `npx tsc --noEmit` | ✅ exit 0 | — |
| `pnpm lint` | ✅ exit 0 | 0 errors; 2 warnings pre-existentes en archivos no tocados |
| `pnpm build` | ✅ exit 0 | 11 routes |

## Pre-existing Failures Attribution + Probable Cause

- **Attribution (verificado directamente)**: checkout a main @ 2c9d583 → `pnpm test:integration` → **3 failed | 31 passed**, mismas 3 fallas, mismos mensajes. La rama: **3 failed | 35 passed** — la diferencia es exactamente la suite nueva de elegante (4 tests, todos pasando). Las fallas NO las causa este cambio.
- **Failures**: `rls-matrix.test.ts` guests ×3: "anonymous get_guest_rsvp returns identity…", "a guest's token resolves regardless of event status…", "a published event's guest keeps resolving while the event is flipped to draft". Patrón: `expected {…(3)} to deeply equal {…(4)}` — Received trae `cupos: 1` extra.
- **Probable cause**: drift del cambio `guest-rsvp` ya en main: migración `20260825000008_guest_rsvp_cupos.sql` (commit `15d62f0 fix(guest-rsvp): track … cupos migration (was applied out-of-band)`) redefine `get_guest_rsvp` → `TABLE(guest_name, slug, treatment, cupos)` (migración 00005 agrega la columna `guests.cupos`). Las 3 expectativas deep-equal de rls-matrix.test.ts (L390/L412/L426) se actualizaron para la columna `guests.cupos` (test L504 "guest cupos defaults to 1…") pero NO para el retorno del RPC → `toEqual` falla con el campo extra. Gate rojo de integración pre-existente en main (independiente de este cambio; requiere decisión de maintainer: actualizar las 3 expectativas o el contrato del RPC).
- **Nota operativa**: la suite de integración corrió tras e2e y falló su proof pre-rows (beforeAll 0 filas) por los artefactos `E2E-*-caso2` que e2e deja por diseño (sin cleanup). Confirmado el riesgo #3 de apply-progress: el orden canónico (test → lint → tsc → build → integration → e2e) es seguro; re-correr integración tras e2e requiere limpiar las filas `elegante-v1` con slug `e2e-%`. Limpiado durante esta verificación → suite 4/4.

## Changed-lines Confirmation

- **421 líneas** (414 added + 7 deleted) excluyendo los artefactos openspec del change-folder — coincide exactamente con el reporte de apply.
- **Data-only confirmation**: el exceso sobre el forecast (~330–390) proviene de `definitions.ts` (106L) y `config.ts` (68L), mirrors mecánicos de datos de basic-event-v1. El guard de completitud es exhaustivo (todo leaf del schema sin exención debe tener definición; "sin keys nuevas" prohíbe exenciones adicionales), por lo que el mirror NO puede encogerse sin romper el guard o inventar exenciones. Datos puros (types-only imports, cero lógica), carga de review baja, commits work-unit lo mantienen revisable. 21 sobre el budget de 400 → decisión de maintainer: single-PR Low-risk se mantiene o split si se prefiere.
- Composicion del diff: 14 archivos código/test (6 modificados + 5 nuevos template + migración + integración + e2e) + 3 docs + 11 artefactos openspec (bookkeeping SDD que viaja con el cambio, convención del repo).

## Findings

### CRITICAL
- **Ninguno.** Todo requerimiento de spec tiene prueba pasando o proof directo. Ningún criterio de aceptación roto.

### WARNING
1. **Budget de review excedido: 421 > 400 (21 líneas)** — mapea a tasks.md forecast (~330–390) y design (~300–350). El exceso es 100% datos mecánicos forzados por el guard de completitud (definitions.ts 106L + config.ts 68L, mirrors de basic; encogerse rompe el guard o exige exenciones nuevas, prohibidas por spec). No rompe spec ni AC — riesgo de carga de review. Decisión de maintainer: mantener single-PR (recomendado, work-unit commits) o dividir.
2. **Gate rojo de integración pre-existente en main (rls-matrix ×3)** — mapea a la annotación del contexto; verificado en main pristino. No es falla de este cambio, pero main está rojo en integración desde el cambio `guest-rsvp` (drift RPC cupos vs expectativas). Requiere decisión de maintainer (fuera de scope de este change).

### SUGGESTION
1. **Mensaje del proof pre-rows** — cuando e2e corrió antes, `beforeAll` falla con un length mismatch escueto (`expected 0, got 1`) sin nombrar la causa (artefactos `E2E-*-caso2`). Considerar mensaje accionable ("clean e2e elegante-v1 rows (slug e2e-%) before re-running").
2. **Flake pre-existente observado**: `save-validation-issues.spec.ts` (PR #37, no tocado por este cambio) falló 1 intento por timeout de 5s en `editor-shell` (hidratación) y pasó en retry #1. Considerar subir el timeout del shell o esperar network idle. No es regresión de este cambio.
3. **Cosmético**: `e2e/create-edit-publish.spec.ts` sin trailing newline — pre-existente (main también), no es regresión.

## PR-readiness Verdict

**PASS WITH WARNINGS** — listo para PR único a main (referenciando issue #40) + archive. Gates verdes: unit 435/435, tsc, lint, build, e2e 18/18, integración nueva 4/4 (con 3 fallas pre-existentes anotadas, no atribuibles). Sin CRITICAL. Warnings: 421>400 (data-only, irreducible) y gate rojo de integración pre-existente en main (decisión de maintainer separada). Convención git-workflow: rama feat/ desde main @ 2c9d583, 7 commits work-unit (RED→GREEN-A→GREEN-B→DB→E2E→DOCS→chore), sin push/PR aún.

## Next Recommended

1. **PR + archive** (sin fix-pass): abrir el PR único `feat/template-3-elegante-demo` → main referenciando issue #40, revisar los 7 commits locales, luego archive (sync de specs delta a `openspec/specs/`).
2. **Decisión de maintainer** (separada, no bloqueante): resolver el drift `get_guest_rsvp`/cupos en rls-matrix.test.ts (main-level red gate pre-existente) — actualizar las 3 expectativas deep-equal o el contrato del RPC.
3. **Decisión de maintainer**: mantener single-PR con 421 líneas (recomendado: exceso data-only) o dividir.

## Addendum — Deploy Gap Resolved (2026-08-27, post-verify)

**Hallazgo (manual testing)**: crear una invitación con `elegante-v1` en la app dev devolvía `{"success":false,"error":"Invalid template","code":"VALIDATION_ERROR"}`.

**Causa raíz**: la migración `20260827000001_elegante_template_check.sql` existía en el repo y estaba aplicada SOLO al stack local (553xx). La DB desplegada (`pfzhazkcyarlwazwziec`, la que usa la app vía `.env.local`) tenía `events_template_check` con solo 2 ids → el insert de `createEvent` (`src/lib/actions/events.ts:101-102`) mapeaba el error CHECK/template a "Invalid template". Zod pasaba (`TemplateIdSchema` con 3 ids). Este verify anotó "Remote vacío" en la fila del CHECK (L30) sin elevarlo a WARNING — gap de severidad del verify: la integración corre contra el stack local, no contra la DB desplegada, así que el deploy pendiente no se detecta por gates.

**Fix aplicado**: `supabase db push --yes` (CLI 2.109.1, ya linkeado vía `supabase/.temp/project-ref`) aplicó la única migración pendiente (verificado: `schema_migrations` tenía hasta `20260825000008`, faltaba solo la nuestra). Verificación post-deploy: `events_template_check` = 3 ids en la DB desplegada; smoke insert `elegante-v1` OK; id desconocido `v99` → 23514 (segunda defensa intacta); fila smoke limpiada → 0 filas pre-merge.

**Lección registrada**: los gates de integración (stack local) no cubren el deploy de migraciones a la DB desplegada; el checklist de entrega debe incluir `supabase db push` + verificación del constraint en producción. Persistido en engram (bugfix #1020).

## Skill Resolution

sdd-verify + sdd-git-workflow cargados vía skill tool (paths-injected). Persistencia: openspec change-folder `verify-report.md` + engram topic `sdd/novi-template-3-demo/verify-report` (capture_prompt false).