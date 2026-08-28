# Apply Progress: astro-pattern-system — PR-1 (A1) + PR-2 (A2 + exemption lift) + PR-3 (A3+A4+docs) COMPLETO 11/11

**Change**: astro-pattern-system
**Branch**: `feat/astro-pattern-system` (base `main` @ `600e0fd`, stacked-to-main)
**Mode**: Strict TDD (RED-GREEN-REFACTOR por unidad; runner `pnpm test`)
**Dates**: PR-1 2026-08-27 · PR-2 (parcial) 2026-08-27 · PR-2 (completion) 2026-08-27 · PR-3 (parcial) 2026-08-27 · PR-3 (completion) 2026-08-27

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

## PARTE 3 — PR-3 (A3 + A4 + docs) — COMPLETO 11/11 (size:exception APROBADO)

### Scope

Tareas 3.1–3.11 (PR-3 / A3 machinery + A4 utilidades + ADR/README + 6 spec syncs). Sub-run 3a (3.1–3.9) hizo STOP por budget guard; **`size:exception` APROBADO por el maintainer para PR-3** (registrado en este run): el slice total es **~650L** (478L del sub-run 3a + 175L del sync 3.10) vs el presupuesto de 400L — se entrega como UN solo PR-3 (single PR, stacked-to-main), mismo precedente que PR-2. Sub-run 3b (este run) completó 3.10 + 3.11.

### Commits PR-3 (locales, sin push, sin PR)

| SHA | Work unit | Tasks |
|-----|-----------|-------|
| `b57c32c` | `feat(editor): add select control machinery` | 3.1, 3.2, 3.3, 3.4, 3.5 |
| `a0983c2` | `style(templates): add scoped inv-* template utilities` | 3.6, 3.7 |
| `9bcdbb8` | `docs(adr): amend ADR-0002 with font slot family and musicUrl consumption` | 3.8 |
| `1fd6aff` | `docs(invitations): document select, typography trio, and shared sections` | 3.9 |
| `99fc094` | `chore(sdd): mark PR-3 tasks 3.1-3.9 complete` | — (tasks.md) |
| `80ab131` | `chore(sdd): record PR-3 partial apply-progress (9/11, budget stop)` | — (apply-progress) |
| `097b989` | `chore(sdd): clarify resolveSelectOptions signature deviation note` | — (apply-progress) |

### TDD Cycle Evidence PR-3 (3.1–3.9)

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 3.1 | `fieldValues.test.ts` (exhaustivo existente) + tsc | Unit | ✅ 477/477 | ✅ TS2741 (Record sin `select`) + "missing behavior for select" | ✅ (vía 3.2) | ✅ loop exhaustivo cubre 8 | ➖ none |
| 3.2 | ídem | Unit | — | — | ✅ 28/28 targeted | ✅ inputType "select" + resolve/commit genéricos | ➖ none |
| 3.3 | `fieldValues.test.ts` (tests escritos primero) | Unit | ✅ 477/477 | ✅ 5 failed (`resolveSelectOptions is not a function`) | ✅ 35/35 targeted | ✅ 5 casos: options/[]/valor/empty/placeholder | ➖ none (helper hoja pura) |
| 3.4 | (DefinitionField branch — verificado tsc+build) | Unit→build | — | — | ✅ tsc exit 0 + build OK | ✅ nullable empty-option + commit "" → null | ➖ none |
| 3.5 | `fieldValues.test.ts` (ext) | Unit | — | — | ✅ 35/35 targeted | ✅ mapping select→select + commit shared | ➖ none |
| 3.6 | `template-utilities.test.ts` + `source-contracts.test.ts` | Unit | ✅ 477/477 | — | ✅ 24/24 (template-utilities + source-contracts casos 1/4) | ✅ hexless/self-ref/reduced-motion | ➖ none |
| 3.7 | `template-utilities.test.ts` (create, escrito primero) | Unit | N/A (new) | ✅ 6 failed (keyframes/scope ausentes) | ✅ 11/11 | ✅ 7 describes: keyframes/genéricos/scope/hexless/self-ref/reduced-motion/dual-meaning | ➖ none |
| 3.8 | (ADR — doc-review REQUIRED WORK, sin gate) | docs | — | — | ✅ 4 spots amend | ✅ decisión body + Alternatives intactos; sin ADR-0006 nuevo | ➖ none |
| 3.9 | (README — doc-review REQUIRED WORK, sin gate) | docs | — | — | ✅ 6 edits | ✅ sin claims stale ("deferred"/"music out of scope"/enum sin select) | ➖ none |

