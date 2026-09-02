# Tasks: Onboarding continuo del cliente

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | 650–900 total; slices 140–230 |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR1 definition; PR2 wizard; PR3 server/RPC; PR4 verification/docs |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| 1 | V2 contract and validation | PR1 | Unit tests; base `main` |
| 2 | Linear wizard draft/UI | PR2 | Depends on PR1 |
| 3 | Atomic server submission | PR3 | Depends on PR1 |
| 4 | Integration, E2E and docs | PR4 | Depends on PR2+PR3 |

## Phase 1: Contracts and Foundation

- [x] 1.1 **RED→GREEN→REFACTOR (dep: none):** add V2 definition, strict schemas/resolver and V1 reads in `src/lib/project-brief/{definition.ts,schemas.ts}`; test vocabularies, limits, stale versions and separation.
- [x] 1.2 **RED→GREEN→REFACTOR (dep: 1.1):** extend `src/stores/wizardStore.ts` and `src/lib/onboarding/wizard.ts` for brief/assets, serialization and Object URL cleanup; test back-navigation/reset/localStorage safety.
- **Gate PR1:** `pnpm test`; confirm `EventFormDefinition` and existing V1 behavior are unchanged. ✓ Gate: 899 unit tests pass; EventFormDefinition unchanged (separation test); V1 legacy resolve intact.

## Phase 2: Continuous Wizard UI

- [x] 2.1 **RED→GREEN→REFACTOR (dep: 1.1–1.2):** add `BriefScreen.tsx` with RHF/Zod fields; connect `WizardShell.tsx` with linear `brief` append, leaving `NavigationGraph` intact.
- [x] 2.2 **RED→GREEN→REFACTOR (dep: 2.1):** add `AssetsScreen.tsx` for in-memory/FormData staging, previews, limits and revocation; extend `ReviewScreen.tsx` with a read-only snapshot.
- [x] 2.3 **RED→GREEN→REFACTOR (dep: 2.2):** update `WizardShell.tsx` labels/success transition, preserve routing/safeguards, and test re-entry plus zero assets.
- **Gate PR2:** `pnpm test`, `pnpm tsc --noEmit`, `pnpm lint`. ✓ Gate: 918 unit tests pass; tsc clean; lint 0 errors 10 warnings (pre-existing + React Compiler incompatible library + next/img); build success; NavigationGraph intact (routeSteps via wizardRouteSteps linear-append); Review read-only snapshot with brief/assets; zero assets re-entry covered.

## Phase 3: Server, Storage, and Database

- [x] 3.1 **RED→GREEN→REFACTOR (dep: 1.1):** extend `src/lib/storage/project-assets.ts` and `src/lib/validation/project.ts` with count, generated-prefix, MIME/name and containment; unit-test traversal, boundaries and cleanup.
- [x] 3.2 **RED→GREEN→REFACTOR (dep: 1.1, 3.1):** create `src/lib/actions/create-client-project.ts` for FormData, guards, server re-resolution, V2 validation and separated RPC mapping; test validation-before-effects/idempotency.
- [x] 3.3 **RED→GREEN→REFACTOR (dep: 3.1–3.2):** add `supabase/migrations/*client_onboarding.sql` for idempotency, transaction, grants and deny-by-default RLS; integration-test atomicity and auth matrix.
- [x] 3.4 **RED→GREEN→REFACTOR (dep: 2.3, 3.3):** wire final review to the action without changing `createProjectDraft` or invitation paths; test upload rollback and prefix ownership.
- **Gate PR3:** `pnpm test:integration`; run advisors/security review before merge. ✓ Gate: 943 unit tests pass; tsc clean; lint 0 errors 10 warnings; build success; 124 integration tests pass (incl. 3 client-onboarding RPC auth/atomicity); storage bucket project-assets stays private, RPC service_role only.

## Phase 4: Integration, Regression, and Documentation

- [x] 4.1 **RED→GREEN→REFACTOR (dep: 2.3, 3.4):** add Playwright coverage in `e2e/client-onboarding.spec.ts` (journey zero-assets, back-nav preservation, review snapshot, stale-brief fail-closed, idempotency, 404) and linear-append update to `e2e/create-project-draft.spec.ts` + `e2e/helpers/wizard.ts` (Information → Brief → Assets → Review); helper fixes phone empty→null for customers_phone_check.
- [x] 4.2 **RED→GREEN→REFACTOR (dep: 3.4):** verify admin V2/legacy-empty rendering without publication changes; add `tests/integration/client-onboarding-admin.test.ts` regressions for workspace/collaboration RLS (anon/plain denied, service/admin allowed, `form_answers`≠`project_briefs.content`, `project-assets` private, `events/{id}/...` unchanged) + phone empty→null fix in `create-client-project.ts`.
- [x] 4.3 **RED→GREEN→REFACTOR (dep: 4.1–4.2):** reconcile ADR-0010 (Proposed→Accepted + accepted date), `features/projects/README.md` (072 scope, public journey, testing notes), spec deltas ready for archive; gates `pnpm test` `pnpm tsc --noEmit` `pnpm lint` `pnpm build` `pnpm test:integration` `pnpm test:e2e` green (e2e 27 passed, 3 skipped pre-existing publication/correction with TODO).
- **Gate PR4:** `pnpm test` 943, `pnpm test:integration` 127 (18 suites), `pnpm tsc --noEmit` clean, `pnpm lint` 0 errors 10 warnings, `pnpm build` success, `pnpm test:e2e` 27 passed 3 skipped (client-onboarding 5/5, create-project-draft 3/3 linear-append), diff confirms no `events/{eventId}/...` change, existing RLS/policies preserved, `projects/{id}/assets/` containment enforced. ✓
