# Apply Progress: fix-char002-draft-leak

**Fecha**: 2026-08-24
**Modo**: Strict TDD (3 runners: unit / integration / e2e)
**Estrategia**: Single PR (stacked-to-main, un solo PR, 280–360 líneas) — sin push, sin PR (orquestador revisa).

## Estado

Implementado completo: 5 fases + gates verdes + evidencia RED→GREEN en las 3 capas.

## Commits (rama `feat/fix-char002-draft-leak`, off main)

| Commit | Mensaje | Contenido |
|--------|---------|-----------|
| `09cb1c3` | docs(sdd): stage fix-char002-draft-leak change artifacts | proposal / design / tasks / doc-review / delta spec |
| `58e57a2` | test(events): invert CHAR-002 pin and add column-level regression | **RED** — characterization.test.ts invertido + rls-matrix 5 casos + e2e spec invertido |
| `17038fc` | fix(events): revoke anon draft_config column privilege and gate editor page pre-fetch | **GREEN** — migración 00006 + gate `getAuthorizedClient()` en edit/page.tsx |
| `0e29632` | test(events): align select=* regression with PostgREST 42501 outcome | Ajuste de test al outcome observable real de PostgREST |
| `ccb2e62` | docs(readme): drop CHAR-002 pin row, note column-level regression | README L123/L146 + tasks.md [x] + este archivo |

## Evidencia TDD (RED → GREEN)

| Capa | RED (sin fix) | GREEN (con fix) |
|------|---------------|-----------------|
| Integración — characterization invertido | ❌ 3 failed: anon `select("draft_config")` sin error (anonErr null), `select=*` incluye draft_config, sin 42501 | ✅ 22/22 (5 suites) |
| Integración — rls-matrix column-level (5 casos D4) | ❌ 2 de los 5 fallan (anon 42501 ausente, `select=*` filtra columna) | ✅ 22/22 |
| E2E — characterization.spec.ts invertido | ❌ `not.toContain(draftMarker)` falla: payload 404 contiene `"hero":{"title":"DRAFT-CHAR002-..."}` (5 ocurrencias) | ✅ 6/6 specs, incluido "CHAR-002 fixed regression" |

**Orden ejecutado** (D5): test invertido → RED (integration 3 failed) → RED e2e (payload con marker) → migración aplicada al stack 553xx → GREEN integration (22/22) → GREEN e2e (6/6). El e2e invertido pasa **solo** con migración aplicada + gate (verificado: falla sin ellos).

**Migración aplicada al stack local**: `supabase db reset` (00001–00006) + `pnpm seed:admin`. La suite nunca aplica migraciones; guard de identidad en `tests/integration/setup.ts` validó el stack novi 553xx.

## Gates

| Gate | Resultado |
|------|-----------|
| `pnpm test` (unit) | ✅ 211/211 (40 archivos) |
| `pnpm test:integration` | ✅ 22/22 (5 suites; baseline previo 17/17 — safety net) |
| `pnpm test:e2e` | ✅ 6/6 (flujo crítico + publish-atomicity intactos) |
| `pnpm lint` | ✅ 0 errores, 2 warnings pre-existentes en main (publish-atomicity `service` sin uso; rls-matrix `updErr` sin uso) — no introducidos |
| `pnpm tsc --noEmit` | ✅ limpio |
| `pnpm build` | ✅ vía webServer de Playwright (build + start :3100) |

## Archivos cambiados

| Archivo | Acción |
|---------|--------|
| `supabase/migrations/20260824000006_revoke_anon_events_draft_config.sql` | Create — revoke select table-level a anon + re-grant columnar de superficie publicada |
| `src/app/(admin)/admin/events/[id]/edit/page.tsx` | Modify — gate `getAuthorizedClient()` pre-fetch; `null → notFound()` |
| `tests/integration/characterization.test.ts` | Modify — CHAR-002 invertido (no-fuga DB: 42501 / admin OK) |
| `tests/integration/rls-matrix.test.ts` | Modify — regresión column-level (5 casos D4) |
| `e2e/characterization.spec.ts` | Modify — CHAR-002 invertido (payload sin draftMarker) |
| `README.md` | Modify — L146 fila CHAR-002 eliminada + nota; L123 parenthetical |
| `openspec/changes/fix-char002-draft-leak/tasks.md` | Modify — 14 casillas [x] |
| `openspec/changes/fix-char002-draft-leak/apply-progress.md` | Create — este archivo |

## Desviaciones de design.md (D1 — mecanismo corregido, intención intacta)

1. **D1 mecanismo**: el `revoke select (draft_config) on public.events from anon` column-level aislado **no funciona** en PostgreSQL contra el grant table-level por defecto de Supabase (`grant all on all tables to anon`): verificado empíricamente — `set role anon; select draft_config` seguía resolviendo tras aplicar la migración original. La frontera real exige el patrón ya citado por D1 (`service_requests` 00001): `revoke select on public.events from anon` + `grant select (id, slug, name, template, status, published_config, published_at, updated_at, created_at) to anon`. Intención preservada: solo anon pierde `draft_config`; `authenticated`/admin y `service_role` intactos; rollback simétrico 1 línea.
2. **`select=*` outcome (spec §3.3 / D4 caso 2)**: en este stack (PostgREST v14.14) `select=*` con columna revocada devuelve **42501** (expande `*` a todas las columnas y falla), no omisión silenciosa. El test de rls-matrix asevera la invariante de no-fuga (42501 **o** filas sin `draft_config`) — consistente con el spec que declara el outcome como observable, no garantía. Resultado más fuerte que el asumido.
3. **Drift de migraciones local**: la DB local tenía 5 migraciones huérfanas (20260824001802… — nombres timestamp de cuando service_requests se renumeró). `supabase migration repair --status reverted` + `db reset` dejaron historia local=remota limpia (00001–00006).

## Rollback

- Migración: `grant select on public.events to anon;` (1 línea, en comentario del archivo) o revert del commit.
- Gate: `git revert` de edit/page.tsx.
- Tests: revert de las inversiones.

## Notas

- Rama nombrada `feat/fix-char002-draft-leak` por instrucción explícita del orquestador (el prefijo habitual para fix sería `fix/`).
- `config.yaml` NO tocado en apply (solo al archivar, doc-review §4).
- `features/invitations/README.md` no tocado (diferido a higiene).