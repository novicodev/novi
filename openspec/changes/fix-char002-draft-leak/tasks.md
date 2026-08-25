# Tasks: fix-char002-draft-leak — Cierre de fuga de `draft_config` a anónimos

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 280–360 |
| 400-line budget risk | Low |
| Chained PRs recommended | No |
| Suggested split | Single PR |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: No
Chained PRs recommended: No
Chain strategy: stacked-to-main
400-line budget risk: Low

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| 1 | Migración + gate + tests invertidos + regresión rls-matrix + README | PR 1 | Un solo PR (base: main); todos los archivos del File Changes D1–D7 |

## Phase 1: Infraestructura / Migración

- [ ] 1.1 Crear `supabase/migrations/20260824000006_revoke_anon_events_draft_config.sql` (seq libre: última `00005`) — cuerpo exacto de D1: `revoke select (draft_config) on public.events from anon;` + comentario anti-drift ("NO re-grantear; migración de grants pre-2026-10-30 MUST NOT re-exponer draft_config a anon") + nota rollback simétrico. Nada más: solo privileges, no toca policies.
- [ ] 1.2 Verificar en stack local que la migración aplica limpia: `supabase db push` (o `db reset` para reaplicar todo) y que `anon` ya no puede `select("draft_config")` sobre `events` (42501).

## Phase 2: Implementación Core — Gate de página

- [ ] 2.1 En `src/app/(admin)/admin/events/[id]/edit/page.tsx`: reemplazar `createClient()` directo (L21) por `const supabase = await getAuthorizedClient(); if (!supabase) notFound();` — gate ANTES del fetch (L26) y antes de crear el client. Consistente con `notFound()` L23/L33.

## Phase 3: Tests (STRICT TDD — RED → GREEN)

> Convención (D5): la suite NUNCA aplica migraciones. El runner asume el stack local `supabase start` + migraciones aplicadas (guard de identidad en `tests/integration/setup.ts`). Comando para el desarrollador antes del GREEN: `supabase db reset` (todas) o `supabase db push` (solo `00006`). El runner no lo ejecuta por sí mismo.

- [ ] 3.1 **RED** — Invertir `tests/integration/characterization.test.ts` (CHAR-002): anon `select("draft_config")` → `error` no nulo (42501); `select("id, status, published_config")` sigue sin error; admin `select("draft_config")` OK (insert con `serviceClient`, leer con admin); eliminar assert `row?.draft_config).toEqual(config)`. Reescritura docblock `@characterization` (CHAR-002 resuelto; CHAR-001 intacto). Sin la migración aplicada, el test FALLA (anon aún lee).
- [ ] 3.2 Aplicar la migración al stack local (comando §fase 3 — ejecutado por el desarrollador, no el runner).
- [ ] 3.3 **GREEN** — `pnpm test:integration` pasa contra stack migrado (escenarios: "Anon select explícito de draft_config", "Admin lee draft_config").
- [ ] 3.4 Añadir regresión column-level en `tests/integration/rls-matrix.test.ts` (dentro de describe `events public can read published only`), 5 casos D4: (1) anon `select("draft_config")` → 42501; (2) anon `select("*")` → columna `draft_config` omitida (outcome observable PostgREST, no garantía); (3) `authenticated`-sin-rol `select("draft_config")` → 0 filas, NO 42501 (fija supuesto delta §3.2b); (4) admin `select("draft_config")` → OK; (5) `service_role` `select("draft_config")` → OK (ground truth). Escenarios: "Authenticated sin rol admin lee 0 filas", "Anon select=* omite draft_config".
- [ ] 3.5 **GREEN** — `pnpm test:integration` con rls-matrix ampliado; luego inversión E2E (requiere build + migración aplicada).

## Phase 4: Tests E2E (inversión)

- [ ] 4.1 Invertir `e2e/characterization.spec.ts` (CHAR-002): describe → `"CHAR-002 fixed regression"`; mantener status 404 y `editor-shell` count 0; cambiar el pin L64–66 → `draftMarker` **AUSENTE** en `page.content()` (mismo `toPass` 10 s). Reescritura header/docblock (hallazgo resuelto). Escenario: "Anon en ruta del editor" (404, sin `editor-shell`, payload sin `draft_config`).
- [ ] 4.2 **GREEN** — `pnpm test:e2e` (flujo crítico editor admin + publish-atomicity siguen verdes) + `pnpm test` + lint + tsc + build.

## Phase 5: Documentación (fold doc-review)

- [ ] 5.1 `README.md` L146: **eliminar** fila CHAR-002 de tabla de pins (no marcar "corregido" — contradice contrato L141) + nota bajo la tabla: "CHAR-002 resuelto en fix-char002-draft-leak (2026-08-24); aserciones invertidas en integration y e2e".
- [ ] 5.2 `README.md` L123: parenthetical → "CHAR-001 + regresión column-level (anon 42501/omitido, admin OK)".
- [ ] 5.3 NO tocar `config.yaml` en apply (updates `next_action`/`testing.layers` solo al archivar — doc-review §4) ni `features/invitations/README.md` (diferido a higiene).

## Rollback Plan

- **Migración**: revert del commit de migración — grant simétrico 1 línea `grant select (draft_config) on public.events to anon;`. Sin datos destructivos.
- **Gate**: `git revert` de `edit/page.tsx` (vuelve a `createClient()` directo).
- **Tests**: `git revert` de las inversiones (o re-inversión) en characterization.test.ts / characterization.spec.ts / rls-matrix.test.ts.
- Verificación local completa previa a cualquier entorno compartido.

## Acceptance / Verificación Final

- [ ] `pnpm test:integration` + `pnpm test:e2e` + `pnpm test` + lint + tsc + build verdes contra stack migrado.
- Trazabilidad: cada escenario del delta `event-management` cubierto (no-fuga, 3 capas).
