# Proposal: fix-char002-draft-leak — Cierre de fuga de `draft_config` a anónimos

## Intent

CHAR-002 (hallazgo pinneado en `novi-test-safety-net`): un visitante anónimo recibe `draft_config` — estado de trabajo interno, no PII pero confidencial (puede divergir de lo publicado) — de un evento publicado por **dos vías independientes**:

1. **SELECT directo PostgREST**: RLS `events public can read published only` es row-level únicamente → devuelve TODAS las columnas, incluida `draft_config`.
2. **Payload RSC del editor**: `edit/page.tsx` usa `createClient()` sin gate propio; su fetch anon resuelve y streamea props antes de que `requireAdmin()` del layout rechace (carrera layout-async/page-async; body del 404 contiene el config completo).

Cerrar ambas: column-level security (fix principal, DB-enforced) + gate en la propia página (defensa en profundidad); invertir conscientemente los 2 characterization tests.

## Scope

### In Scope
1. **Migración** `supabase/migrations/20260824000006_revoke_anon_events_draft_config.sql` — `revoke select (draft_config) on public.events from anon`; **solo anon** (el editor admin corre `authenticated` y necesita la columna); comentario: no re-grantear (vigente hasta la migración de grants explícita pre-2026-10-30).
2. **Gate** en `src/app/(admin)/admin/events/[id]/edit/page.tsx` — `getAuthorizedClient()` **ANTES del fetch**; `null` → `notFound()` (patrón ya usado por las Server Actions, `src/lib/auth/authorization.ts`).
3. **Inversión consciente** de los 2 characterization tests:
   - `tests/integration/characterization.test.ts` — anon `select("draft_config")` → error (42501); `select(id,status,published_config)` sigue OK; admin lee `draft_config`. Docblock `@characterization` + README mirror (L146) actualizados.
   - `e2e/characterization.spec.ts` — describe renombrado ("CHAR-002 fixed regression"); 404 sin `editor-shell` y `draftMarker` **AUSENTE** en `page.content()`.
4. **Regresión nueva** en `tests/integration/rls-matrix.test.ts`: anon `select=draft_config` → 42501; anon `select=*` **omite** la columna (comportamiento PostgREST documentado); admin `select=draft_config` OK (guarda contra revocar del rol equivocado); service_role intacto (ground truth).
5. **Verificación PostgREST** en stack local (`pnpm test:integration`) antes de tocar entornos compartidos.
6. **Delta spec** `event-management` (requisito no-fuga) + sync `test-safety-net` al archivar + README mirror table.

### Out of Scope
- Migración de grants generales (`auto_expose_new_tables`, cambio separado pre-2026-10-30)
- Refactor del editor (STEP 2); vista publicada / split de tablas (opciones c/d descartadas en exploración)
- Archivar `novi-private-first-request-funnel`

## Capabilities

> Researched `openspec/specs/`: event-management, test-safety-net, public-invitation, invitation-editor, invitation-template, shared-primitives, public-landing.

### New Capabilities
None.

### Modified Capabilities
- `event-management`: requisito nuevo de no-fuga — anon MUST NOT leer `draft_config` (ni select explícito → 42501, ni dentro de `select=*`); admin (`authenticated` + role admin) MUST poder leerla. Delta spec en `openspec/changes/fix-char002-draft-leak/specs/event-management/spec.md`. El sync del requirement "Characterization Tests Pin Known Findings" (test-safety-net, CHAR-002 resuelto) ocurre al archivar.

## Approach

Adoptar exploración: **(b) column-level security** como fix principal (cierra ambas vías en DB, patrón ya probado con `service_requests`) + **(a) gate en página** como defensa en profundidad (protege contra drift futuro de grants). La migración toca privileges, no policies — ortogonal a RLS; `service_role` bypasea grants y no se afecta. Gate estrictamente antes del fetch. TDD estricto: integración contra stack local primero (RED → migración → GREEN), luego inversión del E2E.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `supabase/migrations/20260824000006_revoke_anon_events_draft_config.sql` | New | revoke por columna + comentario + nota rollback |
| `src/app/(admin)/admin/events/[id]/edit/page.tsx` | Modified | gate `getAuthorizedClient()` pre-fetch (~10 líneas) |
| `tests/integration/characterization.test.ts` | Modified | CHAR-002 invertido (no-fuga DB) |
| `e2e/characterization.spec.ts` | Modified | CHAR-002 invertido (no-fuga payload RSC) |
| `tests/integration/rls-matrix.test.ts` | Modified | regresión column-level (anon 42501/omitido, admin OK, service_role OK) |
| `openspec/changes/fix-char002-draft-leak/specs/event-management/spec.md` | New | delta spec no-fuga |
| `README.md` | Modified | mirror table L146: CHAR-002 corregido |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| PostgREST con columna revocada (42501 explícito vs omisión en `select=*`) | Med | integración invertida en stack local ANTES de entornos compartidos |
| Revocar de rol equivocado (`authenticated`) rompe el editor admin | Low | revoke solo `anon`; test "admin lee draft_config" lo protege |
| Carrera de streaming: gate colocado después del fetch no ayuda | Med | gate antes del fetch; E2E invertido lo prueba empíricamente |
| Drift de grants futuro (`auto_expose_new_tables`, migración pre-2026-10-30) | Med | comentario en migración + requisito MUST NOT en delta spec |

## Rollback Plan

- **Migración**: simétrico 1 línea — `grant select (draft_config) on public.events to anon;` (revert del commit de migración; sin datos destructivos).
- **Gate**: `git revert` de `edit/page.tsx`.
- **Tests**: `git revert` (o re-inversión). Verificación local completa previa a cualquier entorno compartido.

## Documentation Impact

### Architecture Docs
- [x] Update: delta spec `event-management` (merge en archive) + sync `test-safety-net` (CHAR-002 resuelto, aserciones invertidas).

### ADR
- [x] Not required — patrón de grants por columna ya probado con `service_requests`; no introduce tecnología ni arquitectura nueva.

### Feature Documentation
- [x] No changes required.

### Other Documentation
- [x] Update: `README.md` "Testing" mirror table (CHAR-002 → corregido).

## Dependencies

None external. Solo SQL nativo + código existente (`getAuthorizedClient`, RLS) — sin salir del stack aprobado (config.yaml `stack_constraints` OK).

## Success Criteria

- [ ] Integración: anon `select=draft_config` → 42501; `select=*` omite la columna; admin lee `draft_config`; service_role intacto
- [ ] E2E invertido: anon en editor URL → 404, sin `editor-shell`, `draftMarker` ausente en el body
- [ ] Editor admin intacto (flujo crítico E2E y publish-atomicity verdes)
- [ ] `pnpm test` + `pnpm test:integration` + `pnpm test:e2e` + lint + tsc + build verdes
- [ ] Delta spec no-fuga escrito; README mirror actualizado

## Forecast

Migración (~15) + gate (~10) + tests invertidos (~130) + regresión rls-matrix (~60) + delta spec (~60) + README (~5) ≈ **280–360 líneas**.

- Decision needed before apply: **No**
- Chained PRs recommended: **No**
- 400-line budget risk: **Low**