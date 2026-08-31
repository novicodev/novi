# Archive Report — sprint1-sales-machine

**Change**: `sprint1-sales-machine` — Sprint 1 Sales/Production Machine: package → form → project in `draft`
**Project**: `novi` — `/home/emflocar/novi`
**Archived**: 2026-08-28
**Mode**: `openspec` (source of truth) + réplica del reporte en Engram `sdd/sprint1-sales-machine/archive-report`
**Branch**: `feat/sprint1-sales-machine` — stacked-to-main: PRs #47 → #48 → #49 → #50 (WU-6/WU-7 + cleanup en PR #50), mergeados a main (merge commits `c495de1` #47, `f30f4c8` #48, `1e1e48a` #49; #50 en curso de merge al archivar)
**Verify**: **VERIFIED WITH WARNINGS** — 18/18 tasks, gates verdes en HEAD `206644b` + cleanup `b54a959`: unit **470/470**, integration **54/54**, e2e **22/22**, `tsc --noEmit` 0, lint 0 errores. Warnings resueltos vía cleanup commit (unused imports, tasks.md invoker text, apply-progress backfill); restantes = follow-ups, ninguno bloquea.

---

## Executive Summary

El change convirtió a Novi en una máquina de ventas self-serve: el cliente elige un **package**, llena un **formulario de datos**, y un **project** listo para producción se genera automáticamente en `draft` — sin pagos, sin checkout, sin customer auth en Sprint 1. Entregó: 6 tablas nuevas (`customers`, `packages`, `templates`, `package_templates`, `orders`, `projects`) + `events` evolucionado (FK `project_id` + columnas estructuradas de celebración + blob editable `invitation_config`), jerarquía comercial `customer → order → project → event` creada atómicamente por el RPC `create_project_draft` (**SECURITY INVOKER**, service-role only), RLS private-first verificada live (anon: 0 filas en tablas comerciales; única superficie pública = vista `published_invitations` con solo `published_config`), fix de colisión de slugs con auto-sufijo + UNIQUE index (`projects.slug` = fuente de verdad, retry en 23505 dentro de la transacción), y ruteo público `/[slug]` dual-resolve (projects.slug primario + events.slug legacy vía UNION ALL). 8 commits lineales (`0357e2f` WU-1 … `206644b` WU-7, `b54a959` cleanup de warnings de verify).

Los 3 warnings de verify quedaron atendidos: (1) texto stale `SECURITY DEFINER` en tasks.md WU4-1 → corregido a `SECURITY INVOKER` (la implementación ya era invoker, `prosecdef = f` verificado); (2) imports sin uso (2 de 5 warnings lint) → removidos en cleanup; (3) `apply-progress.md` ausente (CRITICAL de proceso en verify) → backfilled con tabla de evidencia TDD. Follow-ups no bloqueantes registrados abajo (idempotencia dedup-on-retry, revoke-then-grant del view ACL, reconcile de numeración de design §8 — nota agregada en el design archivado, y limpieza pre-existente `astro-pattern-system`/`next-env.d.ts`).

---

## Specs Synced

| Domain | Action | Details |
|--------|--------|---------|
| `package-catalog` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/package-catalog/spec.md` + `README.md`: 4 requirements (Package and Template Catalog Tables, Package–Template Availability Mapping, Catalog Access Control, Seeded Catalog) — 7 escenarios. Catalogo `packages`/`templates` independientes + junction `package_templates` + `definition_ref` app-validado. |
| `commercial-hierarchy` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/commercial-hierarchy/spec.md` + `README.md`: 3 requirements (Commercial Hierarchy Tables, Staged Transactional Draft Creation, Private-First Commercial Access) — 8 escenarios. Jerarquía `customer→order→project→event`, RPC SECURITY INVOKER service-role-only, `orders.total` snapshot, RLS private-first + vista `published_invitations`. |
| `slug-collision` | **Created (wholesale)** | Dominio NUEVO → `openspec/specs/slug-collision/spec.md` + `README.md`: 3 requirements (Deterministic Slug Generation with Auto-Suffix, DB UNIQUE Constraint as Collision Source of Truth, Legacy Event Slug Dual-Resolution) — 5 escenarios. |
| `event-management` | **Updated (delta merge)** | 1 requirement ADDED aplicado al spec live: **"Project Ownership and Celebration Columns"** (FK `project_id` + `type/celebrant/date/time/location` + `invitation_config jsonb NOT NULL DEFAULT '{}'`; `draft_config` retenido hasta backfill; solo `project_id` anon-readable) — 3 escenarios. 1 requirement MODIFIED: **"Dual JSONB with Zod Single Source"** extendido al contrato de 3 blobs (`draft_config` legacy, `invitation_config` nuevo flujo, `published_config` gated; `InvitationConfigSchema` única fuente) + escenario nuevo. Purpose con provenance. 0 requirements eliminados. |
| `public-invitation` | **Updated (delta merge)** | 1 requirement ADDED aplicado al spec live: **"Project Slug Resolution via published_invitations"** (`/[slug]` resuelve `projects.slug` vía la vista, `template_key` = `definition_ref` → `getRenderer`, legacy UNION ALL, private-first draft → 404, `migrateConfig` + safeParse en el boundary de lectura) — 5 escenarios. Purpose con provenance. 0 requirements eliminados. |

> **Total**: 5 dominios sincronizados (3 creados wholesale + 2 modificados con merge NO destructivo: 0 eliminaciones). Estructura post-merge: event-management 8 requirements (7 pre-existentes + 1 ADDED; 1 MODIFIED), public-invitation 9 requirements (8 pre-existentes + 1 ADDED), package-catalog 4, commercial-hierarchy 3, slug-collision 3. Regla `rules.archive` («advertir antes de mergear deltas destructivos»): NO aplica — 0 eliminaciones.

