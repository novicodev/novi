# Apply Progress: astro-pattern-system — PR-1 (A1) + PR-2 (A2 + exemption lift) COMPLETO

**Change**: astro-pattern-system
**Branch**: `feat/astro-pattern-system` (base `main` @ `600e0fd`, stacked-to-main)
**Mode**: Strict TDD (RED-GREEN-REFACTOR por unidad; runner `pnpm test`)
**Dates**: PR-1 2026-08-27 · PR-2 (parcial) 2026-08-27 · PR-2 (completion) 2026-08-27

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

## PARTE 2 — PR-2 (A2 + exemption lift) — COMPLETO 14/14

### Scope

Tareas 2.1–2.14 (PR-2 / A2). **`size:exception` APROBADO por el maintainer para PR-2**: el slice total es **659L** (464L comprometidos en el run parcial + 195L del run de completion) vs el presupuesto de 400L — se entrega como UN solo PR-2 (single PR, stacked-to-main). NO se tocaron tareas PR-3.

### Sub-run 2a: tasks 2.1–2.13 (parcial, 9/14) — STOP por budget guard

Detalle completo del sub-run 2a (commits, TDD evidence 2.1–2.6/2.11–2.13, gates parciales, deviations, discoveries) en la versión previa de este artifact — resumen:

#### Commits PR-2 (sub-run 2a — locales, sin push, sin PR)

| SHA | Work unit | Tasks |
|-----|-----------|-------|
| `e1f5b5e` | `feat(invitations): add shared MusicPlayer/InviteBlock/DetailsCards` | 2.11, 2.12 |
| `0975402` | `feat(editor): lift musicUrl exemption with root-scalar path support` | 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.13 |
| `1698822` | `chore(sdd): mark PR-2 tasks 2.1-2.6/2.11-2.13 complete` | — (tasks.md) |

#### TDD Cycle Evidence PR-2 (sub-run 2a)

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

**Test Summary PR-2 (sub-run 2a)**: +16 tests netos (449 → 465, 58 files). Pure functions: 3 (`musicUrlPresent`, `inviteSegments`, `parseDetailPairs`).

### Sub-run 2b: tasks 2.7–2.10 + 2.14 (completion — este run)

**Tareas implementadas**: `updateRootValue` en editorStore, `readAtPath` bare-key, rama raíz en DefinitionField, `editorStore.test.ts` (create, node-env) + extensión `fieldValues.test.ts`, y gates 2.14 completos.

#### Commits PR-2 (sub-run 2b — locales, sin push, sin PR)

| SHA | Work unit | Tasks |
|-----|-----------|-------|
| `65afdd8` | `feat(editor): write root scalars via updateRootValue and bare-key readAtPath` | 2.7, 2.8, 2.10 |
| `80bf4c6` | `feat(editor): commit root-scalar fields via updateRootValue in DefinitionField` | 2.9 |
| `c69a72b` | `chore(sdd): mark PR-2 tasks 2.7-2.10/2.14 complete` | — (tasks.md) |

#### TDD Cycle Evidence PR-2 (sub-run 2b)

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 2.7 | `src/stores/editorStore.test.ts` (create) | Unit | ✅ 465/465 | ✅ 6 failed (`updateRootValue` inexistente) | ✅ 35/35 (targeted) | ✅ 7 casos: write/clear/no-op-dirty/publishable×2/updateSection-intacto/defensivo | ➖ none (patrón idéntico a updateSection) |
| 2.8 | `src/lib/editor/fieldValues.test.ts` (ext) | Unit | ✅ 465/465 | ✅ 3 failed (bare-key `musicUrl` → undefined) | ✅ 35/35 (targeted) | ✅ 5 casos: string/null/dot-intact/resolve/commit | ➖ none (rama mínima) |
| 2.9 | (DefinitionField rama raíz — verificado tsc+build) | Unit→build | — | ✅ (RED de 2.7 exige `updateRootValue` en el store) | ✅ tsc exit 0 + build OK | ✅ sección-key usa `updateSection` (tsc + test 2.7) | ➖ none |
| 2.10 | `editorStore.test.ts` + `fieldValues.test.ts` ext (escritos primero) | Unit | — | ✅ (es el RED de 2.7/2.8) | ✅ 477/477 suite completa | ✅ 12 tests nuevos | ➖ none |
| 2.14 | gates completos | — | — | — | ✅ ver abajo | — | — |

