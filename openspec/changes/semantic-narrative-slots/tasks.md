# Implementation tasks — #213

- [x] Confirm no customer production publication under Shared Runtime; document external capability use and pre-freeze scope.
- [x] Add four closed named roles, bounded plain-text blocks and semantic transition targets.
- [x] Reject empty/orphaned blocks and old canonical invitation documents.
- [x] Map existing approved message to opening without inventing wording.
- [x] Project and omit invalid narrative slots atomically; preserve transitional renderer compatibility.
- [x] Add schema, compiler, projection, structural and browser regression tests.
- [x] Update canonical draft/public fixtures, ADR and OpenSpec atomically.
- [x] Run baseline gates, focused local lifecycle integration and publication E2E.

## Validation on 2026-10-05

- RED: focused Vitest run reproduced the signature-only section and absent-message compiler regression; new narrative tests failed before schema implementation.
- `pnpm lint`: passed, 0 errors; 13 existing warnings outside changed surfaces.
- `pnpm typecheck`: passed.
- `pnpm test`: passed, 158 files / 1,280 tests.
- `pnpm test:integration tests/integration/invitation-config-lifecycle.test.ts`: passed, 4 tests against the guarded local stack.
- `pnpm test:e2e e2e/shared-runtime-publication.spec.ts --workers=1 --retries=0`: passed, 1 complete browser journey. Its fresh `pnpm build` and `pnpm start` also passed with the injected local test environment.
- `pnpm exec eslint src/invitations/runtime/narrative.ts src/invitations/runtime/narrative.test.ts src/invitations/runtime/invitationConfigV1.ts e2e/shared-runtime-publication.spec.ts`: passed without warnings.
- `git diff --check`: passed.

The existing publication fixture initially failed the current commercial gate
before reaching runtime generation. It now supplies a converted request,
confirmed addon scope, agreed price and confirmed local deposit, and explicitly
asserts `onboarding_commercial_ready`. No production guard was changed.

Structural omission was checked across every layout. Browser preview and public
snapshot contain no `.shared-runtime__invitation` for unapproved copy. Responsive
checks passed at 390, 768 and 1440 px; mobile and desktop full-page screenshots
in `test-results/narrative-empty-390.png` and `test-results/narrative-empty-1440.png`
were visually inspected. The hero goes directly into the existing event section
without a standalone protagonist signature region. Existing CSS/composition and
technical footer decoration remain unchanged.

No production database, deployment, migration, CI run or public delivery is
claimed by these local validations. Old development documents require source
rebuild and fresh approval as described in ADR-0024.
