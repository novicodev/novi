# Archive Report — personalizacion-step-1

**Change**: `personalizacion-step-1` — Make Declared Truth Real: conectar la verdad declarada con el runtime. `config.theme` editorial ahora aplica vía mapper puro `themeVars` + wrapper injection; composición data-driven iterando `renderOrder` vía per-template adapters; registry data-only como fuente única de superficies admin; wrapper compat eliminado; `/[slug]` unknown → 404; ciclo CSS eliminado y Playfair activado.
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-21
**Mode**: `openspec` (artifact_store.mode)
**Branch**: `feat/personalization-step-1` — 9 commits (8 work-unit + 2 bookkeeping; tip `81e5cda`), PR pendiente de abrir post-archive
**Verify**: `verify.md` — PASS WITH WARNINGS (19/19 tasks, 0 CRITICAL, 3 WARNING, 3 SUGGESTION)

---

## Executive Summary

Cierre del change que hizo real lo declarado: (1) **Theme connection** — mapper puro `src/templates/themeVars.ts` (table-driven, chains de preferencia, purity garantizada, guard anti-ciclo en L78) aplicado por cada template vía `wrap()` con fallbacks `?? defaultTheme`; `globals.css` ya no declara tokens por template (conserva noise/Reveal/scroll-lock). (2) **Data-driven composition** — renderer genérico itera `entry.renderOrder` vía adapter map en `templates/*/compose.tsx` (markup byte-idéntico en ruta defaults); registry permanece data-only (`CreateEventButton` lo shippea client-side). (3) **Registry-everywhere** — 9 touchpoints resuelven ids/labels/opciones/defaultConfig vía `getTemplate`; `DEFAULT_TEMPLATE_ID` exportado desde `lib/validation/event.ts`; parity test enum↔registry como drift-guard. (4) **Renderer unification** — wrapper compat eliminado, `EditorClientWrapper` repuntado al factory canónico, `[slug]` unknown → `notFound()`. Métricas finales: **19/19 tasks**, **81 tests vitest** (10 archivos, 61→81), gates verdes (test/lint/tsc/build), **~293 líneas production-net** (~655 gross implementación). Veredicto **PASS WITH WARNINGS** (0 CRITICAL): warning R1 = ciclo pre-existente `--font-sans:var(--font-sans)` fuera de scope (desviación documentada, aprobada por usuario); byte-identity argumentado no machine-diffed (mitigación: pase visual manual al mergear); Playfair residual visual (build-gate-governed). Archivado sin código adicional — solo sync de deltas a `openspec/specs/*`, move a `archive/`, actualización de puntero de estado.

---

## What Shipped (4 P0 Fixes)

| # | Fix | Evidencia |
|---|-----|-----------|
| 1 | Editorial ignoraba `config.theme` → tokens ahora aplican vía `themeVars(config.theme ?? defaultTheme)` inyectados por `wrap()` | `themeVars.ts` (14 tests), built-CSS: regla `.template-editorial-calida` consumption-only |
| 2 | Vars muertas del wrapper basic + tokens hardcodeados en globals.css → eliminados los 9 tokens + 2 ciclos self-referencing; Playfair reactivado | diff `globals.css` (−12/+5), built CSS: cero `--invitation-primary/-secondary/-font`/`--brand-primary`, cero ciclos change-owned |
| 3 | `renderOrder` nunca iterado + renderer dual → factory única genérica iterando renderOrder vía adapters ≡ renderOrder (pinned por test) | `InvitationRenderer.tsx` L42–45, `registry.test.ts` completeness ×2 |
| 4 | Ids hardcodeados en 9 sitios → lookups vía `getTemplate`; grep audit: cero literales fuera de `src/templates/**` + validation enum | tasks 4.1–4.5 + grep invariant |

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `invitation-template` | **Updated** | 9 Requirements post-merge: 2 MODIFIED reemplazados por nombre (Renderer Factory with RSC + Islands: 3→6 escenarios, añade Unknown→404 / renderOrder invariant / Adapter map completeness; Template-Scoped Styling Contract: 2→4 escenarios config-driven, stylesheet-scoping reemplazado por wrapper injection) + 3 ADDED anexados (Registry as Single Data Source, TemplateIdSchema ↔ Registry Parity Guard, Backward Compatibility Invariant) + 4 preservados intactos (Typed Registry, basic Section Contract, InvitationConfigSchema Single Source, Pure Renderer) |
| `template-editorial-calida` | **Updated** | 1 MODIFIED reemplazado (Theme Tokens Editorial-Calida: misma tabla de 7 tokens; resolución stylesheet→wrapper-injected; escenarios Tokens resolve via wrapper injection / Stored tokens now apply / Playfair applies once cycle fixed / No leak to basic) + 2 preservados (Section Contract, Motion & Progressive Enhancement) |
| `event-management` | **Updated** | 1 MODIFIED reemplazado (Event Row with Registry-Key Template: validación ahora vía `TemplateIdSchema` Zod parity-guarded; `isValidTemplateId` formalizada como dead code no parte del flujo; mismos 3 nombres de escenario, contenido actualizado) + 3 preservados (Dual JSONB, Slug Validation, Status Enum) |

