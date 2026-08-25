# Archive Report — novi-test-safety-net

**Change**: `novi-test-safety-net` — Red de seguridad previa al refactor del editor (monolito de 677 líneas): E2E Playwright del flujo crítico publicado (crear→editar→guardar→publicar→modificar draft→`/{slug}` intacto) + integración real contra Supabase local (RLS de `events`, Storage `invitation-assets`, filas-afectadas de `updateDraftConfig`, atomicidad de publish). Infraestructura de test pura: cero cambios de comportamiento de producto salvo 2 `data-testid` inertes (`editor-shell`, `toast-message`). Guard doble host localhost + identidad novi aborta todo write antes de tocar un stack ajeno o el proyecto hosteado.
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-24
**Mode**: `openspec` (filesystem fuente primaria; réplica Engram `sdd/novi-test-safety-net/archive-report`)
**Branch**: `main` (sync — merges PR **#24** (infra), **#25** (E2E), **#26** (integración), **#28** (infra final) presentes en HEAD `6ea8a26`)
**Verify**: PASS WITH WARNINGS — 13/13 escenarios del spec machine-verifiable, 11/11 tasks, gates verdes en ejecución real (211 unit hermético + 17 integración ×2 + 6 E2E ×2 + fast-fail 1.0s sin stack). Sin CRITICAL.

---

## Executive Summary

Tres capas de red construidas con stacked-to-main y mergeadas a main en 4 PRs: **(1) infraestructura** — puertos dedicados 553xx en `supabase/config.toml` (convive con hidrohuertos-app :54321), `.env.test.local` único + plantilla, guard `assertLocalNoviStack` (host loopback **Y** sondas `service_requests` + bucket `invitation-assets`; aborta antes de escribir), harness Playwright Chromium contra prod-build :3100 con env inyectado, seed admin idempotente en Node, `vitest.config.ts` raíz con `exclude: tests/integration/**` (hermeticidad); **(2) E2E** — flujo crítico con gating de Publicar, aislamiento draft/público, 404 anónimo, re-run isolation (runId+salt), colisión de slug (`SLUG_TAKEN` observable, sin deferral), CHAR-002 pinneado; **(3) integración** — proyecto vitest separado (`pnpm test:integration`) con matriz RLS/Storage por NOMBRE de policy (nunca conteos), filas-afectadas reales, publish atómico (`published_config == draft_config`), CHAR-001/002 etiquetados `@characterization`. Progresión unit 184→200→203→207→211; total 234 tests / 50 archivos. Revisión adversarial PR1 detectó y corrigió 2 bloqueantes de seguridad (C1: env names reales de la app para no hornear claves hosteadas en el bundle; C2: `reuseExistingServer:false`). Archivado 2026-08-24: spec sincronizado wholesale a `openspec/specs/test-safety-net/` + config.yaml actualizado (doc-review item 3, mandatorio en archive) + move a `archive/2026-08-24-novi-test-safety-net/`.

---

## Decisions

| Decisión | Alternativas descartadas | Rationale |
|----------|--------------------------|-----------|
| **Puertos propios 553xx** en `config.toml` | Stop-order de hidrohuertos-app (frágil, disciplina humana) | Elimina la CLASE de conflicto cross-project; corre paralelo sin coordinación (D1) |
| **Guard host + identidad de proyecto** (sondas `service_requests` + bucket `invitation-assets`) | Hostname solo (ciego al mix-up cross-project en 127.0.0.1 — doc-review §3.2); tabla-marcador nueva (viola "sin migraciones") | Cero interferencia cross-project garantizada por marcadores exclusivos de novi; sin migración nueva (D2) |
| **Un `.env.test.local`** + plantilla `.env.test.local.example` | Dos archivos (.env.e2e/.env.integration); dotenv/`--env-file` | Ambas suites apuntan al MISMO stack → un archivo evita drift; ya gitignoreado (D3) |
| **Reproducción DB de server actions** en integración | Importar `updateDraftConfig`/`publishEvent` en vitest (imposible: "use server" + next/headers) | Invariantes de fila/RLS/atomicidad verificados con la misma forma de query; el action real se ejercita vía E2E (deviation 1, verify SUGGESTION 1) |
| **Anclaje por nombre sin pg_policies** | RPC pg_policies (opcional futuro) | Policy renombrada/eliminada rompe su test; nunca conteos (D5, verify SUGGESTION 2) |
| **Slugs únicos por run (runId+salt), sin teardown** | Deletes con service key entre corridas (carreras, riesgo si el guard falla) | Re-runs verdes ×2 sin choque UNIQUE; residuos en stack desechable, `supabase db reset` limpia (D9) |
| **`auto_expose_new_tables = true`** en config.toml (PR2) | Migración de grants (fuera de alcance) | Stack local fresco (CLI ≥2.109) ya no auto-grantea → restaura grants tipo hosted; **campo DEPRECADO, el CLI lo remueve el 2026-10-30** — seguimiento pendiente (ver Follow-ups) |

Ajustes durante `sdd-apply`: sonda `service_requests` acepta 403/42501 como marcador presente (CLI actual no auto-grantea — deviation 1 batch 1); guard async movido a `e2e/global-setup.ts` (Playwright transpila config a CJS — deviation 2); `PORT:"3100"` explícito en webServer env (dev :3000 ocupado — deviation 3); C1/C2 de revisión adversarial (env names reales `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`/`SUPABASE_SECRET_KEY`; `reuseExistingServer:false`); `site_url` vuelve a :3000 con `additional_redirect_urls` incluyendo :3100 (W2); pooler 55329 (W3); runId extendido con salt (deviation 3 batch 2). Detalle completo en `apply-progress.md` archivado.

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `test-safety-net` | **Created** | Copia wholesale del delta (convención repo: capacidades nuevas aterrizan como spec completo, byte-idéntico vs delta). 6 Requirements / 13 escenarios (R1 Environment Isolation & Project-Identity Write Guard 3 · R2 Separate Command Preserves Hermetic Default 2 · R3 Real-Database Assertion Matrix 2 (+atomicidad en cuerpo) · R4 Characterization Tests Pin Known Findings 2 · R5 E2E Critical Flow With Re-Run Isolation 2 · R6 Idempotent Admin Seed 1) |

> **Total**: 1 dominio sincronizado (Created). Las 7 capabilities de producto existentes quedan **untouched** — verificado por doc-review §1.4 (Modified Capabilities: None; testids son atributos DOM inertes; la capa e2e nueva satisface el escenario pre-existente `public-invitation` L107 "Slug collision prevented in e2e", que estaba en la spec desde antes de existir la capa — ahora con hogar real, sin deferral). Merge no destructivo: 0 requirements eliminados en ningún dominio.

---

## Config.yaml Changes (doc-review item 3 — mandatorio en archive)

| Campo | Antes | Después |
|-------|-------|---------|
| `context` (línea Testing) | "vitest (unitario, pnpm test) — sin capa de integración (@testing-library/react/msw) ni E2E (playwright) aún" | "vitest unitario hermético (pnpm test) + integración real contra Supabase local (pnpm test:integration, vitest + supabase-js) + E2E Playwright Chromium contra prod-build (pnpm test:e2e)" |
| `reason_strict_tdd` | "Actualizado 2026-08-21: … Capas NO disponibles y documentadas: integración (@testing-library/react + msw), E2E (playwright) y coverage…" | "Actualizado 2026-08-24 (novi-test-safety-net): tres runners activos — unitario (pnpm test, hermético sin docker), integración (pnpm test:integration, vitest+supabase-js contra stack local 553xx) y E2E (pnpm test:e2e, Chromium prod-build :3100). pnpm test sigue siendo el runner principal y hermético (tests/integration excluido del include por defecto)… Capas restantes NO disponibles: coverage y msw/@testing-library…" |
| `testing.layers.integration` | `{ available: false, tool: "@testing-library/react + msw — no instalado" }` | `{ available: true, tool: "vitest + supabase-js contra stack local 553xx — pnpm test:integration (17 tests / 5 suites: RLS matrix, storage, filas-afectadas, atomicidad publish, characterization)" }` |
| `testing.layers.e2e` | `{ available: false, tool: "playwright — no instalado" }` | `{ available: true, tool: "playwright chromium, prod-build :3100 — pnpm test:e2e (6 tests / 5 specs: flujo crítico, aislamiento, 404, colisión slug, CHAR-002)" }` |
| `testing.layers.unit` (drift coherente) | "7 suites activas (validación, slug, storage paths/upload, Renderer, useCountdown, guest/whatsapp utils)" | "40 archivos / 211 tests (… + guard test-env, seed admin, naming, fixtures)" |
| `project_status.next_action` | narraba landing-editorial archivado (2026-08-23) | narra novi-test-safety-net archivado (2026-08-24), follow-ups (CHAR-002, grants ≤2026-10-30, RPC pg_policies) y pendientes previos |

`testing.coverage` sigue `available: false` (sin @vitest/coverage-v8, out of scope declarado). `testing.runner.command` (`pnpm test`) y `quality.*` intactos. Nota: msw/@testing-library siguen NO instalados — la capa de integración es vitest+supabase-js contra stack local, no DOM; descrito como tal, no copiado el placeholder.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | 11/11 (100%) — Phase1 PR1 11/11 · Phase2 PR2 8/8 · Phase3 PR3 7/7 | `tasks.md` + `apply-progress.md` (batches 1–3 + revisión adversarial) |
| Verify | PASS WITH WARNINGS (sin CRITICAL) | `verify-report.md` — 13/13 escenarios COMPLIANT machine-verifiable |
| Tests | **234 totales / 50 archivos**: 211 unit hermético (40 files, 1.51s, sin docker) + 17 integración ×2 + 6 E2E ×2 | `pnpm test` / `test:integration` / `test:e2e` re-ejecutados por verifier |
| Progresión safety net | 184 → 200 → 203 → 207 → 211 unit | apply-progress batches |
| Fast-fail sin stack | ✅ 1.0s — "Could not reach the local Supabase stack… is `supabase start` running?" (0 tests, sin bootear docker) | `pnpm test:integration` stack abajo |
| Lint / Type-check | ✅ 0 errores / 2 warnings (unused vars en tests) · ✅ `tsc --noEmit` exit 0 | `pnpm lint`, `pnpm tsc --noEmit` |
| Scope discipline | Producto tocado solo por 2 `data-testid` (1 archivo, 3+/1-); `grep data-testid src/` == 2 | diff PR2 + verify D7 |
| Teardown | 0 contenedores novi, hidrohuertos 11 intactos | verify (R1 cero interferencia) |
| Coverage | ➖ no disponible (sin @vitest/coverage-v8) — informativo, no bloqueante | verify |
| Branches | main sync — PRs #24/#25/#26/#28 mergeados (HEAD `6ea8a26`) | `git log --oneline --merges` |

---

## Verification Gates (live en archive-time, según verify-report)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm lint` | ✅ 0 errores, 2 warnings (unused vars en suites de integración — trivial) | — |
| `pnpm tsc --noEmit` | ✅ exit 0 | — |
| `pnpm test` (hermético) | ✅ **211/211** (40 files, 1.51s) sin docker ni stack | tests/integration excluido por `exclude` en vitest.config.ts |
| `pnpm test:integration` (stack 553xx) | ✅ **17/17 ×2** | RLS + storage + filas + atomicidad + characterization; re-run safe sin teardown |
| `pnpm test:e2e` (prod-build :3100) | ✅ **6/6 ×2** | flujo crítico + aislamiento + 404 + colisión + CHAR-002 + smoke; prod-build implica `pnpm build` verde |
| Fast-fail sin stack | ✅ 1.0s | guard aborta con mensaje accionable, sin bootear docker |
| Coherence design | ✅ | D1–D10 seguidos con desviaciones registradas (ver apply-progress) |

---

## Warnings & Risks (heredados de verify, no bloquean archive)

**WARNING 1 — [SEGURIDAD, fuera de alcance, PINNED] CHAR-002 — fuga de `draft_config` a anónimos**: un visitante anónimo recibe `draft_config` de un evento publicado por dos vías: (a) el payload RSC de la ruta del editor (el gate 404 del layout no impide que la página hija streamée `eventMeta`+`initialConfig` — confirmado E2E, pinneado en `e2e/characterization.spec.ts`); (b) `SELECT` anon de eventos publicados devuelve TODAS las columnas incluida `draft_config` (RLS row-level sin control de columnas — pinneado en `characterization.test.ts`). NO es fallo de este change (R4 exige fijarlo); **requiere change de seguridad separado** (fix sugerido: gate en la propia página y/o column-level security / columna restringida; al aterrizar, revertir conscientemente ambos tests `@characterization`).

**WARNING 2 — `auto_expose_new_tables = true` deprecado**: campo necesario para el stack local (CLI actual ya no auto-grantea) pero **DEPRECADO — el CLI lo remueve el 2026-10-30**; sin migración explícita de grants el stack local romperá. Afecta también a dev local (hallazgo pre-existente). **Seguimiento: migración de grants explícita antes del 2026-10-30.**

**SUGGESTIONS (no bloqueantes)**: server actions no importables en vitest → reproducción DB aceptable (E2E cubre el action real); anclaje por nombre sin pg_policies acepta el espíritu del spec — **RPC pg_policies de solo-lectura opcional** para anclaje machine-checkable; 2 warnings de lint triviales; `MODULE_TYPELESS_PACKAGE_JSON` al correr `node scripts/seed-admin.ts` (cosmético).

**Regla `rules.archive`** («Advertir antes de mergear deltas destructivos»): NO aplica destructivo — 1 Created copia directa byte-idéntica; 0 requirements eliminados en ningún dominio; 7 capabilities de producto untouched.

---

## Archive Contents

Movido `openspec/changes/novi-test-safety-net/` → `openspec/changes/archive/2026-08-24-novi-test-safety-net/` (prefijo ISO, convención de archives previos):

- `proposal.md` ✅ — intent, scope in/out, capabilities (None de producto), approach, risks 4, rollback aditivo
- `exploration.md` ✅ *(si presente)* — análisis previo
- `doc-review-report.md` ✅ — 5 approved fixes + hallazgo config.yaml (item 3, owner sdd-archive); hecho de entorno cross-project
- `specs/test-safety-net/spec.md` ✅ — delta completo (6 Requirements / 13 escenarios) — también sincronizado a `openspec/specs/test-safety-net/spec.md`
- `design.md` ✅ — D1–D10, data flow, file changes, testing strategy
- `tasks.md` ✅ — 11/11 `[x]` con doc-review disposition por slice + STRICT TDD notas
- `apply-progress.md` ✅ — evidencia TDD por batch (RED-GREEN), revisión adversarial C1/C2/W1–W4/S1–S2, desviaciones justificadas
- `verify-report.md` ✅ — PASS WITH WARNINGS, 13/13 escenarios, matrices, WARNINGs CHAR-002 y auto_expose
- `archive.md` ✅ — este reporte

Hermano pointer (convención de archives previos): `openspec/changes/archive/novi-test-safety-net.md` = copia idéntica de este reporte.

Verificación archive (Step 4):

- [x] Main specs actualizadas correctamente — `test-safety-net` creado wholesale (diff byte-idéntico vs delta, verificado con `cmp`)
- [x] Change folder movido a archive con prefijo ISO — `openspec/changes/` ya no contiene el change activo (solo `novi-private-first-request-funnel/`, fuera de alcance)
- [x] Archive contiene todos los artefactos (proposal, doc-review, specs, design, tasks, apply-progress, verify-report, archive.md)
- [x] Config.yaml actualizado (doc-review item 3) — ver tabla arriba
- [x] Merge no destructivo — 0 requirements eliminados en cualquier dominio; 7 capabilities de producto untouched

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/test-safety-net/spec.md` — **Created** (6 Requirements / 13 escenarios: guard de entorno e identidad, hermeticidad del default, matriz RLS/Storage por nombre, characterization CHAR-001/002, E2E flujo crítico con re-run isolation, seed idempotente)
- `event-management`, `invitation-editor`, `invitation-template`, `public-invitation`, `public-landing`, `shared-primitives`, `template-editorial-calida` — **Untouched** (verificado por doc-review §1.4; la capa e2e nueva satisface el escenario slug-collision pre-existente de `public-invitation` L107)
- `openspec/config.yaml` — **Updated** (testing.layers integration/e2e available true; context; reason_strict_tdd; project_status) — ver tabla de cambios

Próximos changes deben leer esta spec como baseline; modificarla requiere nuevo delta spec (no editar directo). El refactor del editor ya puede arrancar con red.

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — 13/13 escenarios machine-verifiable, 11/11 tasks, gates verdes (unit 211/211 hermético · integración 17/17 ×2 · E2E 6/6 ×2 · lint/tsc ✅ · fast-fail 1.0s). Sin CRITICAL. Warnings = set aceptado (CHAR-002 pinneado como hallazgo de seguridad fuera de alcance; auto_expose deprecado con seguimiento).

**Next (post-archive)**:
1. **CHAR-002 → change de seguridad separado** (fuga `draft_config` a anónimos; fix sugerido en verify WARNING 1; revertir conscientemente ambos tests `@characterization` al aterrizar).
2. **Migración de grants explícita antes del 2026-10-30** (auto_expose_new_tables deprecado; sin ella el stack local rompe).
3. **RPC pg_policies de solo-lectura (opcional)** para anclaje por nombre machine-checkable.
4. Pendientes previos del repo: merge strategy de `feat/landing-pr3-story-cta-cleanup` → main + pase visual manual; pase higiene docs (doc-review #8); STEP 2 ComponentDefinition layer.
5. El **refactor del editor** (motivación de este change) puede arrancar con red.

No se implementó código adicional en esta fase (solo sync de spec + config.yaml + move a archive per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (1 Created byte-idéntico; 0 requirements eliminados).*