**Test Summary PR-3 (3.1–3.9)**: +16 tests netos (477 → 493, 60 files). Layers: Unit (493). Pure functions: 1 (`resolveSelectOptions`).

### Gate Results PR-3 (parcial — sobre 3.1–3.9; 3.11 completo queda pendiente)

| Gate | Result |
|------|--------|
| `pnpm test` | ✅ **493 passed / 60 files** (hermético) |
| `pnpm lint` | ✅ 0 errors (2 warnings pre-existentes en `tests/integration/`, no tocados) |
| `pnpm tsc --noEmit` | ✅ exit 0 |
| `pnpm build` | ✅ exit 0 (Next.js 16.3.1) |
| `pnpm test:integration` | ⚠️ pendiente de re-correr (pre-existentes conocidos: elegante-template-check + rls-matrix ×2 — verificado idéntico a baseline en PR-2) |
| `pnpm test:e2e` | ⚠️ pendiente de re-correr (18/18 en PR-2; cero edits en anchors/specs e2e este slice) |

#### Guards PR-3 (estado final sobre 3.1–3.9)

| Guard | Estado |
|-------|--------|
| source-contracts casos 1/4 | ✅ verdes (24/24 con template-utilities; 0 hexes nuevos fuera de `.landing`; cero self-refs) |
| cycle-guard 4 slots | ✅ intacto (PR-1; no tocado) |
| completeness guard | ✅ intacto (PR-2; `select` sin instancias no viola dead-surface — el guard checa key paths) |
| parity | ✅ intacto (`TemplateIdSchema` sin edición) |
| elegante-template-check | ⚠️ pre-existente (fuera de scope A3/A4) |
| anchors e2e | ✅ cero edits en specs e2e este slice |
| chain-completitud migrador | ✅ `config_version` = 1, sin bump, sin migrador |

### Implementado (3.1–3.9)

- **3.1/3.2 select machinery**: `CONTROL_TYPES` +`"select"` (8 controles) + `FieldDefinition.options?: {label, value}[]`; `ControlBehavior.inputType` union +`"select"`; `CONTROL_BEHAVIOR.select = { inputType:"select", resolve: resolveFieldValue, commit: commitFieldValue }`. RED real: tsc TS2741 (Record incompleto) + test exhaustivo "missing behavior for select".
- **3.3 `resolveSelectOptions(field, config)`** (fieldValues.ts): puro, DOM-free — retorna `{ options: field.options ?? [], value: resolveFieldValue(...), placeholder: field.placeholder }`. 5 tests (options declaradas / sin options → [] / valor actual / null → "" / placeholder).
- **3.4 DefinitionField branch `select`**: `<select>` con opciones del string-enum + opción vacía si `nullable` (label = placeholder ?? "—"); commit "" → null vía semántica compartida. Sin instancias de campo → nada extra renderiza en producción.
- **3.5 tests**: mapping `select→select` en it.each + resolve/commit compartidos verificados contra los primitivos genéricos; loop exhaustivo auto-cubre `select`.
- **3.6 A4 CSS** (globals.css): `[class^="template-"] .inv-name-shine` (gradiente `linear-gradient(90deg, transparent, currentColor, transparent)` + `background-clip:text` + `-webkit-text-fill-color:transparent` + keyframes `inv-name-shine` background-position) y `.inv-float-arrow` (keyframes `inv-float-arrow` translateY bounce); `prefers-reduced-motion` desactiva ambas + restaura estado estático visible; comentario declara el doble significado de `inv-*` (`.landing` showcase vs utilidades `.template-*`). Hexless (0 hexes fuera de `.landing`), cero self-references.
- **3.7 `template-utilities.test.ts`** (create): 11 tests — keyframes prefijados presentes + genéricos ausentes (`@keyframes\s+name-shine\b`), scope `.template-*` nunca `.landing`, sin selector compartido, bodies hexless, sin self-refs, reduced-motion (animation:none + estado estático), comentario dual-meaning. RED real: 6 failed antes del CSS.
- **3.8 ADR-0002 amend** (4 spots): font-cycle rule → slots `--invitation-font-*` plurales (trío serif/sans/script con `firstNonNullish`) + mecanismo runtime `display=swap` vía FontLinks RSC; bullet AI-readiness → slots consumidos por editorial; recipe step 2 → trío en `theme.ts`; follow-up `musicUrl` → consumido por `music` (exención retirada, per-template para basic/elegante). Decisión body + tabla Alternatives intactos; ADR-0006 NO se creó.
- **3.9 README**: enum control +`select` (L40/L48); dead-surface → pin dual-layer per-template; narrativa trío 14 tokens + slots `--invitation-font-*`; bullet shared primitives +3 (MusicPlayer/InviteBlock/DetailsCards) + FontLinks + utilidades inv-*; `updateRootValue` en el store; "music" fuera de out-of-scope.

