# Apply Progress: astro-pattern-system — PR-1 (A1) + PR-2 partial (A2 + exemption lift)

**Change**: astro-pattern-system
**Branch**: `feat/astro-pattern-system` (base `main` @ `600e0fd`, stacked-to-main)
**Mode**: Strict TDD (RED-GREEN-REFACTOR por unidad; runner `pnpm test`)
**Dates**: PR-1 2026-08-27 · PR-2 (parcial) 2026-08-27

---

## PARTE 1 — PR-1 (A1, trío tipográfico aditivo) — COMPLETO

### Scope

Solo tareas 1.1–1.11 (PR-1 / A1). NO se tocaron tareas PR-2 ni PR-3 en ese slice.

### Commits PR-1 (locales, sin push, sin PR — lo crea el orquestador)

| SHA | Work unit | Tasks |
|-----|-----------|-------|
| `418e9f7` | `feat(templates): add additive typography trio tokens` | 1.1, 1.2, 1.10 |
| `b36439e` | `feat(templates): add invitation font slots and trio defaults` | 1.3, 1.4, 1.5 |
| `824e221` | `feat(invitations): add runtime FontLinks loading` | 1.6, 1.7, 1.8, 1.9 |

Diff del slice vs `main` (600e0fd): **269 insertions / 8 deletions / 15 archivos** (277 líneas — bajo presupuesto 400).

### TDD Cycle Evidence PR-1

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 1.1 (RED) | `src/templates/definitions.test.ts` (guard existente) | Unit | ✅ 435/435 | ✅ guard nombra `theme.fontSerif/fontSans/fontScript` en los 3 | — | ✅ 3 templates | ➖ none |
| 1.2 (GREEN) | ídem + `invitation.test.ts` pin 14 tokens | Unit | — | — | ✅ 62/62 guard+registry+renderer | ✅ nullability pins trío | ➖ none |
| 1.3 | `themeVars.test.ts` (slots nuevos) | Unit | ✅ 16/16 (10 pasan pre) | ✅ 6 tests fallan (slots/defaults ausentes) | ✅ 16/16 | ✅ 4-slot cycle-guard pin | ✅ export `firstNonNullish` |
| 1.4 | `themeVars.test.ts` (tests escritos primero) | Unit | — | ✅ (es el RED de 1.3) | ✅ 16/16 | ✅ override + fallback + purity | ➖ none |
| 1.5 | `themeVars.test.ts` EXPECTED_DEFAULTS + diff byte-idéntico | Unit | — | — | ✅ 16/16 | ✅ 3 templates defaults | ✅ kept-as-is literal |
| 1.6 | `fonts.test.ts` (módulo inexistente) | Unit | N/A (new) | ✅ Cannot find module | ✅ 9/9 | ✅ 6 casos | ✅ hoja pura |
| 1.7 | `fonts.test.ts` (escrito primero) | Unit | N/A (new) | ✅ | ✅ 9/9 | ✅ encoding/precedencia/skip | ➖ none |
| 1.8 | (componente RSC, verificado tsc+build) | Unit→build | N/A (new) | — | ✅ tsc + build | ✅ dedupe Set | ➖ none |
| 1.9 | `registry.test.ts` (wrap callable) | Unit | ✅ 449/449 suite | — | ✅ suite | ✅ solo editorial consume | ➖ none |
| 1.10 | `definitions.test.ts` (11→14 + cobertura trío) | Unit | — | ✅ toHaveLength(11) falla | ✅ 449/449 | ✅ 3 templates no-exentas | ➖ none |
| 1.11 | gates completos | — | — | — | ✅ ver abajo | — | — |

**Test Summary PR-1**: +14 tests netos (435 → 449). Layers: Unit (449). Pure functions: 4 (`googleFontsCssUrl`, `resolveTrioFonts`, `NEXT_FONT_FAMILIES` const, re-export `firstNonNullish`).

### Gate Results PR-1

| Gate | Result |
|------|--------|
| `pnpm test` | ✅ 449 passed / 55 files (hermético) |
| `pnpm lint` | ✅ 0 errors (2 warnings pre-existentes en `tests/integration/`) |
| `pnpm tsc --noEmit` | ✅ exit 0 |
| `pnpm build` | ✅ success (Next.js 16.3.1) |
| `pnpm test:integration` | ⚠️ 3 fallos PRE-EXISTENTES (probados en baseline `600e0fd`: idénticos) |
| `pnpm test:e2e` | ✅ 16 passed + 2 flaky que pasan en rerun limpio (timing pre-existente) |

---

## PARTE 2 — PR-2 (A2 + exemption lift) — PARCIAL: 9/14 tareas, STOP por budget guard

### Scope

Tareas 2.1–2.13 implementadas (9/14). **STOPPED en el boundary por el guard de ~400 líneas**: el slice acumula **464 líneas cambiadas** (449 insertions + 15 deletions vs `ba3c173`). El orquestador decide el split PR-2b (tareas 2.7–2.10 + 2.14 ≈ 80–100L) o acepta `size:exception`. NO se tocaron tareas PR-3.

