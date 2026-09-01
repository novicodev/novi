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

- [x] 3.1 RED/GREEN: implement/test `src/lib/actions/project-tasks.ts` bounded tasks, informational reassignment/unassigned rendering, and change activity.
- [x] 3.2 RED/GREEN: implement/test `src/lib/actions/project-activity.ts` bounded append-only log and denied update/delete.
- [x] 3.3 RED/GREEN: implement/test `src/lib/storage/project-assets.ts`/actions for containment, MIME/size, no partial object/row; preserve `events/{eventId}/...`.
- [x] 3.4 RED/GREEN: implement/test `src/lib/actions/project-implementations.ts` for `astro|novi`, refs, actor/time, no publication/auth behavior.
- [x] 3.5 Add separate task/activity/asset/metadata sections; verify `pnpm test && pnpm test:integration && pnpm lint && pnpm tsc --noEmit`.

## Slice 3 Apply Status (finalized 2026-09-01)

Slice 3 (PR3 collaboration) is **complete and verified** (timed-out audit-5 batch recovered and finished). Evidence:

- **Unit (focused)**: project-tasks (15) + project-activity (9) + project-assets actions (10) + storage-assets (9) + project-implementations (11) → **54/54** pass. Full suite `pnpm test` → **848/848 pass (83 files)** — the audit-5 baseline was 837/848 with the 11 implementations failures; those are now green.
- **Type check**: `pnpm tsc --noEmit` → exit 0. Audit-5's 16 errors fixed: 3× TS2322 in project-tasks.ts (appendTaskActivity now returns a discriminated union `{ok:true} | {ok:false;error:string}`), 2× TS2551 in project-activity.test.ts (type-safe `"updateProjectActivity" in mod` absence assertions), 11× TS2307 resolved by implementing the module.
- **Lint**: `pnpm lint` → 0 errors (5 pre-existing warnings, none from this slice; the unused `buffer` in project-assets.test.ts was dropped).
- **Integration**: `pnpm test:integration` → **105/105 pass (14 files), single clean run** against the live local stack (127.0.0.1:55321).
- **Behavior (3.4)**: `project-implementations.ts` mirrors project-tasks structure — pre-fetch admin gate on all 3 actions (service-role client never created on gate failure), `CreateImplementationSchema` validates kind `astro|novi` only, optional route/deployment refs default to null, actor from gate, delete scoped to project. **No publication behavior**: only kind + refs are stored; event status, invitation publication, and public routing are untouched.
- **UI (3.5)**: added Tareas / Actividad / Archivos / Implementación sections under the existing `admin/projects/[id]` workspace (no new routes). Tasks: list/create, filter by status and assignee, status transitions (mark complete = `done`) and delete. Activity: append-only read-only feed (newest first) with empty state. Assets: list/upload/delete with server-side MIME/size validation and project-path containment; upload status surfaced. Implementations: list/create/delete descriptive astro/novi metadata. Each section renders a per-section error state on list-action failure (never a page crash) and an empty state when there is no data. Declarative admin-only style matching the workspace.
- **Scope notes**: "filter by type" maps to the real task fields (status + assignee — `project_tasks` has no `type` column, and comments are a spec non-goal; task activity surfaces in the append-only feed). "mark review" is not a task status (task statuses are pending/in_progress/done/cancelled; review is a project lifecycle state).
- **Commits (local only, NOT pushed, no PR — ask-always)**: `b1d452c` (collaboration modules), `26185fe` (implementations module), `fa03454` (UI sections). `next-env.d.ts` never staged (verified unstaged after commits).
- **Not implemented (Phase 4 scope, per instructions)**: navigation rollout (4.3), ADR/README docs (4.2), `projects.status` CHECK correction (4.1). Existing event onboarding, form_answers, invitation_config, and invitation-assets storage untouched.

## Build-gate fix (2026-09-01)