### Deviations from Design

1. **Scope selector de las utilidades A4**: el design/spec escriben "bajo `.template-*`"; como `.template-*` no es un selector CSS válido (el `*` requiere escape), se implementó como `[class^="template-"]` — el atributo-selector que matchea cualquier wrapper `.template-{id}` (editorial/elegante hoy; básic no tiene clase `template-*`). Mismo alcance semántico, valid CSS, y registration-economy (un template nuevo no edita globals.css).
2. **`resolveSelectOptions` firma `(field, config)`**: se mantuvo el orden literal del contrato design/task ("resolveSelectOptions(field, config)") — field primero — aunque los helpers pre-existentes de fieldValues.ts toman `(config, field)`. Inconsistencia menor documentada (verificada por tests); no se renombró para no desviar del contrato textual.

### Discoveries (3.1–3.9)

1. **El forecast de ~260L del design subestimó PR-3 de nuevo** (como PR-2): solo 3.1–3.9 suman 369L; el sync de specs (3.10) añade ~175L → ~544L. Los specs en-slice de 6 dominios son el mayor driver (docs aditivas, riesgo de review bajo).
2. **`.template-*` literal es CSS inválido**: el wildcard del design/spec debe expresarse como `[class^="template-"]` (atributo-selector) — verificado que solo los wrappers editorial/elegante usan el prefijo.
3. `-webkit-text-fill-color: transparent` + `color: currentColor` (no transparente) es el patrón que hace funcionar `background-clip:text` con `currentColor` en el gradiente — sin eso, `color: transparent` haría `currentColor` transparente (shine invisible). Bajo reduced-motion se revierte el fill para estado estático legible.
4. La rama `select` en DefinitionField se coloca ANTES del render genérico `<input>` y usa `resolveSelectOptions` — cero lógica de valor en el componente (patrón del design: switch solo de render).

### Status PR-3

**11/11 tareas PR-3 completas** (3.1–3.11). **`size:exception` APROBADO por el maintainer para PR-3** — el slice total ≈650L (478L del sub-run 3a + 175L del sync 3.10) excede el presupuesto de 400L y se entrega como UN solo PR-3 (single PR, stacked-to-main), precedente PR-2. PR-3 listo para PR/verify. Pendiente: Fase 4 (4.1–4.4).

---

## PARTE 3b — PR-3 completion: tasks 3.10 + 3.11 (este run)

### Scope

Tareas 3.10 (sync en-slice de los 6 delta specs a `openspec/specs/**`) + 3.11 (gates completos). **`size:exception` para PR-3 APROBADO y registrado por el orchestrator** (aprobación del maintainer): el run corto completa 3.10+3.11 sin tocar Fase 4.

### Commits PR-3 (sub-run 3b — locales, sin push, sin PR)

| SHA | Work unit | Tasks |
|-----|-----------|-------|
| `45800a4` | `docs(specs): sync 6 delta specs into live capability specs` | 3.10 |
| `c2721dd` | `chore(sdd): mark PR-3 tasks 3.10-3.11 complete` | — (tasks.md) |
| *(siguiente)* | `chore(sdd): finalize PR-3 apply-progress (size:exception, 11/11)` | — (apply-progress) |

