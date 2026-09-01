# Tasks: Project Brief and Internal Collaboration

## Review Workload Forecast

| Field | Value |
|---|---|
| Estimated changed lines | 900-1,300; 180-330/slice |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | PR1 foundation; PR2 workspace; PR3 collaboration; PR4 UI/docs |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Boundary / rollback |
|---|---|---|
| PR1 | Schema/RLS, definition, create | Additive; drop unused new objects |
| PR2 | Workspace/revisions/lifecycle | Disable routes/actions; publication untouched |
| PR3 | Collaboration records/assets | Disable actions/prefix; legacy paths untouched |
| PR4 | UI/compatibility/docs | Hide routes; no data rewrite |

## Phase 1: Foundation (PR1; no dependency)

- [x] 1.1 RED/GREEN/REFACTOR: test and implement `src/lib/project-brief/definition.ts`: types, `ProjectBriefDefinition` versions, bounded content, errors, conflicts; separate from `EventFormDefinition`. Verify `pnpm test && pnpm tsc --noEmit`.
- [x] 1.2 RED: integration-test constraints, grants, anon/non-admin denial, activity immutability, atomic create failure; verify `pnpm test:integration`.
- [x] 1.3 GREEN: add imperative migration in `supabase/migrations/` for five tables, status constraint, grants/RLS, contained Storage policies.
- [x] 1.4 RED/GREEN: test and implement `src/lib/actions/create-project.ts`: one transaction for Project, Event `form_answers`, ProjectBrief `content`, creation activity; no invitation/request mirroring.

## Slice 1 Apply Status (finalized 2026-09-01)

Slice 1 (PR1 foundation) is **complete and verified**. Evidence:

- **Unit (focused, changed action)**: `src/lib/actions/create-project.test.ts` + `create-project-recovery.test.ts` → 40/40 pass (incl. new test asserting `createProjectWithBrief` returns `data.projectId = rpcData.project_id`, not the whole RPC payload — audit-3 suggestion fixed).
- **Type check**: `npx tsc --noEmit` → exit 0.
- **Migration (1.3)**: `supabase db reset` applies cleanly after fixing a latent bug in migration `20260831000001` — the RPC signature had defaulted params (`p_form_answers`, `p_brief_content`) before non-defaulted ones (`p_brief_title`, `p_brief_summary`, `p_definition_id`, `p_definition_version`), which PostgreSQL rejects with `SQLSTATE 42P13`; reordered so only optional params carry defaults and updated the matching grant/revoke/rollback arg-type lists. This would have broken CI on any fresh sync.
- **Integration (1.2)**: `pnpm test:integration` → **96/96 pass (13 files), 0 skipped** on two consecutive runs after `supabase db reset` + `pnpm seed:admin`. First run after the reset showed 4 transient failures in `create-project-with-brief-rpc.test.ts` (`Cannot coerce the result to a single JSON object` in `fixtureRefs`) + 23 conditional skips — a PostgREST schema-cache reload race on the freshly reset stack; both subsequent runs were clean, so this is environmental, not a code defect.
- **Recovery items (audit-2 CRITICALs, audit-3 verified)**: atomic optimistic concurrency with affected-row verification, admin gate at entry of all four actions (service-role client never created on gate failure), stored definition read on update, bounded activity metadata, asset path containment — all still covered by the passing focused unit tests above.
- **Known non-issues**: `next-env.d.ts` carries a pre-existing modified diff (`.next/types/` → `.next/dev/types/`) unrelated to this change and MUST NOT be staged. No commit/PR created in this batch (delivery strategy ask-always; commit/PR pending orchestrator decision).

## Phase 2: Workspace/Lifecycle (PR2; depends PR1)

- [x] 2.1 RED/GREEN: implement/test `src/lib/project-workspace/lifecycle.ts` for `draft -> ready -> in_progress -> review -> approved`, actors, invalid/backward rules, and no `published`.
- [x] 2.2 RED/GREEN: implement/test `src/lib/actions/project-brief.ts` with pre-fetch admin gate, definition validation, revision, empty state, and no mirroring.
- [x] 2.3 RED/GREEN: implement/test workspace indicators for independent project/event-publication status, including divergence.
- [x] 2.4 Add `src/app/(admin)/admin/projects/` create/workspace routes and loading/error/empty states; verify `pnpm lint && pnpm tsc --noEmit`.

## Slice 2 Apply Status (finalized 2026-09-01)

Slice 2 (PR2 workspace/lifecycle) is **complete and verified**. Evidence:

