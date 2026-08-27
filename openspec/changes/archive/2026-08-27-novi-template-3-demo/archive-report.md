# Archive Report — novi-template-3-demo

**Change**: `novi-template-3-demo` — Template #3 registration-economy demo (`elegante-v1`): folder data-only + 3 one-line registrations + 3 test-guard syncs + pre-rows CHECK migration (`events_template_check` → 3 ids) — **cero edits de lógica de editor/renderer** — y corrección del overclaim del ADR-0002 ("3 registrations", guards ≠ lógica).
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-27
**Mode**: `openspec` (artefactos en el repo) con réplica engram · este archive dir conserva el change folder completo (audit trail) + sync de specs live
**Branch**: `feat/template-3-elegante-demo` (desde main @ `2c9d583`) — single PR · **PR #42 OPEN** (no mergeado; el maintainer mergea; este commit de archive viaja en el PR)
**Verify**: **PASS WITH WARNINGS** (sin CRITICAL; 1 budget WARNING + 1 gate rojo de integración pre-existente en main anotado)
**Issue**: novicodev/novi#40 (approved) · Follow-up creado: novicodev/novi#43 (drift rls-matrix, fuera de scope)

---

## Executive Summary

El change entregó el demo completo de registration-economy (issue #40): **`elegante-v1`** como entrada data-only de 5 archivos (`index/config/theme/definitions/compose`) reutilizando las 7 secciones compartidas + el bespoke `gallery`, las **3 registraciones de una línea** (registry entry, literal `TemplateIdSchema`, COMPOSES del renderer), los **3 syncs de test-guard** (`definitions.test.ts`, `registry.test.ts`, `source-contracts.test.ts` case-6), la **migración CHECK pre-rows** `20260827000001_elegante_template_check.sql` (00003 copy pattern, rollback block, sin RLS/backfill/ALTER), la **suite de integración** (4/4: 0 pre-rows, 3 ids OK, unknown→23514, cleanup), el **caso e2e** (crear→editar→guardar→publicar→render público, template seleccionado por VALUE) y los **3 fixes de docs** (doc-review REQUIRED WORK #1/#2/#7: README L40, README root L95, ADR-0002 recipe steps 4–5).

**Cero edits de lógica de editor/renderer** (grep + diff probado: `git diff main...HEAD -- src/lib/editor/ src/invitations/editor/` vacío; sin BESPOKE_PANELS/EditorClientWrapper; renderer solo +4 líneas import+entry). Gates verdes: **unit 435/435** (baseline main 425, +10 exacto), tsc 0, lint 0 errores, build 0, **e2e 18/18** (17 pre-existentes + case2; 1 flake pre-existente en retry). Integración: suite nueva 4/4 + 5 suites existentes pasan; **3 fallas pre-existentes** en `rls-matrix.test.ts` verificadas idénticas en main pristino @ `2c9d583` (drift del cambio `guest-rsvp`: RPC `get_guest_rsvp` retorna `TABLE(..., cupos)` pero 3 expectativas deep-equal aún asertan 3 campos) — NO atribuibles a este change; **trackeadas como follow-up #43**.

**Deploy gap resuelto (addendum en verify-report)**: la migración estaba aplicada solo al stack local; la DB desplegada (`pfzhazkcyarlwazwziec`) tenía el CHECK de 2 ids → `createEvent` mapeaba el error CHECK a "Invalid template". Fix: `supabase db push --yes` (CLI 2.109.1) aplicó la migración pendiente; verificado post-deploy (`events_template_check` = 3 ids, smoke insert OK, `v99`→23514, fila limpiada → 0 pre-merge). Lección persistida en engram (bugfix #1020): los gates de integración (stack local) no cubren el deploy de migraciones; el checklist de entrega debe incluir `supabase db push` + verificación del constraint en producción.

**421 líneas > 400 (21 sobre budget)**: exceso 100% datos mecánicos forzados por el guard de completitud (`definitions.ts` 106L + `config.ts` 68L, mirrors de basic — encogerse rompe el guard o exige exenciones nuevas, prohibidas por spec). Decisión de maintainer: mantener single-PR Low-risk (recomendado) o dividir.

---

## Completeness vs Acceptance Criteria (issue #40)

| AC | Estado | Proof |
|----|--------|-------|
| **AC1** — e2e: template #3 renders publicly; generated editor fully editable | ✅ **Satisfied** | e2e case2: editor-shell visible, gating Publicar disabled→enabled, "Guardado ✓", "¡Publicado ✓!", render público en slug derivado sin 404 (`Bienvenidos a {title}`); edita Fecha (Información) + Título (Hero). e2e 18/18 (verify-report §Completeness, fila "Public Render and Generated Editor Editable" [E][S]) |
| **AC2** — zero editor/renderer-logic edits (grep + parity + registration-economy) | ✅ **Satisfied** | `git diff main...HEAD -- src/lib/editor/ src/invitations/editor/` vacío; sin BESPOKE_PANELS/EditorClientWrapper; literales fuera de `src/templates/**` = solo las 2 registraciones sancionadas (enum, COMPOSES) + DEFAULT_TEMPLATE_ID/fixtures pre-existentes; gate 7.7 de apply-progress + verify-report [S] |
| **AC3** — CHECK migration + rollback notes; old+new ids valid; 0 pre-rows | ✅ **Satisfied** | Migración aplicada local + **DB desplegada (deploy gap resuelto, addendum)**; `events_template_check` = 3 ids (pg_constraint); integración 4/4 (3 ids insertan OK, unknown-v99 → 23514 segunda defensa); rollback block restaura CHECK 2-id; 0 filas `elegante-v1` pre-merge (proof beforeAll + post-deploy) |
| **AC4** — `pnpm test` green; completeness guard with documented exemptions only | ✅ **Satisfied** | unit **435/435** (baseline 425, +10); guard de completitud verde con set de exenciones documentado de basic (SHARED_LEAF + EDITORIAL_ONLY_LEAVES + SHARED_SECTION `["footer"]`), cero keys nuevas |
| Gates extra (proposal) — lint / tsc / build | ✅ **Satisfied** | lint 0 errores (2 warnings pre-existentes), `tsc --noEmit` 0, `pnpm build` 0 (11 routes), e2e 18/18 |

> **4/4 AC satisfechos + gates verdes**. Sin CRITICAL. Warnings: 421>400 (data-only irreducible) y gate rojo de integración pre-existente en main (rls-matrix ×3, follow-up #43).

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `template-elegante-v1` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/template-elegante-v1/spec.md`: 5 requirements (Data-Only Template Entry, Shared Section Reuse with Documented Exemptions, Public Render and Generated Editor Editable, Registration Economy, Pre-rows CHECK Migration) — 10 escenarios. |
| `invitation-template` | **Updated (delta merge)** | Purpose + provenance `novi-template-3-demo`; "Typed Template Registry" literal → 3 entries (+ escenario GIVEN 3 ids); escenario "Add second template without migration" → **"Add template with pre-rows CHECK migration"** (ejemplo `elegant-v1`→`elegante-v1`); "TemplateIdSchema ↔ Registry Parity Guard" → CHECK actualizado por migración pre-rows (ver `event-management`); "Declared Font-Variable Lifecycle" escenario pin → 3 ids. 0 requirements eliminados (10 pre-existentes intactos salvo replacements 1:1 declarados). |
| `component-definitions` | **Updated (delta merge)** | "Definition Completeness Guard" escenario GIVEN → 3 templates; **"Registration Economy (ADR-0002 amendment)"** reescrito: +3 test-guard syncs + migración CHECK in-slice + set de exenciones heredado; nuevo escenario "Test guards sync, not editor logic". |
| `event-management` | **Updated (delta merge)** | "Event Row with Registry-Key Template" CHECK → 3 ids; escenario "Migration idempotent both keys" → **"Migration idempotent all keys"** ("los tres valores permitidos"). |
| `public-landing` | **Updated (delta merge)** | "Source-Contract Guard Suite" caso 6 → wording registry-derived ("deep-equals the shipped template ids"); escenario "Template parity unaffected" → "3 tras `elegante-v1`". R8 intacta. |

> **Total**: 5 dominios sincronizados (1 creado + 4 mergeados). Merge **NO destructivo**: 0 requirements eliminados; regla `rules.archive` ("advertir antes de mergear deltas destructivos"): NO aplica.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | **19/19 (100%)** — 7 fases (RED → GREEN-A → GREEN-B → DB → E2E → DOCS → GATES) | `sdd/novi-template-3-demo/tasks` (Engram #1013) + `apply-progress` (#1015) |
| Verify | **PASS WITH WARNINGS** — sin CRITICAL; 2 warnings anotados | `sdd/novi-template-3-demo/verify-report` (Engram #1017, incl. addendum deploy-gap) |
| Unit (hermético) | ✅ **435/435** (54 files; baseline main 425 → +10 exacto) | gates re-run por verify en branch HEAD `69d34c9` |
| Lint / tsc / build | ✅ 0 errores (2 warnings pre-existentes) · ✅ tsc clean · ✅ build 0 (11 routes) | ídem |
| E2E (Playwright, prod-build) | ✅ **18/18 efectivo** (17 pre-existentes + case2 elegante; 1 flake pre-existente en retry) | ídem |
| Integración | ✅ suite nueva **4/4** + 5 suites existentes; ⚠️ 3 fallas pre-existentes rls-matrix (verificadas en main pristino; follow-up #43) | ídem |
| TDD | ✅ STRICT — RED (1.1 parity enum3≠registry2) → GREEN-A → GREEN-B → DB → E2E; evidencia por tarea | apply-progress #1015 §TDD Cycle |
| Zero-edits | ✅ grep-proven — `git diff main...HEAD -- src/lib/editor/ src/invitations/editor/` vacío | verify #1017 [S] + apply gate 7.7 |
| Changed lines | **421** (414 added + 7 deleted, sin artefactos openspec) — 21 sobre budget 400, data-only irreducible | verify #1017 §Changed-lines |

---

## Escenarios (spec #1009 — 31 escenarios)

**31 COMPLIANT** — todos los escenarios de las 5 specs delta pasan o tienen proof directo. **0 CRITICAL · 0 PARTIAL carried** (el change no toca las superficies [E] llevadas del archive anterior).

| Estado | Escenarios |
|--------|-----------|
| ✅ Compliant (31) | template-elegante-v1: registry parity 3 ids · data-only purity · completeness w/ documented exemptions · e2e anchors hold · public render · editor fully editable · zero editor/renderer edits · economy by unit guards · CHECK accepts 3 ids · rollback restores 2-id — invitation-template: resolve template (3 ids) · unknown → null/404 · add template with pre-rows CHECK migration · parity green · drift caught · font lifecycle (4) · registry single source — component-definitions: editable-surface coverage (3 templates) · no dead controls · exemption drift caught · editor consumes registry generically · test guards sync, not editor logic — event-management: create w/ valid key · reject unknown (23514) · migration idempotent all keys — public-landing: caso 6 registry-derived · template parity unaffected |

---

## Desviaciones aceptadas (ledger de verify)

1. **421 líneas vs presupuesto 400 (21 sobre)**: ACCEPTED — exceso 100% datos mecánicos forzados por el guard de completitud (definitions.ts 106L + config.ts 68L, mirrors exactos de basic; encogerse rompe el guard o exige exenciones nuevas, prohibidas por spec). Carga de review baja, commits work-unit. Decisión de maintainer: mantener single-PR (recomendado) o dividir.
2. **Gate rojo de integración pre-existente en main (rls-matrix ×3)**: ACCEPTED — verificado idéntico en main pristino @ `2c9d583`; drift del cambio `guest-rsvp` (RPC `get_guest_rsvp` con `cupos` vs expectativas deep-equal de 3 campos). NO atribuible; **follow-up #43** (requiere decisión de maintainer: actualizar expectativas o contrato del RPC).
3. **Deploy gap detectado post-verify (manual testing)**: RESUELTO — migración aplicada a la DB desplegada vía `supabase db push`; addendum en verify-report (committed `16fe13a`); lección (gates locales no cubren deploy) persistida en engram #1020.

## Verification Gates (branch HEAD `69d34c9` + addendum `16fe13a`; baseline main `2c9d583`)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm test` | ✅ 435/435 (54 files) | 425 pre-existentes + 10 del change |
| `pnpm test:integration` | ⚠️ 3 pre-existing failures | suite nueva 4/4 + 5 suites pasan; rls-matrix ×3 idénticas en main pristino (follow-up #43) |
| `pnpm test:e2e` | ✅ 18/18 efectivo (exit 0) | case2 elegante-v1 ✓; 1 flake pre-existente (save-validation-issues, retry pass) |
| `npx tsc --noEmit` | ✅ exit 0 | — |
| `pnpm lint` | ✅ exit 0 | 0 errors; 2 warnings pre-existentes |
| `pnpm build` | ✅ exit 0 | 11 routes |
| DB desplegada (`pfzhazkcyarlwazwziec`) | ✅ CHECK = 3 ids (post `supabase db push`) | deploy-gap addendum; smoke insert OK; `v99` → 23514; 0 filas pre-merge |
| Superficie protegida | ✅ intacta | cero diffs en `src/lib/editor/**`/`src/invitations/editor/`; BESPOKE_PANELS sin cambios |
| E2E anchors | ✅ 3/3 | Fecha (event.date), Título (hero.title), tab Hero, placeholder "Georgia, serif" |

---

## PR / Commits

**PR #42** (OPEN — https://github.com/novicodev/novi/pull/42): `feat(templates): elegante-v1 registration-economy demo + CHECK migration (#40)` — head `feat/template-3-elegante-demo` → base `main`, **8 commits**, single-PR (maintainer mergea). Los 7 primeros verificados por sdd-verify; el 8º (`16fe13a`) registra el addendum del deploy-gap. Este commit de archive se añade como 9º en la misma rama (viaja con el PR).

| Commit | Descripción |
|--------|-------------|
| `0e6040a` | feat(templates): add elegante-v1 literal to TemplateIdSchema enum (RED) |
| `d1ef330` | feat(templates): add elegante-v1 data-only template entry and registrations (GREEN-A) |
| `2542d0f` | test(templates): sync the 3 test guards for elegante-v1 (GREEN-B) |
| `258357e` | feat(db): extend events_template_check to elegante-v1 pre-rows + integration test |
| `94c8c28` | test(e2e): add elegante-v1 create-edit-publish case to critical flow |
| `93088b5` | docs(invitations): fix stale no-DB-change claims and ADR-0002 recipe |
| `69d34c9` | chore(sdd): mark novi-template-3-demo tasks complete and record apply-progress |
| `16fe13a` | chore(sdd): record deploy-gap resolution addendum in verify-report |
| *(este commit)* | docs(sdd): archive novi-template-3-demo and sync capability specs |

---

## Archive Contents

> Artefactos del change en el repo (store openspec); este archive dir conserva el change folder **completo** (audit trail) + los delta specs que se mergearon + los pointers engram.

- `archive-report.md` ✅ — este reporte (audit summary + pointers)
- `exploration.md` ✅ · `proposal.md` ✅ · `doc-review-report.md` ✅ · `design.md` ✅ · `tasks.md` ✅ (19/19 [x]) · `apply-progress.md` ✅ · `verify-report.md` ✅ (incl. addendum deploy-gap)
- `specs/template-elegante-v1/spec.md` ✅ — delta = spec completa — copiada a `openspec/specs/template-elegante-v1/spec.md`
- `specs/invitation-template/spec.md` ✅ — delta (5 MODIFIED) — mergeado al live en este archive
- `specs/component-definitions/spec.md` ✅ — delta (2 MODIFIED) — mergeado al live en este archive
- `specs/event-management/spec.md` ✅ — delta (1 MODIFIED) — mergeado al live en este archive
- `specs/public-landing/spec.md` ✅ — delta (1 MODIFIED) — mergeado al live en este archive

Hermano pointer (convención de archives previos): `openspec/changes/archive/novi-template-3-demo.md` = copia idéntica de este reporte.

**Artifact pointers (Engram, project `novi`)**:

| Artefacto | topic_key | Obs ID |
|-----------|-----------|--------|
| Exploration | `sdd/novi-template-3-demo/explore` | #1002 |
| Proposal | `sdd/novi-template-3-demo/proposal` | #1005 |
| Doc-review | `sdd/novi-template-3-demo/doc-review-report` | #1007 |
| Spec (deltas, 5 dominios) | `sdd/novi-template-3-demo/spec` | #1009 |
| Design | `sdd/novi-template-3-demo/design` | #1011 |
| Tasks (19/19) | `sdd/novi-template-3-demo/tasks` | #1013 |
| Apply-progress | `sdd/novi-template-3-demo/apply-progress` | #1015 |
| Verify-report (PASS WITH WARNINGS + addendum) | `sdd/novi-template-3-demo/verify-report` | #1017 |
| Deploy-gap lección (bugfix) | — | #1020 |
| Archive-report (réplica de este reporte) | `sdd/novi-template-3-demo/archive-report` | (este save) |

Verificación archive (Step 4):

- [x] Main specs actualizadas correctamente — 1 dominio nuevo creado + 4 mergeados (0 requirements eliminados)
- [x] Change folder movido a archive con prefijo ISO — `openspec/changes/novi-template-3-demo/` → `openspec/changes/archive/2026-08-27-novi-template-3-demo/`
- [x] Archive contiene todos los artefactos (proposal, specs, design, tasks, apply-progress, verify-report, archive-report)
- [x] Active changes ya no tiene este change
- [x] Merge no destructivo — 0 requirements eliminados en cualquier dominio

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/template-elegante-v1/spec.md` — **Created** (capability template #3 demo, 5 requirements / 10 escenarios)
- `openspec/specs/invitation-template/spec.md` — **Updated** (registry 3 ids; "Add template with pre-rows CHECK migration"; parity/CHECK notes; pin 3 ids)
- `openspec/specs/component-definitions/spec.md` — **Updated** (Registration Economy corregida: 3 registros + 3 test-guard syncs + migración in-slice; exenciones heredadas)
- `openspec/specs/event-management/spec.md` — **Updated** (CHECK 3 ids; "Migration idempotent all keys")
- `openspec/specs/public-landing/spec.md` — **Updated** (caso 6 registry-derived; escenario 3 ids)

Próximos changes deben leer estas specs como baseline; modificarlas requiere nuevo delta spec (no editar directo).

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — 19/19 tasks, gates verdes en la rama (435/435 unit · tsc · lint · build · e2e 18/18 · integración nueva 4/4), **4/4 AC de issue #40 satisfechos**, sin CRITICAL, deploy-gap resuelto y documentado.

**Estado de entrega**:
- **PR #42 OPEN** — no mergeado; el maintainer mergea. Este commit de archive está en la rama (commit local; la rama ya está pusheada, por lo que el archive commit requiere push para viajar en el PR — confirmar antes de pushear).
- **Follow-up #43** creado — drift `get_guest_rsvp`/`cupos` en `rls-matrix.test.ts` (gate rojo de integración pre-existente en main; decisión de maintainer fuera de scope).
- **421 > 400** — decisión de maintainer: mantener single-PR (recomendado: exceso data-only) o dividir.

**Follow-ups pendientes (ninguno bloquea)**:
1. Resolver el drift rls-matrix (#43): actualizar las 3 expectativas deep-equal o el contrato del RPC `get_guest_rsvp`.
2. Decisión de maintainer sobre las 421 líneas (single-PR recomendado).
3. SUGGESTIONs de verify: mensaje accionable en el proof pre-rows ("clean e2e elegante-v1 rows (slug e2e-%)"); timeout del editor-shell para el flake pre-existente de save-validation-issues; trailing newline en create-edit-publish.spec.ts (cosmético).

No se implementó código adicional en esta fase (solo sync de specs + archive dir + commit, per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (1 dominio creado + 4 mergeados; 0 requirements eliminados).*