### TDD Cycle Evidence PR-3 (3.10 + 3.11)

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 3.10 | diff-check vs deltas (`spec-sync-check.py`, no commit — merge no destructivo) | docs | ✅ git baseline HEAD specs | ✅ RED: 6 dominios fallan (bloques MODIFIED/ADDED ausentes o drift; `Typography Trio Font Loading` + `Template-Scoped CSS Utilities` + `Shared Components` renombrado faltan) | ✅ 6/6 GREEN (0 requirements eliminados; bloques MODIFIED/ADDED verbatim) | ✅ 6 dominios × requisito por requisito (substring de renombre detectado como no-removal vía scenarios preservados) | ➖ none (copy-full-then-edit, sin reescritura de requirements no-delta) |
| 3.11 | gates completos | — | — | — | ✅ ver abajo | ✅ anchors e2e byte-idénticos | — |

**Test Summary PR-3 (3.10–3.11)**: 0 tests nuevos (docs sync + gates). Suite total: **493 passed / 60 files** (sin regresión). Sync: 206 insertions / 37 deletions en 6 specs.

### Gate Results PR-3 (3.11 — COMPLETO)

| Gate | Result |
|------|--------|
| `pnpm test` | ✅ **493 passed / 60 files** (hermético) |
| `pnpm lint` | ✅ 0 errors (2 warnings pre-existentes en `tests/integration/`, no tocados) |
| `pnpm tsc --noEmit` | ✅ exit 0 |
| `pnpm build` | ✅ Compiled successfully (Next.js 16.3.1) |
| `pnpm test:integration` | ⚠️ 3 fallos PRE-EXISTENTES — **idénticos a baseline** (elegante-template-check filas `elegante-v1` residuales en DB local + rls-matrix ×2 RPC `get_guest_rsvp` columna extra `cupos`). NO corregidos (fuera de scope A3/A4: cero cambios DB/RLS/CHECK/RPC/Storage). |
| `pnpm test:e2e` | ✅ **18 passed (23.8s)** — anchors byte-idénticos, cero flakes |

#### Guards PR-3 (estado final 3.1–3.11)

| Guard | Estado |
|-------|--------|
| source-contracts casos 1/4 | ✅ verdes (24/24 con template-utilities; 0 hexes nuevos fuera de `.landing`; cero self-refs) |
| cycle-guard 4 slots | ✅ intacto (PR-1; no tocado) |
| completeness guard | ✅ intacto (PR-2; `select` sin instancias no viola dead-surface) |
| parity | ✅ intacto (`TemplateIdSchema` sin edición) |
| elegante-template-check | ⚠️ pre-existente (fuera de scope A3/A4) |
| anchors e2e | ✅ 18 passed — cero edits en specs e2e |
| chain-completitud migrador | ✅ `config_version` = 1, sin bump, sin migrador |

### Implementado (3.10 + 3.11)

- **3.10 sync 6 delta specs** (`openspec/specs/{domain}/spec.md`), copy-full-then-edit con precedente component-definition-layer:
  - `invitation-template`: Purpose actualizado (trío aditivo 14 tokens, slots `--invitation-font-*`, carga OFL config-driven); MODIFIED ×4 (Single Source 11→14 tokens + "Trio additive without version bump"; Renderer Factory renderOrder 8 + `music`; Styling Contract slots plurales `firstNonNullish` + ciclo-guard 4 slots; Font-Variable Lifecycle kept-as-is scoped al literal + defaults trío en los 3 `theme.ts`) + ADDED Typography Trio Font Loading (OFL, runtime `display=swap` no-bloqueante).
  - `component-definitions`: MODIFIED ×2 (FieldDefinition `control` +`select` + `options?: {label,value}[]` machinery-only; Completeness Guard `musicUrl` per-template "not consumed by this template's renderOrder" + pin dual-layer + "Control type without instances is not dead surface") — Purpose y Registration Economy intactos.
  - `shared-primitives`: MODIFIED Shared Components renombrado a 8 (bullets MusicPlayer/InviteBlock/DetailsCards + 4 scenarios nuevos: renders-only-when-set, reduced-motion, pairs, hierarchy) + ADDED Template-Scoped CSS Utilities (inv-*) A4 (hexless, keyframes prefijados, reduced-motion, dual-meaning) — Shared Extraction Criteria/useCountdown/Shared Utils intactos.
  - `schema-driven-editor`: MODIFIED Definition-Driven Tabs and Controls — cláusula musicUrl INVERTIDA (control iff sección consumidora; scenarios MusicUrl present/absent + select dropdown + anchors aditivos) — Field Value Semantics y E2E Anchor Contract intactos.
  - `template-editorial-calida`: Purpose (8 secciones, trío config-driven, Playfair default serif); MODIFIED ×2 (Theme Tokens "7 tokens + trío", scenario "Trio defaults resolve config-driven"; Section Contract renderOrder 8 con `music` + scenario "MusicPlayer floating only when musicUrl set") — Motion & Progressive Enhancement intacto.
  - `template-elegante-v1`: Purpose (trío defaults + exención per-template); MODIFIED ×2 (Data-Only Entry +"Trio defaults present without breaking purity"; Shared Section Reuse — `musicUrl` per-template, trío definido no exento) — Public Render/Registration Economy/Pre-rows CHECK intactos.
  - **Verificación (acceptance 3.10)**: 0 requirements eliminados; bloques MODIFIED/ADDED verbatim contra los deltas del change folder (script `spec-sync-check.py`, 6/6 GREEN; renombre de "Shared Components" detectado como no-removal vía scenarios preservados).
