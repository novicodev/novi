# Apply Progress: event-onboarding-branching

## Mode and Boundary
- Mode: Strict TDD (`strict_tdd: true`, runner `pnpm test`).
- Delivery: stacked-to-main, ask-always resolved by user for PR 3; no push/PR.
- Branch: `feat/event-onboarding-branching-foundation` (continuation over PR 1 and PR 2).
- Work unit: PR 3 Server / Admin Trust Boundary (tasks 3.1–3.4).
- Boundary: server-side route/version re-resolution, stale/unreachable answer rejection and canonicalization, admin correction filtering, and verification of existing RPC v2 security/atomicity. No migration or unrelated working-tree changes.
- Estimated review impact: approximately 280 changed lines in the focused slice (tests, implementation, and task/progress artifact); under the 400-line review budget when unrelated pre-existing changes are excluded.

## Completed Tasks
- [x] 1.1 RED: added DAG fixtures and contract tests for valid/linear graphs, closed predicates, cycles, dangling edges, duplicate priorities, dead ends, unreachable review, route selection, and cleanup.
- [x] 1.2 GREEN: added graph vocabulary and pure deterministic `validateNavigationGraph`, `evaluateRoute`, `sanitizeReachableAnswers`, and `clearAbandonedAnswers`.
- [x] 1.3 REFACTOR: preserved optional graph through definition merges and capability filtering; added resolved-definition helper, reachable schema builder, and optional reachable-field filtering before transforms.
- [x] 1.4 verification/commit: `c0b440f` (`feat(onboarding): add versioned branching evaluator`); full unit suite, tsc, lint, and diff checks passed.
- [x] 2.1 RED: added tests for resolved branch-to-section mapping/rejoin, draft namespace and invalid/legacy fallback, store history/stale cleanup/route-claim ignorance, and milestone ARIA semantics.
- [x] 2.2 GREEN: added `evaluateWizardRoute`, `routeSectionIds`, defensive `restoreDraft`, route/history/discard metadata, answer sanitization, and atomic debounced best-effort draft checkpointing.
- [x] 2.3 GREEN: wired resolved route navigation into `WizardShell`, preserved conceptual labels/anchors, added milestones and discard status, focus/ARIA heading behavior, and review filtering by reachable field IDs.
- [x] 2.4 REFACTOR/VERIFY: expanded `e2e/create-project-draft.spec.ts`; committed as `5182a39` (`feat(onboarding): navigate resolved branches`).
- [x] 3.1 RED: added server-boundary tests for stale branch data, ignored active-path claims, additive definition metadata, version/id mismatch, legacy draft compatibility, derived admin output, and existing RPC/RLS invariants.
- [x] 3.2 GREEN: added `resolveServerOnboardingAnswers`, which validates trusted graph versions/IDs, evaluates from `start`, rejects known unreachable answers, and sanitizes the canonical tree before transforms/RPC; wired it into public submit and admin correction.
- [x] 3.3 GREEN/REFACTOR: preserved canonical `form_answers`, transform-only `invitation_config`, atomic admin update, existing SECURITY INVOKER/grants, and no new migration; fixed filtered definitions to retain graph metadata.
- [x] 3.4 verification: unit, integration, E2E, typecheck, lint, diff checks, and build executed; E2E had one flaky retry that passed.
- [x] 4.1 RED/GREEN/REFACTOR: added a regression proving supersede filtering preserves graph metadata, then retained `def.graph` in the returned definition.
- [x] 4.2 RED/GREEN/REFACTOR: registered the versioned boda large/intimate graph, added branch-specific sections, routed the wizard through arbitrary resolved section ids, and added intimate submit, abandoned-answer rejection, and decisive-answer cleanup/review coverage. Unit covers both choices; integration covers the real action/RPC boundary; E2E covers both routes and the change flow.
- [x] 4.3 investigation: reproduced `published-isolation.spec.ts:43` as a toast race (`Guardado ✓` observed as empty or stale `¡Publicado ✓!`); the failure is in the existing editor toast timing and is not caused by this onboarding implementation, so no unrelated stabilization change was made.