### Merge no destructivo — verificación `rules.archive` ("Advertir antes de mergear deltas destructivos")

Advertencia emitida y verificada antes del merge; confirmado durante el merge:

- **MODIFIED Renderer Factory**: los 3 escenarios originales (dispatches correct template, null-safe, RSC pure with islands throttled) están presentes verbatim en el bloque delta + 3 nuevos. Cero pérdida.
- **MODIFIED Template-Scoped Styling**: el MUST "tokens nuevos con fallback a defaultTheme si Zod envía null" sobrevive como escenario "Null token falls back". El escenario "Scoped tokens applied" (mecanismo stylesheet vía `getComputedStyle`) fue intencionalmente reemplazado — es exactamente el mecanismo que este change revierte; su sucesor es "Vars from config at wrapper". Reemplazo semántico, no pérdida accidental.
- **MODIFIED Theme Tokens**: "Tokens resolve to CSS vars" → "Tokens resolve via wrapper injection" (misma aserción, mecanismo nuevo); "No leak to basic" actualizado (corrige referencia a var muerta `--invitation-primary`). **Nota de auditoría honesta**: el escenario previo "Fonts via next/font not @import" no aparece verbatim — sus MUSTs (next/font `display:swap`, prohibición `@import googleapis`) sobreviven literalmente en el texto del requirement modificado y en el escenario "Playfair applies once cycle fixed"; los detalles CLS-0/no-FOIT quedan fuera del texto del spec. Registrado aquí para el audit trail.
- **MODIFIED Event Row**: mismos 3 nombres de escenario; solo cambia el mecanismo de validación nombrado.
- **Preservación global**: ningún requirement fuera de los deltas fue tocado; 9 requirements existentes preservados (Typed Registry, basic Section Contract, InvitationConfigSchema, Pure Renderer, Section Contract editorial, Motion, Dual JSONB, Slug, Status). Cero requirements eliminados.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | **19/19 (100%)** — Phases 1–8 | `tasks.md` + cross-check verify.md contra diffs por commit |
| Tests | ✅ **81/81** vitest ^4.1.11, 10 archivos (61→81: +14 themeVars, +5 registry, +2 renderer) | `pnpm test` re-ejecutado independientemente en verify |
| Gates | ✅ lint clean · ✅ tsc --noEmit clean · ✅ build success (6 rutas) | verify.md Final Gate |
| Líneas | ~293 production-net (forecast ≈330–380; deletions corrieron más pesadas); ~655 gross implementación; single PR size:exception aprobado | apply-progress Δlines table |
| Compliance | 21/21 escenarios gobernados — 10 ✅ COMPLIANT, 11 ⚠️ PARTIAL (exclusivamente por limitación node-env declarada en los propios specs), 0 FAILING/UNTESTED | verify.md Spec Compliance Matrix |
| TDD | 5/5 checks verifiables passed (RED/GREEN/triangulation/safety-net/refactor) | apply-progress TDD Cycle Evidence + verify |
| Veredicto | **PASS WITH WARNINGS** — 0 CRITICAL, 3 WARNING, 3 SUGGESTION | verify.md |

## Deviations Documentadas

- **R1 (aprobada por usuario, 2026-08-21)**: ciclo pre-existente `:root,:host{--font-sans:var(--font-sans)}` (globals.css L10 `@theme inline`, idéntico en main) sobrevive en el built CSS. Desviación documentada FUERA de scope: removerla requiere rewiring del font theme key del que depende `@apply font-sans` (cambio global unspecced). La invariant del spec se interpreta sobre **change-owned vars only** — verificado: cero self-references change-owned en built CSS. Follow-up P2 recomendado (repoint a `var(--font-geist-sans)` como change propio specced).
- **R2 verificada limpia**: bookkeeping commit `81e5cda` contiene SOLO tasks.md + apply-progress.md; cero leak de src/. Commit `b3e7401`: solo openspec/docs/adr/.atl.
- Aplicar desviaciones #1–#6 aceptadas en verify (type-only, ordering, tooling-workaround; ninguna rompe escenario).