**Test Summary PR-2 (sub-run 2b)**: +12 tests netos (465 → 477, 59 files). Layers: Unit (477). Approval: 0. Pure functions: 0 nuevas (rama mínima en `readAtPath`; acción store imperativa por naturaleza).

#### Gate Results PR-2 (2.14 — COMPLETO)

| Gate | Result |
|------|--------|
| `pnpm test` | ✅ **477 passed / 59 files** (hermético) |
| `pnpm lint` | ✅ 0 errors (2 warnings pre-existentes en `tests/integration/`, no tocados) |
| `pnpm tsc --noEmit` | ✅ exit 0 |
| `pnpm build` | ✅ Compiled successfully (Next.js 16.3.1) |
| `pnpm test:integration` | ⚠️ 3 fallos PRE-EXISTENTES — **verificados idénticos a baseline** este run (corrido con stack docker up): `elegante-template-check` (filas `elegante-v1` residuales en DB local, expects 0 got 3) + `rls-matrix` ×2 (RPC `get_guest_rsvp` columna extra `cupos`). NO corregidos (fuera de scope A2: cero cambios DB/RLS/CHECK/RPC/Storage). |
| `pnpm test:e2e` | ✅ **18 passed (22.1s)** — anchors byte-idénticos, cero flakes este run |

#### Guards PR-2 (estado final)

| Guard | Estado |
|-------|--------|
| source-contracts casos 1/4 | ✅ intactos (84/84 en verificación directa; cero edits en `globals.css`) |
| cycle-guard 4 slots | ✅ intacto (PR-1; no tocado) |
| completeness guard | ✅ exemption rework + pin dual-layer iff (L174 sin musicUrl; L345 invertido; L389 intacto); razón vieja "deferred" pinneada como stale |
| parity (`registry.test.ts` + `TemplateIdSchema`) | ✅ intacto; adapters↔renderOrder cubre `music` vía Record (8 ≡ 8) |
| elegante-template-check | ⚠️ pre-existente (filas `elegante-v1` en DB local — idéntico a baseline, no tocable por A2) |
| anchors e2e | ✅ **18 passed** — `Fecha`/`Título`/tab `Hero`/`Guardar`/`Publicar`/`"Georgia, serif"` intactos (labels nuevos aditivos: tab "Música", "URL de música") |
| chain-completitud migrador | ✅ `config_version` = 1, sin bump, sin migrador |

#### Implementado (sub-run 2b — write-path de root scalars)

- **`updateRootValue` (editorStore)**: `(key: keyof InvitationConfig, value: string|boolean|null) => void` — set directo de scalar raíz con `computeDerived` (isDirty/hasPublishable recomputados). Única mutación nueva del store; `updateSection` shallow-merge intacto (verificado por test). Defensivo: no-op si `config` null.
- **`readAtPath` bare-key (fieldValues)**: `dot < 0` → `config[path]` (antes `dot <= 0` → undefined). `musicUrl` lee la raíz del config; paths con `.` intactos (rama `dot === 0` defensiva conservada).
- **DefinitionField rama raíz**: `field.path.indexOf(".") === -1` → `updateRootValue` (antes del split de sección); campos section-key siguen usando `updateSection` como hoy. Con esto el write-path del editor editorial queda COMPLETO: el campo `musicUrl` (tab "Música") ahora lee Y escribe la hoja raíz.
- **Tests (node-env, sin DOM)**: `editorStore.test.ts` (7 tests — write/clear/no-op-derived-recompute/publishable-recompute/updateSection-intacto/defensivo) + 5 tests bare-key en `fieldValues.test.ts` (readAtPath string/null/dot-intact, resolveFieldValue musicUrl, commit musicUrl nullable).

#### Size:exception (registro)