### Commits PR-2 (locales, sin push, sin PR)

| SHA | Work unit | Tasks |
|-----|-----------|-------|
| `e1f5b5e` | `feat(invitations): add shared MusicPlayer/InviteBlock/DetailsCards` | 2.11, 2.12 |
| `0975402` | `feat(editor): lift musicUrl exemption with root-scalar path support` | 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.13 |
| `1698822` | `chore(sdd): mark PR-2 tasks 2.1-2.6/2.11-2.13 complete` | — (tasks.md) |

### TDD Cycle Evidence PR-2 (parcial)

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 2.11 | `utils/{music,invite,details}.test.ts` (create) | Unit | N/A (new) | ✅ Cannot find module ×3 | ✅ 13/13 | ✅ 4+4+5 casos (happy + edge) | ➖ none |
| 2.12 | (componentes thin, verificado tsc+build) | Unit→build | N/A (new) | — | ✅ tsc + build | ✅ early-return/gate/hierarchy | ➖ none |
| 2.1 (RED) | `registry.test.ts` + `definitions.test.ts` (guard) + tsc | Unit | ✅ 449/449 | ✅ tsc TS2741 + registry ✗ + guard ✗ | ✅ (vía 2.2–2.4) | ✅ 3 frentes | ➖ none |
| 2.2 | (componente sección, verificado tsc+build) | Unit→build | N/A (new) | — | ✅ tsc + build | ✅ data-driven musicUrl | ➖ none |
| 2.3 | `registry.test.ts` (adapters↔renderOrder) | Unit | ✅ suite | ✅ 1 failed (7 adapters vs 8) | ✅ 465/465 | ✅ 8 ≡ 8 | ➖ none |
| 2.4 | (index data-only, verificado tsc) | Unit | — | — | ✅ tsc | ✅ parity registry | ➖ none |
| 2.5 | `definitions.test.ts` (guard completeness) | Unit | ✅ suite | ✅ RED (musicUrl uncovered + section sin def) | ✅ 465/465 | ✅ nullability pin musicUrl | ➖ none |
| 2.6 | `generateEditorModel.test.ts` (tabs 8) | Unit | ✅ suite | ✅ RED (7 tabs esperado vs 8) | ✅ 465/465 | ✅ FieldPath widening | ➖ none |
| 2.13 | `definitions.test.ts` (rework) | Unit | ✅ suite | ✅ 7 failed (guard + iff + tabs + scoping) | ✅ 465/465 | ✅ iff/razón/stale-pin | ➖ none |
| 2.7–2.10 | PENDIENTES (PR-2b) | — | — | — | — | — | — |
| 2.14 | PENDIENTES (gates) | — | — | — | — | — | — |

**Test Summary PR-2 (parcial)**: +16 tests netos (449 → 465, 58 files). Layers: Unit (465). Approval: 0. Pure functions: 3 (`musicUrlPresent`, `inviteSegments`, `parseDetailPairs`).

### Gate Results PR-2 (parcial — 2.14 pendiente)

| Gate | Result |
|------|--------|
| `pnpm test` | ✅ **465 passed / 58 files** (hermético) |
| `pnpm lint` | ✅ 0 errors (2 warnings pre-existentes en `tests/integration/`, no tocados) |
| `pnpm tsc --noEmit` | ✅ exit 0 |
| `pnpm build` | ✅ Compiled successfully (Next.js 16.3.1) |
| `pnpm test:integration` | ⏸️ NO corrido este run (requiere stack docker local). Los 3 fallos pre-existentes (baseline `600e0fd`) NO son tocables por A2: cero cambios en DB/RLS/CHECK/RPC/Storage. |
| `pnpm test:e2e` | ⏸️ NO corrido (anchors no tocados por construcción: cero edits en specs e2e, `EditorClientWrapper`, labels existentes ni `globals.css`). |

### Guards PR-2 (estado)

| Guard | Estado |
|-------|--------|
| source-contracts casos 1/4 | ✅ intactos (cero edits en `globals.css`) |
| cycle-guard 4 slots | ✅ intacto (PR-1; no tocado) |
| completeness guard | ✅ exemption rework + pin dual-layer iff (L174 sin musicUrl; L345 invertido; L389 intacto en L452); razón vieja "deferred" pinneada como stale |
| parity (`registry.test.ts` + `TemplateIdSchema`) | ✅ intacto; adapters↔renderOrder cubre `music` vía Record (8 ≡ 8) |
| elegante-template-check | ⏸️ pre-existente (filas `elegante-v1` en DB local) — A2 no lo toca |
| anchors e2e | ✅ intactos por construcción (labels nuevos aditivos: tab "Música", "URL de música") |
| chain-completitud migrador | ✅ `config_version` = 1, sin bump, sin migrador |

### Implementado (resumen PR-2 parcial)