## TDD Cycle Evidence
| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|------|-----------|-------|------------|-----|-------|-------------|----------|
| 1.1 | `src/lib/onboarding/graph.test.ts` | Unit | N/A (new) | ✅ Written | ✅ Passed | ✅ Valid/unsafe, branch/linear, cleanup and invalid graph cases | ✅ Cycle detection generalized; green |
| 1.2 | `src/lib/onboarding/graph.test.ts` | Unit | N/A (new) | ✅ Written before implementation | ✅ Passed | ✅ Predicate, fallback, invalid graph, cleanup | ✅ Pure bounded helpers; green |
| 1.3 | onboarding compatibility tests | Unit | ✅ 656/656 | ✅ Tests before compatibility changes | ✅ 664/664 | ✅ Graph propagation, reachable schema, transform filtering | ✅ Existing callers preserved |
| 1.4 | onboarding suite | Unit | ✅ 656/656 | ✅ Written (verification contract) | ✅ 664/664 | ✅ Focused + full suite | ✅ lint/typecheck clean |
| 2.1 | `wizard.test.ts`, `wizardStore.test.ts`, `wizard-screens.test.tsx` | Unit/SSR | ✅ 664/664 | ✅ 5 expectations failed before implementation | ✅ 669/669 | ✅ Branch/rejoin, old/invalid draft, stale cleanup, ARIA | ✅ Focused suites green |
| 2.2 | same wizard suites | Unit | ✅ 664/664 | ✅ Store/helper tests failed before implementation | ✅ 669/669 | ✅ Non-empty branch and legacy fallback | ✅ No client path authority |
| 2.3 | `wizard-screens.test.tsx` | SSR | ✅ 664/664 | ✅ Milestone test failed first | ✅ 669/669 | ✅ Existing labels + current milestone | ✅ Semantic discard/focus behavior |
| 2.4 | `e2e/create-project-draft.spec.ts` | E2E | ✅ Relevant baseline | ✅ Assertions added before verification | ✅ 23/23 | ✅ Existing flow + fallback anchors | ✅ No animation dependency |
| 3.1 | `correction.test.ts`, `project.test.ts`, `events.test.ts` | Unit | ✅ 69/69 | ✅ Missing resolver tests failed first | ✅ 77/77 | ✅ stale branch, valid route, legacy metadata, id/version and tampered path | ✅ Assertions cover outputs and no RPC metadata |
| 3.2 | same unit suites | Unit | ✅ 69/69 | ✅ Resolver referenced before implementation | ✅ 77/77 | ✅ Public submit + admin correction paths | ✅ Pure resolver reused by both boundaries |
| 3.3 | `tests/integration/event-onboarding.test.ts` + admin tests | Integration/SSR | ✅ 669/669 | ✅ Existing security contract retained | ✅ 66 integration tests | ✅ canonical projection, atomic update, RLS, invoker/grants | ✅ No migration added |
| 3.4 | full verification commands | Unit/Integration/E2E | ✅ 669/669 | ✅ Written (verification contract) | ✅ 677 unit, 66 integration, 22 passed + 1 flaky retry E2E | ✅ all requested layers | ✅ lint/typecheck/diff/build clean; lint has 2 pre-existing warnings |
| 4.1 | `src/lib/onboarding/filter.test.ts` | Unit | ✅ 19/19 | ✅ Written; failed before fix | ✅ 20/20 | ✅ graph + replaces and no-replaces paths | ✅ minimal graph-preserving return |
| 4.2 | `tests/integration/onboarding-branching.test.ts`, `e2e/create-project-draft.spec.ts` | Integration/E2E | ✅ 680 unit / 67 integration / 24 E2E | ✅ New action-boundary and decisive-change tests written first; E2E failed on missing discard notice | ✅ 680 unit / 69 integration / 25 E2E | ✅ intimate submit, tampered stale payload, decisive change, visible discard, review route | ✅ test-only follow-up; no production change required |
| 4.3 | `e2e/published-isolation.spec.ts` | E2E | ✅ prior flaky reproduction | ✅ Written (investigation assertion) | ✅ passes on retry; primary remains flaky | ➖ Not applicable: unrelated toast race | ✅ documented, no unrelated code change |

## Verification
- `pnpm test`: 72 files, 680 tests passed.
- `pnpm test:integration`: 11 files, 69 tests passed.
- `pnpm test:e2e`: 25 tests passed, including the intimate branch and decisive-answer change scenario.
- `pnpm tsc --noEmit`: passed.
- `pnpm lint`: passed with 2 pre-existing integration unused-variable warnings; one parallel invocation raced with Playwright cleanup and reported missing `test-results`, standalone rerun passed.
- `git diff --check`: passed.
- `pnpm build`: passed (Next.js production build).

## Files Changed in PR 3
- `src/lib/onboarding/filter.ts`
- `src/lib/onboarding/correction.ts`
- `src/lib/onboarding/correction.test.ts`
- `src/lib/validation/project.ts`
- `src/lib/validation/project.test.ts`
- `src/lib/actions/events.ts`
- `src/lib/actions/events.test.ts`
- `src/lib/onboarding/registry.ts`
- `src/lib/onboarding/registry.test.ts`
- `src/lib/onboarding/filter.test.ts`
- `src/lib/onboarding/wizard.test.ts`
- `src/app/request/wizard/SectionScreen.tsx`
- `src/app/request/wizard/WizardShell.tsx`
- `tests/integration/onboarding-branching.test.ts`
- `e2e/create-project-draft.spec.ts`
- `e2e/helpers/wizard.ts`
- `openspec/changes/event-onboarding-branching/tasks.md`
- `openspec/changes/event-onboarding-branching/apply-progress.md`

## Remaining Tasks
- None for the focused VERIFY correction slice; ready for SDD verify.

## Issues / Risks
- Existing unrelated working-tree changes remain untouched and unstaged.
- `published-isolation.spec.ts:43` remains a known flaky first-run toast assertion; the observed stale/empty toast is outside onboarding branching and passed on retry.
- The registered boda graph intentionally classifies only the configured guest-count values `100/120/150/200` as large; other values use the deterministic intimate fallback.
- The published-isolation toast race was investigated only and remains outside this slice; the final full E2E run passed it.