- **3.11 gates**: suite completa verde (test 493/60, lint 0err, tsc 0, build OK, e2e 18/18); integración 3 fallos pre-existentes idénticos a baseline (documentados, fuera de scope).

### Deviations from Design (3.10 + 3.11)

1. **Sync en-slice en apply (no en archive)**: el precedente component-definition-layer difirió el sync al archive; este cambio lo hace en-slice por decisión del maintainer (size:exception) — los deltas del change folder siguen siendo la fuente hasta archive, y el live `openspec/specs/**` queda sincronizado ya. Los 6 specs live no fueron editados en fases anteriores (spec-format-decisions).
2. Ninguna otra desviación: la verificación "0 requirements eliminados" se cumplió; `Shared Components` (shared-primitives) renombrado por el delta (5→8) con los 3 scenarios viejos preservados — no es una remoción.

### Discoveries (3.10 + 3.11)

1. **El forecast de ~175L para 3.10 fue casi exacto**: 206 insertions / 37 deletions (243 líneas de diff) — los syncs de specs son mayormente aditivos (ADDED blocks + scenarios nuevos), con pocas deleciones (renombres/reescrituras de bloques MODIFIED).
2. **Verificación "0 requirements eliminados" requiere chequeo por CONTENIDO, no por nombre**: el delta renombra "Shared Components" (extiende el parenthetical 5→8) — un match por heading exacto lo marcaría como remoción (falso positivo). El criterio correcto es scenarios/body preservados.
3. Los spec edits no tocan código: `pnpm test` quedó en 493/60 (cero delta de tests) y los anchors e2e byte-idénticos (18/18) — el sync es puramente documental.

### Status PR-3 (final)

**11/11 tareas PR-3 completas** (3.1–3.11). PR-3 completo listo para PR/verify. Pendiente: Fase 4 (4.1–4.4, merges stacked-to-main + verificación final + rollback verificado).

---

## Pending (siguientes slices)

- **Fase 4 (verificación final stacked-to-main)**: 4.1 merge PR-1 → main → rebase/recreate PR-2; 4.2 merge PR-2 → main → rebase/recreate PR-3; 4.3 suite completa en main (unit/integration/e2e/lint/tsc/build + guard inventory por grep/diff); 4.4 rollback verificado por PR. PR-1, PR-2 y PR-3 (3.1–3.11) están implementados y verdes localmente en `feat/astro-pattern-system`.

## Pre-existing failures (reportados, no corregidos — fuera de scope)

Integración: `elegante-template-check` (filas `elegante-v1` residuales en DB local — verificado idéntico a baseline en el run 2b) y `rls-matrix` ×2 (RPC `get_guest_rsvp` columna extra `cupos` — verificado idéntico). E2E: 18/18 verde en el run 2b (los 2 flaky históricos por timing pasaron sin rerun). Recomendación: cleanup de filas `elegante-v1` y decisión sobre pin `cupos` antes de la verificación final (no bloquean PR-2).