PRs #67/#68/#69 failed the Vercel/Turbopack production build: `src/lib/actions/create-project.ts` (`"use server"`) exported synchronous helpers (`validateBriefForCreate`, `validateBriefForUpdate`, `buildActivityMetadata`, `validateAssetPath`), which Next.js 16 forbids — a `"use server"` file may only export async functions. The local gates (tsc/tests/lint) never ran `pnpm build`, so this was only caught by CI (incident `sdd/novi-project-brief-collaboration/incidents`).

- **Fix**: moved the four pure helpers + constants (`FORBIDDEN_METADATA_KEYS`, `MAX_METADATA_BYTES`) to a new module WITHOUT the directive, `src/lib/project-brief/action-helpers.ts`. `create-project.ts` and its unit/recovery tests import from there; the slice-3 consumers (`project-tasks.ts`, `project-activity.ts`, `project-assets.ts`) import from the new module on the collaboration branch. No `"use server"` file re-exports sync functions.
- **Lesson**: `pnpm build` is a mandatory gate before opening Next.js PRs — the `"use server"` export rule is build-time, invisible to tsc/lint. Phase 4.3's final gate already includes it; it must also run per slice, not only at the end.
- **Verification**: `pnpm build` exit 0 on slice1 and on collaboration (final branch); `pnpm test` 743/743 (slice1) and 848/848 (collaboration); `pnpm tsc --noEmit` exit 0; `pnpm lint` 0 errors (5 pre-existing warnings).

## Zod-schema build-gate fix (2026-09-01)

The prior sync-helper fix was merged forward, but `pnpm build` still failed: Next.js 16 forbids a `"use server"` file from exporting NON-ASYNC VALUES (objects). The Zod schema constants were the culprits.

