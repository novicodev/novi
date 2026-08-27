# Proposal: Template #3 — registration-economy demo (`elegante-v1`) + CHECK migration

## Intent
Prove the registration-economy mechanism (issue #40) with a real 3rd template: folder + 3 one-line registrations + CHECK migration — **zero editor/renderer-logic edits** — and correct the ADR-0002 "3 registrations" overclaim (3 test guards need scoped, TDD-driven edits; guards ≠ editor/renderer logic).

## Scope
### In Scope
- NEW `src/templates/elegante-v1/{index,config,theme,definitions,compose}.ts(x)` — reuses shared sections + bespoke `gallery`.
- 3 registrations: `registry.ts`, `lib/validation/event.ts` (enum literal), `InvitationRenderer.tsx` (COMPOSES).
- NEW `20260827000001_elegante_v1_check.sql` — drop/add CHECK (3 ids) + comment + `-- Rollback (down):`. No RLS.
- 3 test guards: `definitions.test.ts` (TEMPLATE_IDS + loadDefs + EXEMPT), `registry.test.ts` (COMPOSES), `source-contracts.test.ts` (case 6 → 3 ids).
- Docs: `features/invitations/README.md` L40 "No DB change" → fix. Specs: new `template-elegante-v1`; deltas to `invitation-template` + `component-definitions`.

### Out of Scope
No new bespokeId (only `gallery`), no new SectionId/component, no editor/renderer-logic changes (`lib/editor/**`, BESPOKE_PANELS), no RLS, no schema changes, no backfill, no `templates` table, no ADR-0002 rewrite (doc-review decides).

## Capabilities
### New
- `template-elegante-v1`: minimal demo template — basic-style 3-token theme, 7 shared sections, gallery bespoke, `supportsGuestIdentity:false`; reference minimal-template spec.

### Modified
- `invitation-template`: registry → 3 ids; parity/CHECK notes stale ("sin cambios") + scenario pins → 3 ids.
- `component-definitions`: L40 "require only 3 registrations" → add documented test-guard wiring (3 files, scoped, TDD).

## Approach
- id `elegante-v1` (`<name>-v1` pattern; alt `clasico-v1`).
- Reuse shared sections + `gallery` + basic-style theme; own data files + distinctive `wrap()`.
- Completeness guard: exemptions = SHARED_LEAF + EDITORIAL_ONLY_LEAVES + SHARED_SECTION (same as basic) — documented only, no new keys; e2e anchors via shared fields.
- TDD: enum literal → registry → COMPOSES → test guards → migration → green. Single PR (~300–350 L < 400).

**Review Workload Forecast** — Decision needed before apply: **No** · Chained PRs recommended: **No** · 400-line budget risk: **Low**

## Affected Areas
| Area | Impact | Change |
|---|---|---|
| `src/templates/elegante-v1/*` | New | 5 data/compose files (~200 L) |
| `registry.ts` / `event.ts` / `InvitationRenderer.tsx` | Mod | 3 one-line registrations |
| `supabase/migrations/20260827000001_*.sql` | New | CHECK 3 ids + rollback |
| 3 test files | Mod | guard sync (~80 L) |
| `features/invitations/README.md` | Mod | 1 line |

## Risks
| Risk | Likelihood | Mitigation |
|---|---|---|
| Test-guard edits skipped → RED surprise | Med | Explicit scope + TDD RED→GREEN |
| Completeness guard fails (EDITORIAL_ONLY_LEAVES) | Low | Reuse basic's documented exemption set |
| README "No DB change" stale | High (today) | Fixed in this change (1 line) |
| Pre-rows with new id | Low | Integration check: 0 rows pre-merge |
| case-6 pin read as landing violation | Low | Framed as guard sync; R8 unchanged |

## Rollback Plan
Code: revert commit (folder + registrations + tests); partial apply leaves parity RED. DB: rollback block re-adds 2-id CHECK; 0 rows with `elegante-v1` → no data cleanup.

## Documentation Impact
- Architecture docs: update `features/invitations/README.md` registry section (remove "No DB change").
- ADR: recommend amending ADR-0002 recipe ("picks up automatically") — doc-review decides.
- Feature docs: `invitation-template` + `component-definitions` deltas (above). Other: none.

## Dependencies
Supabase local stack (`pnpm test:integration`); main clean @ 2c9d583, baseline 425/425.

## Success Criteria
- [ ] AC1: e2e — template #3 renders publicly; generated editor fully editable.
- [ ] AC2: zero editor/renderer-logic edits (grep + parity + registration-economy).
- [ ] AC3: CHECK migration + rollback notes; old+new ids valid; 0 pre-rows.
- [ ] AC4: `pnpm test` green; completeness guard with documented exemptions only.
- [ ] `pnpm lint` + `tsc --noEmit` + `pnpm build` green.