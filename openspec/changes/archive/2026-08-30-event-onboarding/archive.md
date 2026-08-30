# Archive Report — event-onboarding

**Change**: `event-onboarding` — sistema canónico declarativo guiado de captura de información de evento (grupos A+B), desacoplado del editor visual
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-30
**Mode**: `openspec` (source of truth) + réplica del reporte en Engram `sdd/event-onboarding/archive-report`
**Branch**: `main` `ad08019` (3 stacked PRs: #52 → #54 → #56, mergeados a main)
**Verify**: **VERIFIED WITH WARNINGS** — 21/21 requirements, 43/43 scenarios, 6/6 invariantes ADR-0008, gates verdes en main `ad08019`: unit **656/656** · integration **66/66** · e2e **23/23** · `tsc --noEmit` 0 · lint 0. 0 CRITICAL; 3 WARNINGs de proceso (apply-progress no commiteado → reconstruido y commiteado en este archive; task-count off-by-one en el contrato; desviación de línea de presupuesto) — ninguno afecta comportamiento.

---

## Executive Summary

El change instauró UN sistema de captura guiado para la información de evento: un **registro declarativo** `EventFormDefinition` (base compartida + delta `boda`) filtrado por la **matriz de capacidades** de `packages.capabilities`, un **wizard público multi-step** en `/request` (cards de tipo de evento → Tu evento → Información → Revisar → Crear proyecto) que reemplazó los campos de evento del `ProjectForm`, y la persistencia de las respuestas crudas en **`events.form_answers`** (blob canónico, privado, nunca anon-readable) con `invitation_config` como proyección DERIVADA por transform pura (ADR-0008). Slice 3 cerró la completitud operativa: el admin ve/corrige un project event desde el input (`form_answers` + datos estructurados) y el sistema re-deriva `invitation_config` con sync unidireccional determinístico. 3 migraciones (00017 form_answers CHAR-002, 00018 packages capabilities, 00019 RPC v2 con template fix), `createProjectDraft` v2 + `correctProjectEventAnswers`, 64 archivos / +7567/−408. `RequestForm` (asesoría) congelado; editor legacy intacto para events sin `project_id`.

Los 3 warnings de verify quedaron atendidos o documentados: **(W1)** `apply-progress.md` existía solo en Engram (#1089) → reconstruido desde la evidencia acumulada y commiteado con el archive; **(W2)** discrepancia de conteo de tareas (contrato 40 vs 39 reales, off-by-one en WU-1) → documentada, 39/39 `[x]`; **(W3)** desviación MAJOR del presupuesto de líneas (WU-3 1410 vs ~230–280; total +7567/−408 vs ~900–1100 forecast) → acknowledge por PR (size:exception), sin romper spec ni design. Follow-ups no bloqueantes registrados abajo.

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `event-onboarding` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/event-onboarding/spec.md` + `README.md`: 7 requirements (Declarative EventFormDefinition Registry, Capability-Filtered Definition Resolution, form_answers as Canonical Answers, Pure Answer Transforms, Guided Submission Pipeline, One Canonical Home per Field, Unidirectional Deterministic Admin Sync) — 13 escenarios. README del delta decía 12 escenarios (off-by-one) → corregido a 13 en el live (verify §7 confirma 13). |
| `public-event-onboarding` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/public-event-onboarding/spec.md` + `README.md`: 6 requirements (Visual Event-Type Selection Screen, Conceptual Unnumbered Navigation, Back Navigation Never Loses Data, Capability-Driven Field Visibility, Wizard State Is Not Persisted Truth, Replaces ProjectForm Event Fields) — 11 escenarios. |
| `event-management` | **Updated (delta merge)** | 3 requirements ADDED aplicados al spec live: **"form_answers Canonical Answers Column"** (4º blob, canónico, no-fuga anon, vista narrow — 3 escenarios), **"Drafts Without form_answers Degrade Gracefully"** (1 escenario), **"events.template Correct for Project Events"** (RPC v2 setea `definition_ref`, legacy intacto — 2 escenarios). Purpose con provenance. 0 eliminados. Post-merge: 11 requirements. |
| `commercial-hierarchy` | **Updated (delta merge)** | 2 requirements ADDED: **"Packages Capability Matrix"** (`packages.capabilities jsonb` + seed idempotente — 2 escenarios), **"RPC v2 create_project_draft Additive Params"** (`p_form_answers`, SECURITY INVOKER, transacción intacta — 3 escenarios). Purpose con provenance; README actualizado (3→5 req, 8→13 esc). 0 eliminados. Post-merge: 5 requirements. |
| `package-catalog` | **Updated (delta merge)** | 1 requirement ADDED: **"Capability Matrix Contract"** (capabilities como gate source, IDs desconocidos determinísticos, `features` jamás gatea — 3 escenarios). Purpose con provenance; README actualizado (4→5 req, 7→10 esc). 0 eliminados. Post-merge: 5 requirements. |
| `invitation-editor` | **Updated (delta merge)** | 2 requirements ADDED: **"Admin Correction of Project Events (Slice 3)"** (sync unidireccional, template por join, degrade — 4 escenarios), **"Editor Writes Answers Never Config"** (form ≠ editor, transform-only writer — 1 escenario). Purpose con provenance. 0 eliminados. Post-merge: 6 requirements. |

> **Total**: 6 dominios sincronizados (2 creados wholesale + 4 merge NO destructivo: **0 eliminaciones**). Regla `rules.archive` («advertir antes de mergear deltas destructivos»): NO aplica — 0 eliminaciones. Provenance preservada: cada Purpose cita el change (`event-onboarding`, 2026-08-28) sobre el historial previo (sprint1-sales-machine etc.).
>
> ⚠️ **Sprint1-baseline overlap (hygiene flag)**: los archivos `openspec/specs/commercial-hierarchy/*` y `openspec/specs/package-catalog/*` eran leftovers NO commiteados del archive de `sprint1-sales-machine` (baseline de sprint1). El delta sync de event-onboarding aterrizó encima de ese estado: los `spec.md` + `README.md` de ambos dominios se commitean AHORA porque el sync los requiere, conteniendo contenido baseline de sprint1 + los deltas de event-onboarding. Igualmente `openspec/specs/event-management/spec.md` (tracked, con drift de sprint1 en Purpose/requisitos) se commitea con el sync. **NO se commitean** los leftovers puros de sprint1 que este change no toca (ADR-0007, `slug-collision/`, `openspec/changes/archive/2026-08-28-sprint1-sales-machine/`, archivos borrados de `openspec/changes/sprint1-sales-machine/*`, `openspec/changes/astro-pattern-system/verify-report.md`, `public-invitation/spec.md`): quedan para higiene separada.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | **39/39 (100%)** — WU-1 17/17 · WU-2 12/12 · WU-3 6/6 · gates 4.1–4.4 · hardening 2/2 | `tasks.md` archivado (todas `[x]`); contrato decía 40 (off-by-one WU-1, W2) |
| Verify | **VERIFIED WITH WARNINGS** — 0 CRITICAL; W1 resuelto en este archive (apply-progress reconstruido + commiteado); W2/W3 documentados, no bloquean | `verify-report.md` archivado |
| Unit (hermético) | ✅ **656/656** (71 files) | verify @ `ad08019` |
| Integration (stack local 553xx) | ✅ **66/66** (10 files) | ídem |
| E2E (Playwright, prod-build :3100) | ✅ **23/23** (12 specs) | ídem |
| Typecheck / Lint | ✅ `tsc --noEmit` 0 · lint 0 errores (2 warnings pre-existentes en archivos no tocados) | ídem |
| Requirement coverage | ✅ **21/21 (100%)** · **43/43 escenarios (100%)** — cero UNTESTED/FAILING | verify §7 |
| Invariantes ADR-0008 | ✅ **6/6** (form_answers canónico · config derivada · sync unidireccional · ownership A/B/C/D · form ≠ editor · wizard state ≠ truth) | verify §8 |
| RPC v2 SECURITY INVOKER | ✅ `pg_proc.prosecdef = f` live; anon/public sin execute; `form_answers` nunca anon-readable (42501 + vista narrow) | verify §9 |
| TDD | ✅ STRICT — RED→GREEN verificado por tarea en `apply-progress.md` (reconstruido, TDD 7/7 checks) | apply-progress archivado |
| package.json / lockfile | ✅ 0 cambios — sin deps nuevas (`@hookform/resolvers` ausente) | gate 4.1 |

---

## Decisions Honored (verify-checked)

| # | Decisión | Resultado |
|---|----------|-----------|
| 1 | **Enfoque A** — registro central + deltas + filter (sobre B/C/D) | ✅ `registry.ts` base+delta boda + `filterFormDefinition`; form template-agnostic; paquetes comparten el MISMO form |
| 2 | **P1 `events.form_answers jsonb`** privado (sobre P2/P3) | ✅ 4º blob canónico; RLS no-fuga (42501 anon + vista no proyecta); CHAR-002 pattern |
| 3 | **W1 zustand + RHF por-step, safeParse manual** | ✅ wizardStore + RHF per section; `package.json` sin deps nuevas |
| 4 | **RequestForm congelado** (lead/asesoría) | ✅ `RequestForm.tsx`/`request-form.test.tsx` 0 diff; e2e "Enviar solicitud" verde |
| 5 | **Slice 3 admin IN** (corrección mínima) | ✅ `ProjectEventCorrection` + `correctProjectEventAnswers` (transform-only writer) |
| 6 | **Secciones multi-campo por paso** (no Typeform) | ✅ única single-choice = cards de tipo; resto agrupa respuestas afines |
| 7 | **Slice 4 diferido** (assets/visuales C+D) | ✅ groups C/D ausentes del registro (solo A+B); follow-up |
| D5 | **Ownership por campo ADR-0008** | ✅ A gana para operacional; B canónico para flexibles; C solo copias derivadas; boda `coupleNames` B-canónico → `celebrant` null (integración :612) |
| D7 | **Backward-compat transicional** (v1→v2, luego drop legacy) | ✅ Slice 1 rama legacy byte-idéntica; Slice 2 drop + delete ProjectForm en el mismo PR; RPC v2 drop firma v1 + `events.template` fix |
| H1/H2 | **Hardening review PR-3** (server-side required pass + supersede conversion) | ✅ `8c3cc01`: `validateWizardTree` en AMBAS acciones; `dropSupersededAnswers` convierte `celebrant`→`coupleNames` (protagonistas preservados) |

---

## PRs

| PR | Contenido | Estado |
|----|-----------|--------|
| #52 | WU-1 — Fundación: onboarding lib (types/registry/filter/transforms/answersSchema) + migraciones 00017–19 + `createProjectDraft` v2 (rama legacy) + integration suite | ✅ mergeado (`2334a24`) |
| #54 | WU-2 — Wizard público: wizardStore + 5 screens shadcn + delete ProjectForm + drop rama legacy + e2e anchors in-slice | ✅ mergeado (`69b23d6`) |
| #56 | WU-3 — Corrección admin: `ProjectEventCorrection` + `correctProjectEventAnswers` + integration/e2e + **hardening review `8c3cc01`** (H1 server-side required, H2 supersede conversion) | ✅ mergeado (`ad08019`) |

---

## Follow-ups

- **`draft_config` backfill/drop (ADR-0007)**: `draft_config` sigue siendo el blob del editor legacy; backfill `draft_config → invitation_config` + drop pendiente (change separado, pre-existente — no de este change).
- **Project-event publishing**: `publishEvent` lee `draft_config` hoy; publicar project events (copia `invitation_config → published_config` + status project/event) es el siguiente paso natural (ver también UI de publish de proyectos, Sprint 2/3).
- **Slice 4 — groups C/D (assets/visuales)**: upload anónimo con signed URLs + aditivos de `InvitationConfig` (`intro.hosts`, `intro.dressCode`, `details[]`…) + consumidores `InviteBlock`/`DetailsCards`.
- **Hygiene sprint1-sales-machine (pre-existente, NO commiteada aquí)**: leftovers del archive incompleto de sprint1 — ADR-0007 untracked, `openspec/changes/archive/2026-08-28-sprint1-sales-machine/` untracked, `openspec/specs/slug-collision/` untracked, archivos borrados de `openspec/changes/sprint1-sales-machine/*`, `openspec/specs/public-invitation/spec.md` modificado (drift sprint1), `openspec/changes/astro-pattern-system/verify-report.md` untracked. Committear o revertir en un cambio de higiene aparte.
- **Migración de grants generales** (`auto_expose_new_tables` deprecado en el CLI): migración explícita antes 2026-10-30 (pre-existente, config.yaml).
- **README `features/invitations` L139**: staleness del core type `Event` (sprint1) — opcional si se toca el archivo (doc-review).

---

## Archive Contents

- `proposal.md` ✅ · `explore.md` ✅ · `doc-review-report.md` ✅ · `design.md` ✅ · `tasks.md` ✅ (39/39 `[x]`) · `verify-report.md` ✅ · `apply-progress.md` ✅ (reconstruido desde Engram #1089, fix W1)
- `specs/` ✅ deltas de los 6 dominios (event-onboarding, public-event-onboarding, event-management, commercial-hierarchy, package-catalog, invitation-editor)
- ADR-0008 `docs/adr/0008-canonical-event-info-capture.md` ✅ (ya en main vía PR 1, commit `391cdd2`; no se mueve)

## SDD Cycle Complete

El change fue planificado (proposal/explore/doc-review/design/tasks), implementado (3 slices, 3 PRs stacked-to-main), verificado (VERIFIED WITH WARNINGS, 21/21 req · 43/43 esc · 6/6 invariantes · 745 tests verdes) y archivado. Live specs sincronizados (6 dominios, 0 eliminaciones); apply-progress reconstruido y commiteado (W1 resuelto); ADR-0008 en main. Listo para el próximo change.