- **Shared components +3** (`src/invitations/shared/components/`): `MusicPlayer` ("use client", early-return si `!musicUrlPresent`, botón flotante fijo + `<audio loop>`, gate click SIN autoplay, `motion-reduce:animate-none`, variant/className para diseño inyectado), `InviteBlock` (jerarquía familia→nombres→CTA), `DetailsCards` (tarjetas con símbolo, pares "detalle; valor"). Cero tokens editoriales hardcodeados.
- **Puros +3** (`src/invitations/shared/utils/`): `musicUrlPresent`, `inviteSegments`, `parseDetailPairs` — patrón useCountdown, DOM-free, 13 tests.
- **Sección `music` editorial**: renderOrder 7→8 con `music` en índice 6 (array exacto del spec), `sections/Music.tsx` (envuelve MusicPlayer con `var(--brand)`/`var(--accent-gold)`), adapter en `compose.tsx`, sections map en `index.ts`, ComponentDefinition (tab "Música", field `musicUrl` text nullable).
- **Root-scalar path**: `RootScalarPath = "musicUrl"` + `FieldPath = FieldPaths | RootScalarPath` en `src/lib/editor/definitions.ts` (`config_version` excluido, machine-managed).
- **Exemption rework**: `musicUrl` fuera de `SHARED_LEAF_EXEMPTIONS`; `PER_TEMPLATE_LEAF_EXEMPTIONS` basic/elegante con razón **"not consumed by this template's renderOrder"**, editorial `[]`; pin dual-layer iff; test L345 invertido; L389 intacto; razón vieja "deferred" pinneada como stale.
- **Sync en-slice del guard a la capa generated-model**: `generateEditorModel.test.ts` — tabs editorial 7→8 (añade `music`), control musicUrl scoped a template consumidor.

### Deviations from Design (PR-2 parcial)

1. **`generateEditorModel.test.ts` sync** — el design no lista este archivo, pero es el MISMO guard dead-surface en la capa generated-model que el editor consume: sin el sync, el modelo generado de editorial (con musicUrl definida) rompe "no musicUrl control in either template". Sync coherente con el escenario spec "MusicUrl control present in consuming template".
2. Nota menor: `registry.test.ts` NO requirió edición (el "(verificar)" del design se cumplió: `Object.keys(adapters)` ≡ renderOrder auto-cubre `music` vía el Record tipado).

### Discoveries (PR-2 parcial)

1. **El forecast de ~370L subestimó PR-2**: solo shared components + utils + 3 suites = 315L; el slice completo (con exemption rework) suma 464L. Los tamaños reales de componentes/ tests con el estilo de comentarios del repo exceden la estimación del design. PR-2b (2.7–2.10 + 2.14) ≈ 80–100L → slice de reparto seguro.
2. **Estado intermedio tras commits 1+2**: el editor editorial renderiza el campo musicUrl, pero el write-path aún no está (2.9 pendiente): teclear en él llama hoy a `updateSection("", …)` que crea una key `""` transitoria en config — Zod la STROPEA al guardar (sin corrupción persistida, el edit se pierde silenciosamente). Si el orquestador separa PR-2a (commits 1+2) de PR-2b, PR-2a aterriza con el campo inerte: recomendar PR-2b inmediato o aceptar la nota de atomicidad (el design define el rollback atómico a nivel PR completo).
3. Tipado: `templateRegistry[id].renderOrder` es union literal por template — `.includes("music")` en tests requiere `as readonly string[]`.

### Status PR-2

**9/14 tareas PR-2 completas** (2.1–2.6, 2.11–2.13). **STOP en el boundary de ~400L** (464L acumulados). Pendientes: 2.7 (`updateRootValue`), 2.8 (`readAtPath` bare-key), 2.9 (DefinitionField rama raíz), 2.10 (fieldValues.test ext + editorStore.test create), 2.14 (gates). El orquestador decide: PR-2b (~100L) o `size:exception`.

---

## Pending (siguientes slices)

- **PR-2b** (si el orquestador lo aprueba): tareas 2.7–2.10 + 2.14 — updateRootValue + readAtPath bare-key + DefinitionField rama raíz + editorStore.test.ts (node-env) + gates PR-2.
- PR-3 (A3+A4+docs): tareas 3.1–3.11 — control `select` machinery + utilidades `inv-*` + ADR-0002 amend + README + sync 6 deltas.
- Fase 4: merges stacked-to-main + verificación final + rollback verificado.

## Pre-existing failures (reportados, no corregidos — fuera de scope)

Integración: `elegante-template-check` (filas `elegante-v1` residuales en DB local) y `rls-matrix` ×2 (RPC `get_guest_rsvp` columna extra `cupos`) — probados pre-existentes en baseline `600e0fd`. E2E: 2 flaky por timing (editor-shell) que pasan en rerun. Recomendación: cleanup de filas `elegante-v1` y decisión sobre pin `cupos` antes de la verificación final (no bloquean PR-2).