---

## Metrics

| Métrica | Valor | Evidencia |
|---------|-------|-----------|
| Tasks | **18/18 (100%)** — WU-1..WU-7 | `tasks.md` archivado (todas `[x]`) |
| Verify | **VERIFIED WITH WARNINGS** — 0 CRITICAL abierto (apply-progress backfilled), warnings resueltos o follow-up | `verify-report.md` archivado |
| Unit (hermético) | ✅ **470/470** (56 files) | verify @ `206644b` |
| Integration (stack local 553xx) | ✅ **54/54** (9 files) | ídem |
| E2E (Playwright, prod-build :3100) | ✅ **22/22** (13 specs) | ídem |
| Typecheck / Lint | ✅ `tsc --noEmit` 0 · lint 0 errores (5 warnings; 2 introducidos por el change → removidos en cleanup `b54a959`) | ídem |
| RPC SECURITY INVOKER | ✅ `pg_proc.prosecdef = f` live; `proacl` = postgres/authenticated/service_role (anon/public sin execute) | verify §Correctness |
| TDD | ✅ STRICT — RED→GREEN verificado por tarea en `apply-progress.md` (backfilled) | apply-progress archivado |

---

## Decisions Honored (verify-checked)

| # | Decisión | Resultado |
|---|----------|-----------|
| D1 | `projects` ≠ `events`; jerarquía `customer→order→project→event` | ✅ FKs explícitos (`projects.order_id` NOT inference); `events.project_id` FK |
| D2 | Package/template independientes | ✅ Junction `package_templates` + `templates.definition_ref` text NOT NULL "NOT a FK" + `isValidTemplateId` app-side |
| D3 | No customer auth en Sprint 1 | ✅ `customers` con columnas de identidad únicamente |
| D4 | `service_requests` sigue siendo lead | ✅ 0 migrations/touches sobre `service_requests` |
| D5 | Creación staged → todo `draft` | ✅ 4 filas land `status='draft'` |
| D6 | RPC `SECURITY INVOKER` + execute revocado de anon/public | ✅ `prosecdef=f`, proacl verificado; corregido en apply (`e299a53`) |
| D7 | `orders.total` NOT NULL snapshot + `deposit_amount` + `currency 'COP'` | ✅ 00012 DDL + asserts de integración |
| D8 | `projects.package_id`/`template_id` denormalización intencional | ✅ 00013 columnas + comentario; asserts de FKs |
| D9 | Columnas estructuradas + blob `invitation_config` (sin columnas por template) | ✅ 00014 + RPC escribe ambos; form arma blob desde `defaultConfig` + `applyConfigEdit` |

---

## PRs

| PR | Contenido | Estado |
|----|-----------|--------|
| #47 | WU-1 — catalog schema & seed (`0357e2f`) | ✅ mergeado (`c495de1`) |
| #48 | WU-2 — tablas comerciales + RLS private-first + vista (`f62d4cf`) | ✅ mergeado (`f30f4c8`) |
| #49 | WU-3 slug fix (`2d11773`), WU-4 RPC (`36561ed` + fix `e299a53`), WU-5 action/form (`a4cd7c3`) — fold-in | ✅ mergeado (`1e1e48a`) |
| #50 | WU-6 routing (`948c5f7`), WU-7 tests (`206644b`), cleanup verify-warnings (`b54a959`) | en merge al archivar |

---

## Follow-ups

- **Idempotency dedup-on-retry**: `createProjectDraft` computa el hash de idempotencia y lo usa como fingerprint de rate-limit (3/600s), pero NO tiene dedup-on-retry como `submitServiceRequest` (un doble submit crea 2 projects, acotado por el rate limit). Verificar si el dedup completo es requerido.
- **`revoke all` en el view ACL**: `published_invitations` lleva ACL nominal `arwdDxtm` (grants por defecto de Supabase); inerte (`is_updatable=NO`, `security_invoker=true`). Paridad defensiva: `revoke all ... from anon, authenticated` antes del grant.
- **Reconcile design §8**: numeración notional (00001–00009) vs archivos reales (00002–00016) — nota de reconciliación agregada en el design archivado (2026-08-28); ver también tabla de mapeo en verify-report.
- **Limpieza pre-existente (no relacionada)**: `openspec/changes/astro-pattern-system/` dir huérfano + drift de `next-env.d.ts` — rebase/cleanup en un cambio aparte.
- **UI de publish de proyectos**: Sprint 2/3 — flujo `ready→…→published` + publish copia `invitation_config → published_config` y setea `status='published'` en project y event.
- **Sprint 3**: payments/checkout (transición `order_status → deposit_paid` lee `orders.total` snapshot), customer auth/token access (`secureDraftLink` es el vehículo de acceso de Sprint 1).

---

## Archive Contents

- `proposal.md` ✅ · `design.md` ✅ (con nota de reconciliación de numeración) · `explore.md` ✅ · `tasks.md` ✅ (18/18 `[x]`) · `verify-report.md` ✅ · `apply-progress.md` ✅ (backfilled, TDD Cycle Evidence)
- `specs/` ✅ deltas de los 5 dominios (package-catalog, commercial-hierarchy, slug-collision, event-management, public-invitation)
- ADR-0007 `docs/adr/0007-commercial-data-model.md` ✅ (creado según Documentation Impact)

## SDD Cycle Complete

El change fue planificado (proposal/explore/design/tasks), implementado (WU-1..WU-7, 8 commits), verificado (VERIFIED WITH WARNINGS → warnings resueltos) y archivado. Live specs sincronizados; ADR-0007 creado. Listo para el próximo change.