- **Fix**: moved the runtime schema constants to ONE new module WITHOUT the directive, `src/lib/project-brief/schemas.ts`: `CreateBriefSchema`, `BriefUpdatePayloadSchema`, `CreateProjectWithBriefSchema` (from `create-project.ts`), `ProjectStatusTransitionSchema` (from `project-brief.ts`), `CreateProjectTaskSchema`, `UpdateProjectTaskSchema` (from `project-tasks.ts`), `CreateImplementationSchema` (from `project-implementations.ts`). Each action file keeps its `export type ... = z.infer<...>` aliases (type-only, erased at build) and imports the schema const from `schemas.ts`. The action/test imports were updated (tests that dynamically imported schemas from the action modules now import from `@/lib/project-brief/schemas`).
- **Also fixed on workspace**: the workspace `project-brief.ts` re-exported `createProjectBrief`/`updateProjectBrief` via `export { ... } from "./create-project"` — Next.js 16 rejects a server-action file re-exporting from another server-action module (static-analysis failure surfaced only by the build gate, which was previously missing for the workspace branch). Removed the re-export; `BriefEditForm.tsx` now imports `updateProjectBrief` from `@/lib/actions/create-project` directly (matching the collaboration branch).
- **Grep evidence**: no `"use server"` file exports a non-async value — all `src/lib/actions/*.ts` export only `async function`s + types; the only files exporting non-async values (`action-helpers.ts`, `schemas.ts`) carry NO `"use server"` directive.
- **Propagation**: committed per branch and merged forward — `2e8affc` on slice1 (create-project.ts + schemas.ts + create-project.test.ts), merge into workspace + `26d9d6c` (project-brief.ts + test + BriefEditForm.tsx), merge into collaboration + `5f97f5f` (project-tasks.ts + test + project-implementations.ts + test). Pushed all three to origin (CI re-runs on PRs #67/#68/#69).
- **Verification (final branch collaboration)**: `pnpm build` exit 0; `pnpm test` 848/848 (83 files); `pnpm tsc --noEmit` exit 0; `pnpm lint` exit 0 (0 errors, 7 warnings — 2 new benign type-only-const warnings); `pnpm test:integration` 105/105 (14 files), single clean run (no PostgREST cache flake).

## Phase 4: Compatibility/Docs/Release (PR4; depends PR3)

- [x] 4.1 Add `tests/integration/` and `tests/e2e/` regressions for empty answers, null-project events, invitation draft/correction/publication, request isolation, RLS denial, and no published project status; verify `pnpm test:integration && pnpm test:e2e`. — **COMPLETE (all steps)**: integration half (`projects-status-check` + `mutate-project-task-rpc`, 121/121) + **public-view correction** (migration `20260902000003_event_owned_publication.sql`: `published_invitations` project branch now resolves via `e.status='published'` — event-owned publication, ADR-0009 — and the `projects anon published read` policy exposes the minimal row only when a published event exists; CHAR-002 preserved: published_config only, no draft exposure, legacy UNION ALL branch unchanged). e2e half green: `pnpm test:e2e` 25/25 (Playwright chromium installed) — `slug-routing.spec.ts` `publishProject` publishes via the EVENT status only (no `projects.status='published'` write). Full gates: build 0, unit 860/860, tsc 0, lint 0 errors, integration 121/121.
- [x] 4.2 Create ADR `docs/adr/0009-project-brief-collaboration.md`, `features/projects/README.md`, targeted specs, and root README; document canonical separation, Astro metadata, RLS, lifecycle. — **Step 2 done (docs)**: ADR-0009 + `features/projects/README.md` created; root `README.md` updated (core-decision bullet, admin route inventory, documentation index) per doc-review's conditional note now that routes/data model are stable. Targeted spec cross-refs (`commercial-hierarchy`, `event-management`, `invitation-editor`, `service-request-intake`) are the sdd-archive delta-consolidation step, not this run.
- [x] 4.3 Per slice run `pnpm test`; final run `pnpm test && pnpm test:integration && pnpm test:e2e && pnpm lint && pnpm tsc --noEmit && pnpm build`. Roll out navigation after migration; roll back routes/actions before tables/policies/storage. — **Step 2 done**: nav link `/admin/projects` added to `src/app/(admin)/admin/layout.tsx` (alongside Eventos/Solicitudes). Final gate fresh runs: `pnpm build` exit 0, `pnpm test` 860/860, `pnpm tsc --noEmit` exit 0, `pnpm lint` 0 errors, `pnpm test:integration` 121/121 — all green; `pnpm test:e2e` skipped (local Playwright browsers not installed).

## Phase 4 Apply Status — Step 1 (finalized 2026-09-01)

Phase 4 Step 1 (constraint correction + atomic task RPC + warning fixes) is **committed and verified** (local commits only, NOT pushed, no PR — ask-always; stacked-to-main, PR4 targets PR3's branch). Evidence:

- **Commits** (branch `feat/project-brief-collaboration-collaboration`): `bacd614` `feat(project-brief): enforce no-published project status constraint`; `47c19f4` `feat(project-brief): atomic task mutations via RPC`; `b95f956` `fix(project-brief): close assignee and filename warnings`. `next-env.d.ts` never staged (verified clean after `pnpm build`).
- **Migration apply (live local stack 127.0.0.1:55321)**: `supabase db push --local` applied `20260902000000` + `20260902000002` (dry-run confirmed exactly these two; `schema_migrations` now tops at 20260902000002). Live-verified: `projects_status_check` admits ONLY draft/ready/in_progress/review/approved, `convalidated=f` (NOT VALID — legacy rows preserved, zero DML); INSERT `status='published'` → check violation, valid `draft` insert OK; `mutate_project_task` present as SECURITY INVOKER with `search_path=public`, EXECUTE granted only to `service_role`/`authenticated` (owner postgres; anon revoked); psql smoke of create/update/delete writes the task AND its `task_created`/`task_updated`/`task_deleted` activity row atomically with the passed actor.
- **Gates (final state, fresh runs)**: `pnpm build` exit 0; `pnpm test` 860/860 (84 files); `pnpm tsc --noEmit` exit 0; `pnpm lint` 0 errors (7 warnings: 5 pre-existing + 2 benign type-only-const); `pnpm test:integration` 121/121 (16 files), single clean run (no PostgREST cache flake).
- **Integration regressions (4.1 integration half)**: new `tests/integration/mutate-project-task-rpc.test.ts` (create/update/delete atomicity, actor fallback, anon/plain fail-closed, P0001 message mapping — mirrors `transition-project-status-rpc.test.ts`) and `tests/integration/projects-status-check.test.ts` (published INSERT/UPDATE rejected, legacy preservation proven at SQL level: constraint NOT VALID + definition admits only the 5 states). Pre-existing legacy suites updated for the corrected constraint: `commercial-private.test.ts` WU-2 and `event-onboarding.test.ts` WU-1 seed an approved project + published EVENT (event-owned publication) and assert the project-linked `published_invitations` branch is legacy-only (fail-closed — new projects never resolve publicly) while legacy events (`project_id IS NULL`) still resolve and the view still projects ONLY `published_config`.
- **Compatibility note (design: "preserving legacy public resolution")**: new projects can never be `published` (DB-enforced, fail-closed on INSERT/UPDATE); their published events no longer resolve through the project-linked `published_invitations` branch — that branch is legacy-only. Legacy published projects/events keep resolving (NOT VALID no-scan + untouched view). This is the documented consequence of "publication is event-owned"; an event-owned public-resolution path for NEW project-linked rows is out of scope for this change and should be tracked separately.
- **Remains for Step 2**: 4.1 e2e regressions + `pnpm test:e2e`; 4.2 ADR-0009 + `features/projects/README.md` + targeted spec cross-refs + root README; 4.3 navigation rollout + final gate.

## Phase 4 Apply Status — Step 2 (finalized 2026-09-01)

Phase 4 Step 2 (docs + nav + final gate) is **complete** (local commits only, NOT pushed, no PR — ask-always; stacked-to-main, PR4 targets PR3's branch). Evidence:

- **Docs (4.2)**: created `docs/adr/0009-project-brief-collaboration.md` (repo ADR format, matching 0007/0008: Status/Date/Context/Decision/Why/Consequences/Alternatives/Related) covering: separate `project_briefs` (one current row per project, `definition_id`/`definition_version` = schema identity, `revision` = OCC), independent Project lifecycle (`draft→ready→in_progress→review→approved`; no `published` project state, `NOT VALID` CHECK) vs Event/Invitation publication, `project_invitation_implementations` `astro|novi` Astro-neutral, admin-only (no memberships/RBAC in MVP), minimal append-only activity, project-scoped assets, no generic handoffs, `EventFormDefinition`/`form_answers`/`invitation_config` preserved. Created `features/projects/README.md` (doc-review document map: capabilities, security boundary, architecture, server actions, assignee rendering MVP interpretation, routing, storage, validation, testing) documenting the MVP assignee rendering (deleted/unavailable users render as stable short id — first 8 uuid chars — "Sin asignar" for null; no user catalog; full resolution deferred to a future requirement). Root `README.md` updated minimally per repo convention (doc-review said conditional once routes/data model stabilize): core-decision bullet linking ADR-0009, admin route inventory line for `/admin/projects`, documentation-index entries for ADR-0009 + `features/projects/README.md`.
- **Nav (4.3)**: `src/app/(admin)/admin/layout.tsx` — added `<Link href="/admin/projects">Proyectos</Link>` alongside Eventos/Solicitudes, matching existing nav styling/structure. No other nav changes.
- **Final gate (fresh runs)**: `pnpm build` exit 0 (routes `/admin/projects`, `/admin/projects/new`, `/admin/projects/[id]` present); `pnpm test` 860/860 (84 files); `pnpm tsc --noEmit` exit 0; `pnpm lint` 0 errors (7 warnings: 5 pre-existing + 2 benign type-only-const); `pnpm test:integration` 121/121 (16 files), single clean run (no PostgREST cache flake). `pnpm test:e2e` SKIPPED — local prerequisite unavailable: Playwright browsers not installed (`~/.cache/ms-playwright/` absent; `pnpm exec playwright install --dry-run` confirms nothing installed). This is the same machine-state caveat as Step 1; the 4.1 e2e half remains pending that prerequisite.
- **Commits (work units)**: `docs(sdd): add ADR 0009 and projects feature README` + `feat(admin): link projects workspace in admin nav` (+ root README index). `next-env.d.ts` never staged (verified unstaged after commits).

## Phase 4 Apply Status — Step 3 (finalized 2026-09-01)

Phase 4 Step 3 (event-owned publication regression fix — the `projects.status` CHECK correction's public-surface counterpart) is **complete** (local commits only, NOT pushed, no PR — ask-always; stacked-to-main, PR4 targets PR3's branch). Evidence:

- **Root cause**: migration `20260902000000` removed `published` from `projects.status` CHECK (committed), but the PUBLIC surface still required `projects.status='published'` (`published_invitations` project branch + `projects anon published read` policy), so no NEW project could ever be published — the e2e suite failed (4 failed + 3 flaky).
- **Fix (migration `20260902000003_event_owned_publication.sql`)**: `published_invitations` project branch now joins projects→events→templates and filters `where e.status = 'published'` (EVENT-owned publication, ADR-0009) — still security_invoker, still projects ONLY `published_config` (never invitation_config/draft_config/form_answers), still grants anon/authenticated, legacy UNION ALL branch (project_id IS NULL, status='published') unchanged. The `projects anon published read` policy now exposes the minimal anon-readable row (id, slug, status, template_id — CHAR-002 column grant unchanged) only when the project has a published event: `using (exists (select 1 from public.events e where e.project_id = projects.id and e.status = 'published'))`. Rollback comment included (restores legacy view + policy).
- **Live verification (local stack 127.0.0.1:55321)**: `supabase db push --local` applied only `20260902000003`; schema_migrations tops at 20260902000003; view def + policy confirmed replaced via psql; REST anon probes: draft-event project → `[]` on projects AND view (fail-closed); after event publish → minimal project row (status='approved') + view row with `published_config` and NO `invitation_config`/`draft_config` leak; `select *` on projects still 42501 (column-level denial); legacy event (project_id null) still resolves with template_key + project_id null.
- **Fixtures aligned**: `e2e/slug-routing.spec.ts` `publishProject` dropped the `projects.update({status:'published'})` write — publishes via the EVENT only (event status + published_config snapshot); all other `status:'published'` occurrences in e2e specs (`admin-guests`, `public-invitation-token`, slug-routing legacy insert) are EVENT-level and unchanged. Integration tests `commercial-private.test.ts` (header, fixture comment, and the "published EVENT resolves publicly" test — flipped from legacy-only to event-owned, plus CHAR-002 leak assertions) and `event-onboarding.test.ts` (comments) updated to the event-owned semantics.
- **Gates (final state, fresh runs)**: `pnpm test:e2e` **25/25 pass (12 specs, exit 0)** — run 1 had 1 pre-existing flake (`create-edit-publish` editor-shell hydration, passed on retry), run 2 clean 25/25; `pnpm build` exit 0 (routes unchanged); `pnpm test` 860/860 (84 files); `pnpm tsc --noEmit` exit 0; `pnpm lint` 0 errors (7 warnings: 5 pre-existing + 2 benign type-only-const); `pnpm test:integration` 121/121 (16 files) two consecutive clean runs (no PostgREST cache flake).
- **Commits (work units)**: `6283897` `feat(project-brief): event-owned publication view and anon policy` (migration + integration tests), `e5914ec` `test(e2e): publish via event status` (slug-routing fixture). `next-env.d.ts` never staged (verified clean after commits).
- **Remains**: sdd-verify for PR4 + PR creation (ask-always — orchestrator decision); targeted spec cross-refs deferred to sdd-archive delta consolidation.

## Apply Gate

Before apply, decide: brief field catalog/version; content and asset MIME/byte limits; backward transitions from `approved`; implementation metadata visibility in PR4. Do not add generic handoffs, request conversion, public collaboration, or publication coupling.