## Open Follow-ups

1. **Pase visual manual** antes de/en el merge del PR: headings serif renderizan Playfair en página editorial; ruta defaults `/[slug]` sin cambio de apariencia (warnings 2 y 3 de verify).
2. **Follow-up P2 (per R1)**: eliminar el ciclo pre-existente `--font-sans:var(--font-sans)` repointeando a su fuente concreta, como change propio specced.
3. **Sugerencias P3**: exportar `COMPOSES` desde el renderer (o derivar el test del registry) para que el invariant adapters≡renderOrder cubra templates futuros automáticamente; mensaje de drift human-readable en el parity test.

---

## Archive Contents

Movido `openspec/changes/personalizacion-step-1/` → `openspec/changes/archive/2026-08-21-personalizacion-step-1/` (ISO date prefix):

- `proposal.md` ✅ — intent declared-truth-real, 4 scope items, capabilities modificadas (invitation-template + template-editorial-calida), rollback single-PR revert
- `exploration.md` ✅ — auditoría declared ≠ runtime (§A hexes, §B approaches, §C 9 touchpoints)
- `doc-review-report.md` ✅ — 2 dead README pointers flaggeados (resueltos en apply 8.1–8.2), ADR-0002 recomendado
- `design.md` ✅ — D1 font-cycle mitigation, D2 mapping table EDITORIAL_THEME_VARS, D3 compose split & dependency direction
- `tasks.md` ✅ — 19/19 con forecast workload + work units
- `apply-progress.md` ✅ — TDD cycle evidence, final gate, deviations #1–#6, issues para verify
- `verify.md` ✅ — PASS WITH WARNINGS, compliance matrix 21 escenarios, rulings R1/R2, commit hygiene 10 commits
- `specs/` ✅ — 3 deltas intactos — también sincronizados a `openspec/specs/*/spec.md` como source of truth
- `archive.md` ✅ — este reporte

Verificación archive (Step 4):

- [x] Main specs actualizados correctamente — 3 dominios Updated con merge preservando (verificado sección Specs Synced)
- [x] Change folder movido a archive — `openspec/changes/personalizacion-step-1` ya no existe activo
- [x] Archive contiene todos los artefactos (proposal, exploration, doc-review, design, tasks, apply-progress, verify, specs 3, archive)
- [x] Active changes directory ya no tiene este change — `openspec/changes/` solo `archive/`
- [x] Merge no destructivo — 9 Requirements existentes preservados, 0 eliminados

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/invitation-template/spec.md` — Updated (registry data-only fuente única, parity guard, backward-compat invariant, factory genérica renderOrder-driven, styling config-driven themeVars; preserva Typed Registry/basic contract/schema/Pure Renderer)
- `openspec/specs/template-editorial-calida/spec.md` — Updated (tokens wrapper-injected no stylesheet, Playfair activo tras eliminar ciclos, stored tokens aplican; preserva Section Contract + Motion)
- `openspec/specs/event-management/spec.md` — Updated (validación TemplateIdSchema + DEFAULT_TEMPLATE_ID, isValidTemplateId dead code documentado; preserva Dual JSONB/Slug/Status)
- `openspec/specs/public-invitation.md` (public-invitation), `invitation-editor`, `shared-primitives` — Untouched (sin deltas necesarios; doc-review los verificó conformes)

Próximos changes deben leer estos 6 specs como baseline; modificarlos requiere nuevo delta spec (no editar directo).

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — 19/19 tasks, 81/81 tests, gates verdes, 21/21 escenarios gobernados, 0 CRITICAL. Warnings son clase accepted-risk/residual-visual; nada bloquea el PR.

**Next**: Abrir **un único PR** desde `feat/personalization-step-1` hacia `main` (delivery single-PR size:exception ya aprobado; incluye los 10 commits de implementación + bookkeeping + este archive commit). Al merge: ejecutar el pase visual manual (Playfair + defaults path). Luego: STEP 2 ComponentDefinition layer como siguiente candidato.

No se implementó código adicional en esta fase (solo sync + archive per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: advertencia previa emitida para merges MODIFIED; merge no destructivo verificado (9 Requirements preservados, 0 eliminados; nota de auditoría sobre el escenario Fonts supersedido registrada arriba).*
