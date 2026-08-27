# Archive Report — novi-component-definition-layer

**Change**: `novi-component-definition-layer` — Capa de datos ComponentDefinition por template (incluida la superficie oculta editorial), editor 100% generado desde definiciones (schema-driven, ~440 líneas de field JSX escrito a mano eliminadas), `config_version` embebida en el blob con migrador puro forward-only en los 3 boundaries de lectura, errores multi-issue con paths solo en el boundary de guardado del editor, y estado explícito de config inválida que reemplaza el reset silencioso del draft.
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-27
**Mode**: `engram` (artefactos de planning en Engram; este repo conserva la convención de audit trail openspec — este archive dir + sync de specs live) · Réplica del reporte: Engram `sdd/novi-component-definition-layer/archive-report`
**Branch**: `main` — force-chained · stacked-to-main: PRs #34 → #35 → #36 → fix-pass #37, todos mergeados a main con merge commit antes del archive
**Verify**: **PASS WITH WARNINGS** (re-verificación scoped post fix-pass) — 20/20 tasks, gates verdes en main @ `8961581`, CRITICAL #1 resuelto con evidencia RED→GREEN e2e; warnings restantes = material de follow-up, ninguno bloquea
**Issue**: novicodev/novi#11 (STEP 2)

---

## Executive Summary

El change entregó las tres slices + fix-pass completas: **PR-1 / #34 (`e4e2a26`)** — capa de definiciones data-only (`src/lib/editor/definitions.ts` + `src/templates/{basic-event-v1,editorial-calida-v1}/definitions.ts`) con guard de completitud machine-managed de 31 tests (exemption drift, no dead controls, anchors e2e pineados en data, `registry.ts` sin edits); **PR-2 / #35 (`33c3589`)** — editor generado (`buildEditorModel` + semántica de valores pura en `fieldValues.ts`/`controls.ts`, `DefinitionField`/`DefinitionSection`/`GalleryPanel` bespoke, `EditorClientWrapper` 679→~250L, net −88 líneas en el dir del editor) con suite e2e 15/15 y CERO edits de anchors; **PR-3 / #36 (`7a2939b`)** — `config_version: z.number().int().default(1)` + `CURRENT_CONFIG_VERSION`, migrador puro total forward-only (`migrations/invitationConfig.ts`, chain-completeness testado), multi-issue en `updateDraftConfig` (no-write on failure) + publishEvent/permissive `[slug]`, `configInvalid` explícito (data-loss path del silent-reset eliminado), ADR-0006 y deltas de spec de invitation-template en-slice; **fix-pass / #37 (`8961581`)** — resuelve el CRITICAL #1 de verify: el toast de guardado renderiza TODOS los issues con su field path (`event.description: … · location.name: …`), probado por e2e RED→GREEN genuino (`save-validation-issues.spec.ts`, el transcript RED mostró literalmente el anti-pattern `Error: <issues[0].message>`).

