# Apply Progress: astro-pattern-system — PR-1 slice (A1, additive typography trio)

**Change**: astro-pattern-system
**Slice**: PR-1 (A1) — trío tipográfico aditivo (~270L forecast; 277 actual)
**Branch**: `feat/astro-pattern-system` (base `main` @ `600e0fd`, stacked-to-main)
**Mode**: Strict TDD (RED-GREEN-REFACTOR por unidad; runner `pnpm test`)
**Date**: 2026-08-27

## Scope

Solo tareas 1.1–1.11 (PR-1 / A1). NO se tocaron tareas PR-2 (2.1–2.14) ni PR-3 (3.1–3.11).

## Commits (locales, sin push, sin PR — lo crea el orquestador)

| SHA | Work unit | Tasks |
|-----|-----------|-------|
| `418e9f7` | `feat(templates): add additive typography trio tokens` | 1.1, 1.2, 1.10 |
| `b36439e` | `feat(templates): add invitation font slots and trio defaults` | 1.3, 1.4, 1.5 |
| `824e221` | `feat(invitations): add runtime FontLinks loading` | 1.6, 1.7, 1.8, 1.9 |

Diff del slice vs `main` (600e0fd): **269 insertions / 8 deletions / 15 archivos** (277 líneas total — bajo presupuesto 400).

## TDD Cycle Evidence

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

**Test Summary**: +14 tests netos (435 → 449). Layers: Unit (449). Approval: 0. Pure functions: 4 (`googleFontsCssUrl`, `resolveTrioFonts`, `NEXT_FONT_FAMILIES` const, re-export `firstNonNullish`).

## Gate Results (1.11)

| Gate | Result |
|------|--------|
| `pnpm test` | ✅ **449 passed / 55 files** (hermético) |
| `pnpm lint` | ✅ 0 errors (2 warnings pre-existentes en `tests/integration/`, no tocados) |
| `pnpm tsc --noEmit` | ✅ exit 0 |
| `pnpm build` | ✅ success (Next.js 16.3.1) |
| `pnpm test:integration` | ⚠️ **3 fallos PRE-EXISTENTES** (probados en baseline `600e0fd` vía worktree: idénticos `2 failed/4 passed`, `3 failed/31 passed`). No causados por A1 — ver Discoveries. |
| `pnpm test:e2e` | ✅ 16 passed + 2 flaky que pasan en rerun limpio (timing pre-existente) |
| source-contracts casos 1/4 | ✅ intactos (cero edits en `globals.css`) |
| cycle-guard 4 slots | ✅ test nuevo pinea `--invitation-font-*` ×4 |
| completeness guard | ✅ trío DEFINIDO en 3 templates (no exento) |
| parity (`registry.test.ts` + `TemplateIdSchema`) | ✅ intacto |
| elegante-template-check | ⚠️ fallo pre-existente (filas `elegante-v1` en DB local); A1 no lo toca |
| chain-completitud migrador | ✅ `config_version` = 1 (sin bump, sin migrador) |
| anchors e2e | ✅ `Fecha`/`Título`/tab `Hero`/`Guardar`/`Publicar`/`Georgia, serif` intactos — cero edits en `EditorClientWrapper`, `globals.css`, specs e2e |

## Implementado (resumen)

- `themeSchema` → **14 tokens** (`+fontSerif/fontSans/fontScript`, `nullable().optional()`, aditivo, `config_version` = 1, sin migrador — ADR-0006).
- Trío definido en los 3 `definitions.ts` (panel theme, control `"text"`, `nullable:true`, placeholders Playfair Display/DM Sans/Parisienne|Great Vibes) — guard exige definir, no exentas.
- `themeVars.ts`: export `firstNonNullish`; `EDITORIAL_THEME_VARS` +3 slots `--invitation-font-serif/sans/script` (cadenas `["fontSerif"]` etc.); `--invitation-font-family` intacto; ciclo-guard cubre los 4; `--font-serif` (Playfair) nunca reescrito.
- 3 `theme.ts`: defaults trío por template (editorial Playfair/DM Sans/Parisienne · basic+elegante Playfair/DM Sans/Great Vibes) + `ThemeConfig` extendido; literal `fontFamily` de basic `var(--font-geist-sans)` byte-idéntico (verificado vía diff).
- `fonts.ts` (hoja pura): `googleFontsCssUrl` (espacios→`+`, `+`→`%2B`, `display=swap`), `NEXT_FONT_FAMILIES` {Playfair Display, Instrument Sans, Instrument Serif, Geist Mono}, `resolveTrioFonts` (evento > defaults > null, skip next/font).
- `FontLinks.tsx` (RSC): preconnects + stylesheet links deduped; `null` sin familias; sin `@import googleapis`.
- `compose.tsx` editorial: `wrap()` emite `<FontLinks theme defaults/>` — único template con tabla consumidora.
- Guards sync: `invitation.test.ts` pin 14 tokens; `definitions.test.ts` `toHaveLength(14)` + cobertura trío.

## Discoveries

1. **Suite unitaria creció**: config.yaml dice "211 unit" pero `pnpm test` corre 449 en 55 archivos (drift del doc, no bloqueante).
2. **Integración con 3 fallos pre-existentes** (NO causados por A1, probado en worktree baseline `600e0fd` con salida idéntica): (a) `elegante-template-check` — quedan 2 filas `template="elegante-v1"` en la DB local de runs previos (el test espera 0 pre-rows); (b) `rls-matrix` ×2 — el RPC `get_guest_rsvp` devuelve columna extra `cupos:1` no pineada. Son drift de estado DB/RPC; requerirían cleanup de filas o sync del test, fuera de scope A1.
3. **E2E 2 flaky pre-existentes** (`slug-collision`, `save-validation-issues` — timing `editor-shell`); ambos pasan en rerun limpio.
4. `NEXT_FONT_FAMILIES` derivado de `src/app/layout.tsx` (Playfair→`--font-serif`, Instrument Sans→`--font-sans`, Instrument Serif, Geist Mono).

## Deviations from Design

Ninguna funcional. Nota menor: `resolveTrioFonts` aplica el skip `NEXT_FONT_FAMILIES` internamente (devuelve `null` para familias ya cargadas vía next/font) en lugar de filtrar en `FontLinks` — decisión para que el skip sea testeable como función pura (spec "Playfair nunca genera link runtime" queda pinneada en `fonts.test.ts`). Comportamiento idéntico al flujo del design (Secuencia 1).

## Status

**11/11 tareas PR-1 completas** (1.1–1.11). Listo para que el orquestador cree el PR-1 (stacked-to-main, base `main`).

## Pending (siguientes slices)

- PR-2 (A2): tareas 2.1–2.14 — MusicPlayer/InviteBlock/DetailsCards + lift exemption `musicUrl` + sección `music` editorial.
- PR-3 (A3+A4+docs): tareas 3.1–3.11 — control `select` machinery + utilidades `inv-*` + ADR-0002 amend + README + sync 6 deltas.
- Fase 4: merges stacked-to-main + verificación final + rollback verificado.

## Pre-existing failures (reportados, no corregidos — fuera de scope)

Ver Discoveries #2 y #3. Recomendación para el orquestador: cleanup de filas `elegante-v1` en DB local y decisión sobre pin `cupos` en `rls-matrix` antes/después de PR-2 (no bloquea PR-1).