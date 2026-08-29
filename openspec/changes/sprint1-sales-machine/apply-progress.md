# Apply Progress — sprint1-sales-machine

**Change**: sprint1-sales-machine (Sprint 1 — sales/production machine)
**Branch**: `feat/sprint1-sales-machine` (stacked-to-main) · **Mode**: Strict TDD · **Status**: ALL WUs COMPLETE (WU-1..WU-7) — verified

## Work units

| WU | Scope | Commit(s) | Status |
|----|-------|-----------|--------|
| WU-1 | Catalog schema & seed (`packages`/`templates`/`package_templates` + RLS catalog + seed) | `0357e2f` | ✅ done (PR #47 merged) |
| WU-2 | Commercial tables (`customers`/`orders`/`projects` + ALTER `events`) + private-first RLS + `published_invitations` view | `f62d4cf` | ✅ done (PR #48 merged) |
| WU-3 | Slug collision fix (`generateUniqueProjectSlug` in `lib/slug.ts`) | `2d11773` | ✅ done (PR #49 merged) |
| WU-4 | RPC `create_project_draft` (atomic + slug retry 23505) | `36561ed`, `e299a53` | ✅ done (fold-in via #49; corrected to `security invoker` per Decision #1) |
| WU-5 | Server Action `createProjectDraft` + public RHF/zod form | `a4cd7c3` | ✅ done (fold-in via #49; size:exception approved) |
| WU-6 | Public routing `/[slug]` via `published_invitations` (dual-resolve) | `948c5f7` | ✅ done (PR #50) |
| WU-7 | Tests & verify cleanup (fix pre-existing integration drift) | `206644b` | ✅ done (PR #50) |
| Cleanup | lint warnings (unused imports), tasks.md stale text, apply-progress.md backfill | post-verify | ✅ done |

## TDD Cycle Evidence

| Task | RED | GREEN | REFACTOR |
|------|-----|-------|----------|
| WU1-1..WU1-5 | `catalog.test.ts` (anon read/write-blocked/seed) before schema | Migrations applied; 3/3 pass | None needed |
| WU2-1..WU2-5 | `commercial-private.test.ts` (anon denied / admin OK / no leak) before schema | Migrations applied; 7/7 pass | None needed |
| WU3-1 | 7 slug tests (collision chain, empty base, no existsFn) | 22/22 pass in `slug.test.ts` | None needed |
| WU4-1 | `rpc-create-project-draft.test.ts` (happy path, collision, invalids, anon) | 6/6 pass | Security fix: invoker (e299a53) |
| WU5-1..WU5-2 | schema/action/form tests + e2e | 464 unit / 19 e2e | Restored 5 pre-existing tests |
| WU6-1 | `public-invitation.test.ts` + e2e routing | 470 unit / 22 e2e | None needed |
| WU7-1..WU7-3 | integration drift fixes (cupos shape, order-independent elegante) | 54/54 integration | None needed |

## Files changed (summary)
- Migrations: `supabase/migrations/20260828000002..00016` (11 files: catalog, commercial, RLS, view, seed, RPC)
- App: `src/lib/slug.ts`, `src/lib/actions/events.ts` (createProjectDraft), `src/lib/validation/project.ts` (+test), `src/lib/public-invitation.ts` (+test), `src/app/[slug]/page.tsx`, `src/app/request/ProjectForm.tsx`, `src/app/request/page.tsx`
- Tests: `tests/integration/catalog.test.ts`, `tests/integration/commercial-private.test.ts`, `tests/integration/rpc-create-project-draft.test.ts`, `e2e/create-project-draft.spec.ts`, `e2e/slug-routing.spec.ts`, fixes to `rls-matrix.test.ts` / `elegante-template-check.test.ts`
- SDD artifacts: `proposal.md`, `design.md`, `tasks.md`, `explore.md`, `verify-report.md`, `apply-progress.md`

## Key decisions honored (verify-checked)
1. `projects` new table; projects ≠ events. 2. Package/template independent (junction). 3. No customer auth. 4. `service_requests` stays lead. 5. Staged transactional creation → `draft`. 6. RPC `security invoker`, execute revoked from anon/public. 7. `orders.total`/`deposit_amount`/`currency='COP'` snapshot. 8. `projects.package_id`/`template_id` denormalization kept. 9. Event structured cols + `invitation_config` blob.

## Deviations resolved
- WU-2/WU-4 shipped own migration files vs design's shared numbering (self-contained PR slices).
- RPC corrected from `security definer` to `security invoker` (Decision #1) after apply; tests re-run 6/6.

## Final verification (sdd-verify)
VERIFIED WITH WARNINGS — zero code/migration defects. Unit 470/470 · Integration 54/54 · E2E 22/22 · tsc clean · lint 0 errors.