El único CRITICAL de la verificación quedó resuelto y re-verificado en main @ `8961581`: **425/425 unit · lint 0 errores (2 warnings pre-existentes) · tsc clean · e2e 17/17** (16 pre-existentes + 1 nueva). Sin regresión en ninguna superficie protegida: los 4 specs del editor byte-idénticos en todo el rango `e4e2a26^..8961581`. Veredicto final: **PASS WITH WARNINGS** — archivado 2026-08-27: deltas mergeados a specs live (`invitation-editor` +1 requirement ADDED; `invitation-template` ×2 MODIFIED ya sync-eados en-slice por tasks 2.6/3.6) + 3 dominios nuevos creados wholesale (`component-definitions`, `schema-driven-editor`, `config-migration`).

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `invitation-template` | **Updated (in-slice, verificado en archive)** | Los 2 requirements MODIFIED ya fueron aplicados al spec live durante PR-3 (task 3.6, commit `b0181aa`): **"InvitationConfigSchema Single Source"** (+`config_version` en la shape pineada, escenario nuevo "Un-versioned blob defaults to 1", wording corregido de los 11 tokens) y **"Backward Compatibility Invariant"** relajado a additive-with-defaults (breaking changes gated en bump de `config_version` + caso de migrador; 3 escenarios). Purpose line con provenance del change. Este archive lo verifica, no lo re-escribe. |
| `invitation-editor` | **Updated (delta merge en archive)** | 1 requirement ADDED aplicado al spec live: **"Multi-Issue Save Error Surfacing"** (todos los issues con su field path, nunca solo `issues[0].message`; no-write de `draft_config`; `isDirty=true` preservado; strictness SOLO en el boundary de guardado) — 2 escenarios, append tras "Explicit Save to draft_config". El MODIFIED "Zustand Hydration and Live Preview" (wording mechanism-agnostic, task 2.6 / commit `427d353`) ya estaba en el live spec — verificado. |
| `component-definitions` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/component-definitions/spec.md`: 3 requirements (FieldDefinition/ComponentDefinition Shapes, Definition Completeness Guard con exemption drift, Registration Economy per ADR-0002 amendment) — 6 escenarios. |
| `schema-driven-editor` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/schema-driven-editor/spec.md`: 3 requirements (Definition-Driven Tabs and Controls, Field Value Semantics con fallbackKey/coerción, E2E Compatibility Anchor Contract) — 7 escenarios. |
| `config-migration` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/config-migration/spec.md`: 3 requirements (Pure Migrator at Read Boundaries, Permissive Render Paths Strict Save Boundary, No Silent Draft Reset con CHAR-002) — 6 escenarios. |

> **Total**: 5 dominios sincronizados (2 verificados in-slice/mergeados + 3 dominios nuevos). Merge **NO destructivo**: 0 requirements eliminados; los requirements pre-existentes de `invitation-editor` (4) y `invitation-template` (10) quedan intactos salvo los replacements 1:1 ya declarados por los deltas. Estructura post-merge: invitation-editor 5 requirements, invitation-template 10, component-definitions 3, schema-driven-editor 3, config-migration 3. Regla `rules.archive` («advertir antes de mergear deltas destructivos»): NO aplica — 0 eliminaciones.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | **20/20 (100%)** — PR-1 (1.1–1.6) · PR-2 (2.1–2.7) · PR-3 (3.1–3.7) + fix-pass F.1–F.6 | `sdd/novi-component-definition-layer/tasks` (Engram #994, rev 4) |
| Verify | **PASS WITH WARNINGS** — CRITICAL #1 RESUELTO, 0 CRITICAL abierto | `sdd/novi-component-definition-layer/verify-report` (Engram #998, rev 2, sección re-verification) |
| Unit (hermético) | ✅ **425/425** (54 files, 403 + 22 nuevas del change) | gates re-run por verify en main @ `8961581` |
| Lint / tsc | ✅ 0 errores, 2 warnings pre-existentes (tests/integration) · ✅ tsc clean | ídem |
| E2E (Playwright, prod-build) | ✅ **17/17** (15 pre-existentes + `corrupt-draft-config` + `save-validation-issues`) | ídem |
| TDD | ✅ STRICT — RED→GREEN verificado por tarea en las tablas de apply-progress (#996); triangulación genuina auditada | #996 + #998 §TDD Compliance |
| E2E anchors | ✅ CERO edits — git diff de los 4 specs protegidos byte-idéntico en `e4e2a26^..8961581` | #998 checks (d)–(g) |

---

## Escenarios (spec #992 — 31 escenarios)

**26 COMPLIANT** · **4 PARTIAL carried** (warnings de capa de evidencia, pre-existentes al change, no regresiones) · **1 CRITICAL → RESUELTO** por fix-pass #37.

| Estado | Escenarios |
|--------|-----------|
| ✅ Compliant (26) | component-definitions: pure data · control enum · editable-surface coverage · no dead controls · exemption drift · registry-generic editor — schema-driven-editor: no musicUrl (dual-layer pin) · fallbackKey · empty-coercion · e2e green unchanged · anchors pinned — invitation-editor: all-issues action · **all-issues UI (resuelto por #37)** — invitation-template: shared schema · gallery Zod · 11 tokens nullable · guest/music optional · un-versioned→1 · blob renders identically · additive non-breaking · breaking gated — config-migration: v0 migrates · v1 passthrough · boundaries exhaustive · stray key renders · invalid draft explicit · CHAR-002 preserved |
| ⚠️ PARTIAL carried (4) | generated editor exposes hidden surface [E] (unit-complete + browser-proven en template básico; sin e2e del editor editorial) · load+preview on edit [E] · instant preview on field edit [E] · no false dirty [E] (mecanismo unit-sound; sin aserción directa de browser — paridad pre-change, protegido por regresión) |
| ❌→✅ CRITICAL resuelto | all issues shown in UI [E] — fix-pass #37: toast multi-issue con paths + e2e `save-validation-issues.spec.ts` RED→GREEN; re-verificado 17/17 en main @ `8961581` |

---

## Desviaciones aceptadas (ledger de verify)

1. **Líneas gross ~756/~980/~746 vs presupuesto 400/PR**: ACCEPTED — contrato force-chained aceptado en advance; disclosed por PR en su body; skew mecánico test-heavy (~57% tests en PR-1); PR-2 net **−88** líneas en el dir del editor.
2. **Ripple de `config_version`** (template configs +3 líneas / +1 exemption / fixture +1): ACCEPTED — forzado por el machine-guard; el guard funcionó como fue diseñado (caught the new leaf LIVE).
3. **rows normalization 3/2/2 → all `rows={3}`** (cosmético, spec-silent), **maxLength declarado sin wire** y **updateDraftConfig sin migrar**: ver SUGGESTIONs 4–6 de verify — sin violación de spec, material de follow-up.

## Verification Gates (final, main @ `8961581`)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm test` | ✅ 425/425 (54 files) | 403 pre-existentes + 22 del change |
| `pnpm lint` | ✅ 0 errores / 2 warnings | warnings pre-existentes en tests/integration (`service`, `updErr`) |
| `pnpm tsc --noEmit` | ✅ clean | exit 0 |
| `pnpm test:e2e` | ✅ 17/17 (17.6s) | prod-build en webServer (`pnpm build && pnpm start`); nuevo spec green first-try |
| Superficie protegida | ✅ intacta | 4 specs del editor byte-idénticos; `editor-shell`/`toast-message`/`Guardar`/`Publicar`/`Fecha`/`Título`/`Hero`/"Georgia, serif" preservados |
| CHAR-002 | ✅ preservado | auth gate precede fetch de draft; sin nuevas columnas draft-carrying; revoke anon de `draft_config` intacto |

