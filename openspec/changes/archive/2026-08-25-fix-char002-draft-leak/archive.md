# Archive Report — fix-char002-draft-leak

**Change**: `fix-char002-draft-leak` — Cierre de la fuga CHAR-002 de `draft_config` a anónimos (hallazgo pinneado en `novi-test-safety-net`): un visitante anónimo recibía el estado de trabajo interno de un evento publicado por dos vías independientes — SELECT directo PostgREST (RLS row-level devolvía TODAS las columnas) y payload RSC de la ruta del editor (carrera layout-async/page-async: el fetch anon streameaba `eventMeta`+`initialConfig` antes del rechazo del layout).
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-25
**Mode**: `openspec` (filesystem fuente primaria; réplica Engram `sdd/fix-char002-draft-leak/archive-report`)
**Branch**: `main` (sync — PR **#29** mergeado en HEAD `302e512`, commit del fix `17038fc` precedido por la inversión RED `58e57a2`)
**Verify**: PASS WITH WARNINGS — 5/5 escenarios del delta con cobertura real y pasando, 14/14 tasks, no-fuga demostrada en DB y payload; sin CRITICAL.

---

## Executive Summary

CHAR-002 resuelto de verdad en las tres capas que declara el delta: **(DB)** anon `select("draft_config")` → **42501** (verificado por llamada REST directa y 2 tests); **(payload RSC)** e2e invertido — anon en `edit/:id` → 404, sin `editor-shell`, `draftMarker` ausente del HTML; **(proyección app)** la public page sigue leyendo solo `published_config` (requisito existente conservado). Fix en un solo PR (#29): migración `00006` (revoke select table-level de anon + re-grant columna a columna de la superficie publicada — el revoke column-level aislado NO frena el grant table-level por defecto de Supabase, verificado empíricamente) + gate `getAuthorizedClient()` pre-fetch en `edit/page.tsx` como defensa en profundidad. Los 2 characterization pins CHAR-002 se invirtieron conscientemente a aserciones de no-fuga (integration `characterization` + e2e "CHAR-002 fixed regression"); regresión column-level nueva en `rls-matrix` (5 casos: anon 42501, `select=*` invariante, authenticated-sin-rol 0 filas NO 42501, admin OK, service_role ground truth). Gates verdes: unit 211/211 hermético, integration **22/22** (baseline previo 17/17), e2e 6/6, lint 0 errores (2 warnings pre-existentes), tsc limpio. Archivado 2026-08-25: delta `event-management` mergeado al spec main (requisito ADDED no-fuga + 5 escenarios) con 2 ajustes de wording de verify (mecanismo D1 real; outcome 42501 observado en `select=*`) + sync `test-safety-net` (CHAR-002 ya no pinneado) + config.yaml actualizado + move a archive.

---

## Decisions

| Decisión | Alternativas descartadas | Rationale |
|----------|--------------------------|-----------|
| **Mecanismo DB: revoke table-level + re-grant columna a columna** (`revoke select on public.events from anon` + `grant select (id, slug, name, template, type, status, published_config, published_at, updated_at, created_at) to anon`) | Revoke column-level aislado `revoke select (draft_config) …` (NO funciona: PostgreSQL resuelve la columna por el grant de tabla — `set role anon; select draft_config` seguía resolviendo, verificado empíricamente) | Único mecanismo que logra el outcome requerido; patrón ya probado en `service_requests` (00001); equivale a privilege de columna para `draft_config`; rollback simétrico 1 línea (D1 — desviación aceptada por verify, intención intacta) |
| **Solo `anon` revocado** | Revocar también de `authenticated` (rompe el editor admin, corre bajo ese rol y necesita la columna) | `authenticated`/admin y `service_role` intactos; supuesto del delta conservado y fijado por test (D1) |
| **Gate pre-fetch en la página** (`getAuthorizedClient()` → `notFound()`) | Confiar en `requireAdmin()` del layout (carrera de streaming: el fetch anon resuelve antes del rechazo); `redirect()` a /login (revela existencia + bucles) | Defensa en profundidad contra drift futuro de grants; el fetch de `draft_config` jamás se ejecuta sin autorización (D2) |
| **`select=*` como outcome observable** | Declarar omisión silenciosa como garantía del sistema (es comportamiento del middleware PostgREST) | PostgREST v14.14 expande `*` a la columna revocada → **42501** (outcome más fuerte que la omisión); invariante de no-fuga aseverada en test (42501 **o** filas sin la columna); el spec lo declara como observable, no MUST (D4/deviation 2) |
| **Inversión consciente de los 2 pins CHAR-002** | Mantenerlos como pins | Los tests ahora afirman no-fuga (error 42501 / marcador ausente), no "comportamiento presente" (D3) |
| **Unit tests para el gate: NO** | Test unitario del gate | `getAuthorizedClient()` ya existe y está cubierto por E2E + integración; la página queda delgada (D4) |

Ajustes durante `sdd-apply`: mecanismo D1 corregido (ver fila 1); `select=*` alineado al outcome real 42501 (commit `0e29632`); drift de migraciones local saneado (`supabase migration repair --status reverted` + `db reset` — 5 huérfanas 20260824001802… re-renumeradas a 00001–00006). Rama nombrada `feat/fix-char002-draft-leak` por instrucción explícita del orquestador. Detalle completo en `apply-progress.md` archivado.

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `event-management` | **Updated (delta merge)** | Requisito ADDED "Draft config sin rol admin (no-fuga)" + 5 escenarios (anon select explícito → 42501; `select=*` outcome observable; authenticated-sin-rol 0 filas NO 42501; anon en ruta del editor → 404 sin payload; admin lee draft_config) mergeados al final de Requirements — con los 2 ajustes de wording de verify: (1) mecanismo D1 real "revoke table-level + re-grant columna a columna de la superficie publicada" (no "revoke column-level aislado"); (2) S2 anota el outcome observado 42501 en PostgREST v14.14 manteniéndolo como outcome observable, no MUST del sistema. 0 requirements modificados/eliminados |
| `test-safety-net` | **Updated (sync doc-review item 5)** | Requirement "Characterization Tests Pin Known Findings": hallazgo (b) CHAR-002 marcado **resuelto** (aserciones invertidas a no-fuga, hoy regresión "CHAR-002 fixed regression"); solo (a) `updateDraftConfig` con id inexistente sigue pinneado; escenario "Current behavior pinned" ajustado en consecuencia |

> **Total**: 2 dominios sincronizados (1 delta merge, 1 sync). Merge no destructivo: 0 requirements eliminados en ningún dominio; los 7 requirements existentes de `event-management` quedan untouched. Verificado: el delta no duplica "Public page reads only published_config" ni "Draft edits do not leak after publish" (requisitos existentes que el no-fuga refuerza).

---

## Config.yaml Changes (doc-review item 5 — mandatorio en archive)

| Campo | Antes | Después |
|-------|-------|---------|
| `testing.layers.integration` | "17 tests / 5 suites: RLS matrix, storage, filas-afectadas, atomicidad publish, characterization" | "**22 tests** / 5 suites: RLS matrix + column-level no-fuga, storage, filas-afectadas, atomicidad publish, characterization invertido" |
| `testing.layers.e2e` | "6 tests / 5 specs: flujo crítico, aislamiento, 404, colisión slug, CHAR-002" | "6 tests / 5 specs: flujo crítico, aislamiento, 404, colisión slug, **CHAR-002 fixed regression**" |
| `project_status.next_action` | narraba novi-test-safety-net archivado (2026-08-24) con CHAR-002 como follow-up pendiente ("→ change de seguridad separado") | narra fix-char002-draft-leak archivado (2026-08-25): PR #29, migración 00006 + gate, gates verdes (211/22/6), **CHAR-002 quitado de follow-ups** (resuelto en main); permanecen migración de grants ≤2026-10-30, RPC pg_policies opcional y pendientes previos; próximo: refactor del editor |

`testing.layers.unit` sin cambio (40 archivos / 211 tests — verificado por verify). `testing.coverage` sigue `available: false`. `reason_strict_tdd` y `context` sin cambio (3 runners ya declarados desde test-safety-net).

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | 14/14 (100%) — 5 fases, single PR | `tasks.md` + `apply-progress.md` (batches con evidencia RED→GREEN) |
| Verify | PASS WITH WARNINGS (sin CRITICAL) | `verify-report.md` — 5/5 escenarios COMPLIANT con cobertura real |
| Tests | **239 totales**: 211 unit hermético (40 files) + 22 integración (5 suites) + 6 E2E (5 specs) | `pnpm test` / `test:integration` / `test:e2e` re-ejecutados por verifier |
| Baseline safety net | integration 17/17 previo → **22/22** (5 nuevos: rls-matrix column-level + characterization invertido) | verify §Test Layer Distribution |
| Lint / Type-check | ✅ 0 errores / 2 warnings pre-existentes (publish-atomicity `service`, rls-matrix `updErr`) · ✅ `tsc --noEmit` exit 0 | `pnpm lint`, `pnpm tsc --noEmit` |
| No-fuga (independiente de suite) | REST directa: `select=draft_config` → 42501; `select=id,status,published_config` → 200 íntegro; `select=*` → 42501 | verify §NO-FUGA real; grants DB: anon sin SELECT sobre `draft_config` (conserva INSERT/REFERENCES/UPDATE) |
| Cobertura | ➖ no disponible (sin @vitest/coverage-v8) — informativo, no bloqueante | verify |
| Branches | main sync — PR #29 mergeado (HEAD `302e512`) | `git log --oneline --merges` |

---

## Verification Gates (live en archive-time, según verify-report)

| Gate | Result | Notes |
|------|--------|-------|
| `pnpm lint` | ✅ 0 errores, 2 warnings pre-existentes en main | no introducidos por el change |
| `pnpm tsc --noEmit` | ✅ exit 0 | — |
| `pnpm test` (hermético) | ✅ **211/211** (40 files) sin docker ni stack | tests/integration excluido por `exclude` |
| `pnpm test:integration` (stack 553xx) | ✅ **22/22** (5 suites) | incluye guard de identidad novi; migración 00006 aplicada vía `supabase db reset` |
| `pnpm test:e2e` (prod-build :3100) | ✅ **6/6** specs | incluye "CHAR-002 fixed regression"; prod-build implica `pnpm build` verde |
| TDD RED→GREEN | ✅ | inversión `58e57a2` precede al fix `17038fc`; fallas RED documentadas (3 failed integration / 2 de 5 rls-matrix / e2e con 5 ocurrencias del marker) |
| Coherence design | ✅ | D1–D7 seguidos con desviaciones registradas y aceptadas (D1 mecanismo; select=* outcome) |

---

## Warnings & Risks (heredados de verify, no bloquean archive)

**WARNING 1 — Drift local DB ↔ migración mergeada**: el stack 553xx tenía aplicada la versión pre-`71aabfa` de `00006` (re-grant sin `type`). **Sin impacto**: `draft_config` correctamente revocado, la public page no lee `type`, todos los gates pasan; dirección del drift conservadora (anon lee menos, no más). Acción: realinear con `supabase db reset` cuando convenga.

**WARNING 2 — Formato de evidencia TDD**: tabla por capa, no el esquema canónico por tarea del strict module. Sustancia completa y verificada — desviación de formato, no de protocolo.

**SUGGESTIONS (aplicadas en este archive)**: wording de D1 y S2 en el spec mergeado (mecanismo real + outcome 42501 observado) — sin cambio de requisitos.

**Regla `rules.archive`** («Advertir antes de mergear deltas destructivos»): NO aplica destructivo — 1 ADDED requirement mergeado (append), 1 sync reword, 0 requirements eliminados en ningún dominio.

---

## Archive Contents

Movido `openspec/changes/fix-char002-draft-leak/` → `openspec/changes/archive/2026-08-25-fix-char002-draft-leak/` (prefijo ISO, convención de archives previos):

- `proposal.md` ✅ — intent, scope in/out, approach (b+a), risks 4, rollback simétrico
- `exploration.md` ✅ — análisis previo
- `doc-review-report.md` ✅ — verdicts + item 5 (config.yaml + sync test-safety-net, owner sdd-archive)
- `specs/event-management/spec.md` ✅ — delta (1 requisito ADDED / 5 escenarios) — también mergeado a `openspec/specs/event-management/spec.md`
- `design.md` ✅ — D1–D7, sequence diagram del gate, file changes, testing strategy
- `tasks.md` ✅ — 14/14 `[x]`
- `apply-progress.md` ✅ — evidencia TDD RED→GREEN por capa, desviaciones D1/select=*/drift justificadas, rollback
- `verify-report.md` ✅ — PASS WITH WARNINGS, 5/5 escenarios, matrices, hallazgos W1/W2 + S1
- `archive.md` ✅ — este reporte

Hermano pointer (convención de archives previos): `openspec/changes/archive/fix-char002-draft-leak.md` = copia idéntica de este reporte.

Verificación archive (Step 4):

- [x] Main specs actualizadas correctamente — `event-management` delta mergeado (1 ADDED / 5 escenarios, wording verify aplicado) + `test-safety-net` sync (CHAR-002 no pinneado)
- [x] Change folder movido a archive con prefijo ISO — `openspec/changes/` ya no contiene el change activo (solo `novi-private-first-request-funnel/`, fuera de alcance)
- [x] Archive contiene todos los artefactos (proposal, exploration, doc-review, specs, design, tasks, apply-progress, verify-report, archive.md)
- [x] Config.yaml actualizado (doc-review item 5) — ver tabla arriba
- [x] Merge no destructivo — 0 requirements eliminados en cualquier dominio; 7 capabilities de producto untouched

Réplica Engram (mode openspec, mirror): `sdd/fix-char002-draft-leak/archive-report` = #959 (obs IDs de los artefactos fuente: proposal #951 · explore #950 · doc-review #952 · spec delta #953 · design #954 · tasks #955 · apply-progress #956 · verify-report #958). `sdd-init/novi` = #749 actualizada (conteos testing + estado).

---

## Source of Truth Updated

Los siguientes specs ahora reflejan el nuevo comportamiento:

- `openspec/specs/event-management/spec.md` — **Updated** (delta merge: requisito "Draft config sin rol admin (no-fuga)" + 5 escenarios, con wording de verify: mecanismo revoke table-level + re-grant; outcome 42501 en `select=*`)
- `openspec/specs/test-safety-net/spec.md` — **Updated** (sync: CHAR-002 resuelto, ya no pinneado; solo (a) sigue pinneado)
- `openspec/config.yaml` — **Updated** (testing.layers.integration 17→22; e2e "CHAR-002 fixed regression"; project_status.next_action sin CHAR-002) — ver tabla de cambios

Próximos changes deben leer estas specs como baseline; modificarlas requiere nuevo delta spec (no editar directo). El refactor del editor ya puede arrancar con red y sin fuga.

---

## SDD Cycle Complete

El change ha sido completamente planificado, implementado, verificado y archivado.

**Estado**: `PASS WITH WARNINGS` — 5/5 escenarios con cobertura real y pasando, 14/14 tasks, gates verdes (unit 211/211 hermético · integración 22/22 · E2E 6/6 · lint/tsc ✅). Sin CRITICAL. Warnings = set aceptado (drift local DB conservador; formato de evidencia TDD).

**Next (post-archive)**:
1. **Migración de grants explícita antes del 2026-10-30** (auto_expose_new_tables deprecado; la migración de grants MUST NOT re-exponer `draft_config` a anon — registrado en la migración 00006 y en el requisito no-fuga).
2. **RPC pg_policies de solo-lectura (opcional)** para anclaje por nombre machine-checkable.
3. **Refactor del editor (STEP 2)** — motivación del safety net; ahora con red de tests y sin fuga.
4. Pendientes previos del repo: merge strategy de `feat/landing-pr3-story-cta-cleanup` → main + pase visual manual; pase higiene docs (doc-review #8); STEP 2 ComponentDefinition layer.
5. `novi-private-first-request-funnel` sigue activo y **fuera de alcance** de este archive (no tocado).

No se implementó código adicional en esta fase (solo sync de specs + config.yaml + move a archive per skill).

---

*Archivo preservado como audit trail — nunca borrar o modificar cambios archivados. Regla `rules.archive`: merge no destructivo verificado (1 ADDED append + 1 sync reword; 0 requirements eliminados).*