- **Unit (focused)**: `lifecycle.test.ts` (21) + `indicators.test.ts` (8) + `project-brief.test.ts` (18) → 47/47 pass; full suite `pnpm test` → 790/790 pass (78 files).
- **Type check**: `pnpm tsc --noEmit` → exit 0. **Lint**: `pnpm lint` → 0 errors (5 pre-existing warnings, none from this slice).
- **Integration**: `pnpm test:integration` → 96/96 pass (13 files), 0 skipped, single clean run (no PostgREST cache flake).
- **Behavior**: lifecycle is forward-adjacent only and rejects `published` (spec: Independent Project Lifecycle); `getProjectWorkspace` runs the pre-fetch admin gate, returns the empty brief state, and never writes event/invitation columns (no mirroring); `transitionProjectStatus` is atomic (status-guard + affected-row verification) and actor-attributed. Indicators surface `approved + unpublished` and `in_progress + published` as valid diverged combinations and render legacy `published` project rows as-is.
- **Admin gate**: extracted to `src/lib/auth/admin-gate.ts` (shared by create-project.ts and project-brief.ts); recovery approval tests (40/40) still pass.
- **Deferred to Phase 4 (tracking)**: the `projects.status` DB constraint correction (removing `published` from the CHECK) — NOT in Phase 2 scope (tasks.md assigns it to Phase 4.1 regression "no published project status"); legacy public resolution and legacy `published` rows are preserved. Slice 1 note (apply-progress #1172) already tracked this; keep it open until Phase 4.
- **Slice 2 recovery (audit-4, 2026-09-01)**: the PR2 WARNING-fix batch (atomic status transition + diverged banner) is now **migration-strategy clean** and committed as `45fa979` `feat(project-brief): make status transition atomic via RPC` (branch `feat/project-brief-collaboration-workspace`, not pushed, no PR — ask-always). The RPC `transition_project_status` moved OUT of amended migration `20260831000001` (reverted to PR1 state) into NEW migration `supabase/migrations/20260901000000_transition_project_status.sql` so any env that already applied PR1's version gets the RPC on `db push`. Integration test header updated to the new migration. Verified: `supabase db reset` clean (both migrations apply in order); `pnpm test:integration` 105/105 (first run hit the known transient PostgREST schema-cache reload race after reset, re-run clean); focused unit 30/30; `npx tsc --noEmit` exit 0; eslint on all 6 changed files 0 errors. Migration drift resolved; PR2 ready.
- **Not implemented (Phase 3/4 scope, per instructions)**: tasks/activity/assets/implementations UI, navigation rollout (4.3), ADR/README docs (4.2). No commit/PR pushed — local work-unit commits only (ask-always delivery).

## Phase 3: Collaboration (PR3; depends PR2)

- [ ] 3.1 RED/GREEN: implement/test `src/lib/actions/project-tasks.ts` bounded tasks, informational reassignment/unassigned rendering, and change activity.
- [ ] 3.2 RED/GREEN: implement/test `src/lib/actions/project-activity.ts` bounded append-only log and denied update/delete.
- [ ] 3.3 RED/GREEN: implement/test `src/lib/storage/project-assets.ts`/actions for containment, MIME/size, no partial object/row; preserve `events/{eventId}/...`.
- [ ] 3.4 RED/GREEN: implement/test `src/lib/actions/project-implementations.ts` for `astro|novi`, refs, actor/time, no publication/auth behavior.
- [ ] 3.5 Add separate task/activity/asset/metadata sections; verify `pnpm test && pnpm test:integration && pnpm lint && pnpm tsc --noEmit`.

## Build-gate fix (2026-09-01)

PRs #67/#68/#69 failed the Vercel/Turbopack production build: `src/lib/actions/create-project.ts` (`"use server"`) exported synchronous helpers (`validateBriefForCreate`, `validateBriefForUpdate`, `buildActivityMetadata`, `validateAssetPath`), which Next.js 16 forbids — a `"use server"` file may only export async functions. The local gates (tsc/tests/lint) never ran `pnpm build`, so this was only caught by CI (incident `sdd/novi-project-brief-collaboration/incidents`).

- **Fix**: moved the four pure helpers + constants (`FORBIDDEN_METADATA_KEYS`, `MAX_METADATA_BYTES`) to a new module WITHOUT the directive, `src/lib/project-brief/action-helpers.ts`. `create-project.ts` and its unit/recovery tests import from there; the slice-3 consumers (`project-tasks.ts`, `project-activity.ts`, `project-assets.ts`) import from the new module on the collaboration branch. No `"use server"` file re-exports sync functions.
- **Lesson**: `pnpm build` is a mandatory gate before opening Next.js PRs — the `"use server"` export rule is build-time, invisible to tsc/lint. Phase 4.3's final gate already includes it; it must also run per slice, not only at the end.
- **Verification**: `pnpm build` exit 0 on slice1 and on collaboration (final branch); `pnpm test` 743/743 (slice1) and 848/848 (collaboration); `pnpm tsc --noEmit` exit 0; `pnpm lint` 0 errors (5 pre-existing warnings).

## Phase 4: Compatibility/Docs/Release (PR4; depends PR3)

- [ ] 4.1 Add `tests/integration/` and `tests/e2e/` regressions for empty answers, null-project events, invitation draft/correction/publication, request isolation, RLS denial, and no published project status; verify `pnpm test:integration && pnpm test:e2e`.
- [ ] 4.2 Create ADR `docs/adr/0009-project-brief-and-internal-collaboration.md`, `features/projects/README.md`, targeted specs, and root README; document canonical separation, Astro metadata, RLS, lifecycle.
- [ ] 4.3 Per slice run `pnpm test`; final run `pnpm test && pnpm test:integration && pnpm test:e2e && pnpm lint && pnpm tsc --noEmit && pnpm build`. Roll out navigation after migration; roll back routes/actions before tables/policies/storage.

## Apply Gate

Before apply, decide: brief field catalog/version; content and asset MIME/byte limits; backward transitions from `approved`; implementation metadata visibility in PR4. Do not add generic handoffs, request conversion, public collaboration, or publication coupling.