---

## PRs mergeados

| PR | Merge a main | Slice |
|----|--------------|-------|
| [#34](https://github.com/novicodev/novi/pull/34) | `e4e2a26` | Data layer (definitions + guard 31 tests; commits `7a6416b`, `98f3d35`) |
| [#35](https://github.com/novicodev/novi/pull/35) | `33c3589` | Editor generation (commits `569f02c`, `5122c58`, `427d353`) |
| [#36](https://github.com/novicodev/novi/pull/36) | `7a2939b` | Migration + explicit errors (commits `6b41936`, `a6f3dad`, `b0181aa`) |
| [#37](https://github.com/novicodev/novi/pull/37) | `8961581` | Fix-pass CRITICAL #1 (commit `98f0380`, "Refs #11") |

**Main HEAD final**: `896158113a40930356fbae039ef33b10289ce080`

---

## Archive Contents

> Artefactos de planning en **Engram** (store primario de esta sesión); este dir conserva el audit summary + los delta specs que se mergeaaron + los pointers.

- `archive.md` ✅ — este reporte (audit summary + pointers)
- `specs/invitation-template/spec.md` ✅ — delta (2 MODIFIED) — mergeado al live en PR-3 (`b0181aa`), verificado en archive
- `specs/invitation-editor/spec.md` ✅ — delta (1 MODIFIED + 1 ADDED) — MODIFIED in-slice (`427d353`), ADDED mergeado en archive
- `specs/component-definitions/spec.md` ✅ — dominio nuevo — copiado wholesale a `openspec/specs/component-definitions/spec.md`
- `specs/schema-driven-editor/spec.md` ✅ — dominio nuevo — copiado wholesale a `openspec/specs/schema-driven-editor/spec.md`
- `specs/config-migration/spec.md` ✅ — dominio nuevo — copiado wholesale a `openspec/specs/config-migration/spec.md`

Hermano pointer (convención de archives previos): `openspec/changes/archive/novi-component-definition-layer.md` = copia idéntica de este reporte.

**Artifact pointers (Engram, project `novi`)**:

| Artefacto | topic_key | Obs ID |
|-----------|-----------|--------|
| Proposal | `sdd/novi-component-definition-layer/proposal` | #990 |
| Doc-review | `sdd/novi-component-definition-layer/doc-review-report` | #991 |
| Spec (deltas) | `sdd/novi-component-definition-layer/spec` | #992 |
| Design | `sdd/novi-component-definition-layer/design` | #993 |
| Tasks (20/20) | `sdd/novi-component-definition-layer/tasks` | #994 |
| Apply-progress (PR-1+2+3+fix-pass) | `sdd/novi-component-definition-layer/apply-progress` | #996 |
| Verify-report (PASS WITH WARNINGS @ `8961581`) | `sdd/novi-component-definition-layer/verify-report` | #998 |
| Archive-report (réplica de este reporte) | `sdd/novi-component-definition-layer/archive-report` | (este save) |

Verificación archive (Step 4):

- [x] Main specs actualizadas correctamente — 1 ADDED mergeado + 2 MODIFIED verificados + 3 dominios nuevos creados
- [x] Archive dir creado con prefijo ISO — `openspec/changes/` no tenía change folder activo (artefactos engram-only); convención espejada compactamente
- [x] Archive contiene el audit summary + los 5 delta specs + pointers a todos los artefactos
- [x] Merge no destructivo — 0 requirements eliminados en cualquier dominio

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/component-definitions/spec.md` — **Created** (capa de definiciones data-only + guard de completitud + registration economy, 3 requirements)
- `openspec/specs/schema-driven-editor/spec.md` — **Created** (editor generado desde definiciones, semántica de valores, contrato de anchors e2e, 3 requirements)
- `openspec/specs/config-migration/spec.md` — **Created** (`config_version` + migrador forward-only en 3 boundaries, render permissive / save estricto, no silent reset, 3 requirements)
- `openspec/specs/invitation-editor/spec.md` — **Updated** ("Multi-Issue Save Error Surfacing" añadido; wording mechanism-agnostic ya in-slice)
- `openspec/specs/invitation-template/spec.md` — **Updated in-slice** (schema con `config_version`; invariant de compatibilidad aditiva; verificado en archive)

Próximos changes deben leer estas specs como baseline; modificarlas requiere nuevo delta spec (no editar directo).

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — 20/20 tasks + fix-pass, gates verdes en main @ `8961581` (425/425 unit · lint 0 err · tsc clean · e2e 17/17), CRITICAL resuelto con evidencia RED→GREEN, 0 requirements eliminados.

**Follow-ups pendientes (material de verify — ninguno bloquea)**:
1. E2E browser-driven del editor de la superficie oculta editorial (escenario "Generated editor exposes the hidden surface [E]").
2. Wiring de `maxLength` (~20 FieldDefinitions ya lo declaran) + `rows` en FieldDefinition para textareas.
3. Control `musicUrl` cuando una sección del renderer lo consuma (registrado en ADR-0002; dual-layer pin vigente).
4. Template #3 como demostración de registration-economy (folder + `definitions.ts` + 3 one-line) + migración DB CHECK pre-rows.
5. Care-point: `updateDraftConfig` no corre `migrateConfig` — revisar cuando aterrice config v2.
6. (Opcional) Aserciones directas de browser para los [E] carried (load+preview, instant preview, no-false-dirty).

No se implementó código adicional en esta fase (solo sync de specs + archive dir per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (1 ADDED + 2 MODIFIED verificados in-slice + 3 dominios nuevos; 0 requirements eliminados).*