PR-2 completo = **659L** (code-only, vs `ba3c173`): 464L del sub-run 2a (449 insertions + 15 deletions, 17 archivos) + **195L del sub-run 2b** (71 insertions + 1 deletion en 4 archivos + `editorStore.test.ts` nuevo de 123L). El forecast del design (~370L) y la estimación del orchestrator (~100L restantes) quedaron cortos: los tests de store/fieldValues con el estilo de comentarios del repo son más grandes de lo estimado. **Aprobación del maintainer registrada: `size:exception` para PR-2** — se entrega como UN solo PR-2 (single PR, stacked-to-main). PR-3 permanece como slice separado (~260L estimado, bajo presupuesto).

#### Deviations from Design (sub-run 2b)

None — implementation matches design (D7: `updateRootValue` + `readAtPath` bare-key + DefinitionField rama raíz, exactamente la firma `updateRootValue(key: keyof InvitationConfig, value: string|boolean|null)` del design).

#### Discoveries (sub-run 2b)

1. **El estado intermedio advertido en el sub-run 2a queda RESUELTO**: tras `0975402`, el editor editorial renderizaba el campo `musicUrl` pero el write-path estaba inerte (teclear llamaba a `updateSection("", …)` → key `""` transitoria que Zod stropeaba al guardar). Con `65afdd8`+`80bf4c6` el campo lee (readAtPath bare-key) y escribe (updateRootValue vía DefinitionField rama raíz). PR-2 completo NO aterriza con campo inerte.
2. **Ninguna key nueva nullable+optional violada**: `musicUrl` ya era `nullable().optional()`; `updateRootValue` acepta `string|boolean|null` pero el tipo de `musicUrl` restringe a `string|null` (el arm boolean queda para futuros scalars raíz, cubierto por la firma tipada + tsc).
3. La acción del store es imperativa por naturaleza (no pura) — el patrón del repo (updateSection/setGallery) se replica sin forzar pureza; la lógica derivada (`computeDerived`) ya era pura y se reutiliza.

### Deviations from Design (PR-2 total — sub-run 2a, conservadas)

1. **`generateEditorModel.test.ts` sync** — el design no lista este archivo, pero es el MISMO guard dead-surface en la capa generated-model que el editor consume: sin el sync, el modelo generado de editorial (con musicUrl definida) rompe "no musicUrl control in either template". Sync coherente con el escenario spec "MusicUrl control present in consuming template".
2. Nota menor: `registry.test.ts` NO requirió edición (el "(verificar)" del design se cumplió: `Object.keys(adapters)` ≡ renderOrder auto-cubre `music` vía el Record tipado).

### Discoveries (PR-2 total — sub-run 2a, conservadas)

1. **El forecast de ~370L subestimó PR-2**: solo shared components + utils + 3 suites = 315L; el slice completo suma 659L. Los tamaños reales de componentes/tests con el estilo de comentarios del repo exceden la estimación del design.
2. (RESUELTO en 2b) Estado intermedio tras commits 1+2: el editor editorial renderizaba el campo musicUrl, pero el write-path estaba inerte hasta 2.9.
3. Tipado: `templateRegistry[id].renderOrder` es union literal por template — `.includes("music")` en tests requiere `as readonly string[]`.

### Status PR-2

**14/14 tareas PR-2 completas** (2.1–2.14). PR-2 listo para PR/verify. Pendiente: PR-3 (3.1–3.11) y Fase 4.

---

## Pending (siguientes slices)

- **PR-3** (A3+A4+docs): tareas 3.1–3.11 — control `select` machinery + utilidades `inv-*` + ADR-0002 amend + README + sync 6 deltas (~260L estimado, bajo presupuesto).
- Fase 4: merges stacked-to-main + verificación final + rollback verificado (4.1–4.4).

## Pre-existing failures (reportados, no corregidos — fuera de scope)

Integración: `elegante-template-check` (filas `elegante-v1` residuales en DB local — verificado idéntico a baseline en el run 2b) y `rls-matrix` ×2 (RPC `get_guest_rsvp` columna extra `cupos` — verificado idéntico). E2E: 18/18 verde en el run 2b (los 2 flaky históricos por timing pasaron sin rerun). Recomendación: cleanup de filas `elegante-v1` y decisión sobre pin `cupos` antes de la verificación final (no bloquean PR-2).