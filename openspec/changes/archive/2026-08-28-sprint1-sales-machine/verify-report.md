# Verify Report — sprint1-sales-machine (Sprint 1 — Sales/Production Machine)

**Change**: `sprint1-sales-machine` — package → form → project(draft) commercial machine
**Mode**: STRICT TDD (`strict_tdd: true`; runners: `pnpm test` hermetic, `pnpm test:integration` local stack 553xx, `pnpm test:e2e` Playwright :3100)
**Branch**: `feat/sprint1-sales-machine` — linear WU-1..WU-7 chain (8 commits: `0357e2f` WU-1, `f62d4cf` WU-2, `2d11773` WU-3, `36561ed` WU-4, `e299a53` WU-4 fix, `a4cd7c3` WU-5, `948c5f7` WU-6, `206644b` WU-7)
**Verified on**: branch HEAD `206644b`; local Supabase stack (`supabase_db_novi`, kong :55321) with all 11 Sprint-1 migrations applied
**Date**: 2026-08-28
**Verdict**: **VERIFIED WITH WARNINGS** (no code/migration defect; 1 CRITICAL process/artifact finding + 3 WARNING design-fidelity notes)

## Executive Summary

The Sprint-1 sales machine is implemented exactly as the resolved decisions require: new `customers/packages/templates/package_templates/orders/projects` tables, `events` evolved (project_id FK + celebration columns + `invitation_config`), `projects.slug` UNIQUE index as collision source of truth, `create_project_draft` RPC **SECURITY INVOKER** (verified `pg_proc.prosecdef = f` live) with atomic 4-row insert + slug-suffix retry, private-first RLS verified both by SQL inspection and by behavioral integration tests, dual-resolve `/[slug]` routing through the `published_invitations` view, and a working public form → Server Action → service-role RPC flow. All three gates green **exactly as predicted**: unit **470/470**, integration **54/54**, e2e **22/22**; `tsc --noEmit` 0; `pnpm lint` 0 errors (5 warnings, 2 introduced by this change).

Two findings need orchestrator attention before archive: (1) **no `apply-progress.md` exists** for this change (Strict-TDD protocol requires a TDD Cycle Evidence table — flagged CRITICAL as a process/artifact gap; all evidence is nevertheless recoverable and independently confirmed here), and (2) a minor design-fidelity drift in the idempotency safeguard (hash is computed and used as rate-limit fingerprint but has no dedup-on-retry semantics like `submitServiceRequest`).

## Completeness

| Metric | Value |
|--------|-------|
| Tasks total | 18 |
| Tasks complete (`[x]`) | 18 |
| Tasks incomplete | 0 |

All 18 WU tasks (WU1-1..WU7-3) marked `[x]` in `tasks.md`; each maps to a commit in the branch and to passing tests (verified below).

## Build & Tests Execution

**Build**: ✅ Passed (`next build` inside the e2e webServer; e2e suite ran against the prod build on :3100)

**Tests**:
```text
pnpm test             → Test Files 56 passed | Tests 470 passed (470)   ✅
pnpm test:integration → Test Files  9 passed | Tests  54 passed (54)    ✅
pnpm test:e2e         → 22 passed (21.8s)                                 ✅
npx tsc --noEmit      → exit 0 (no errors)                                ✅
pnpm lint             → 0 errors, 5 warnings (2 introduced by change)    ✅ (0 errors)
```

**Coverage**: ➖ Not available (`@vitest/coverage-v8` not installed per `openspec/config.yaml` → `coverage.available: false`). Reported per protocol as skipped, not a failure.

### Migration file presence vs design §8

| Design notional | Actual file (repo) | Applied in local DB | Content matches design |
|---|---|---|---|
| 00001 customers | `20260828000011_create_customers.sql` | ✅ | ✅ |
| 00002 packages | `20260828000002_create_packages.sql` | ✅ | ✅ |
| 00003 templates | `20260828000003_create_templates.sql` | ✅ | ✅ |
| 00004 package_templates | `20260828000004_create_package_templates.sql` | ✅ | ✅ |
| 00005 orders | `20260828000012_create_orders.sql` | ✅ | ✅ |
| 00006 projects | `20260828000013_create_projects.sql` | ✅ | ✅ |
| 00007 events ALTER | `20260828000014_alter_events_add_project.sql` | ✅ | ✅ |
| 00008 RLS (split) | `20260828000008_catalog_rls.sql` + `20260828000015_private_rls_view.sql` | ✅ | ✅ |
| 00009 RPC | `20260828000016_rpc_create_project_draft.sql` | ✅ | ✅ |
| — seed (tasks WU1-5) | `20260828000010_seed_catalog.sql` | ✅ | ✅ |

Numbering drift (design §8's notional 00001–00009 vs actual 00002–00016) was already reconciled in `tasks.md` file names; design §8 itself warns the sequence is "notional". Not a defect.

## Per-Check Results

### 1. Migrations — ✅ PASS
- All 6 new tables + junction exist live (`customers, packages, templates, package_templates, orders, projects`).
- `projects.slug` **UNIQUE index** `idx_projects_slug_unique` confirmed live (`CREATE UNIQUE INDEX idx_projects_slug_unique ON public.projects USING btree (slug)`).
- `events` ALTER added: `project_id uuid REFERENCES projects ON DELETE CASCADE`, `type/celebrant/date/time/location`, `invitation_config jsonb NOT NULL DEFAULT '{}'`; pre-existing `draft_config/published_config/type` preserved (idempotent `add column if not exists`).
- `idx_events_project_id` present; `grant select (project_id) on events to anon` confirmed (CHAR-002-safe, no `invitation_config` in any anon grant).
- `published_invitations` view exists with `security_invoker=true` (`reloptions = {security_invoker=true}`), UNION ALL legacy branch (`ev.project_id IS NULL`), projects **only** `published_config` + `definition_ref AS template_key`.
- RPC `create_project_draft` is **SECURITY INVOKER**: `pg_proc.prosecdef = f` live. `proacl` = `{postgres=X, authenticated=X, service_role=X}` — execute revoked from anon/public, granted to service_role + authenticated. ✅ Decision #6.
- All 11 Sprint-1 migrations present in `supabase_migrations.schema_migrations` (00002–00016 applied).

### 2. RLS matrix (private-first) — ✅ PASS
- `customers/orders/projects`: **no anon table grant** (live ACL has no `anon=` entry — the migration's `revoke all from anon, authenticated` won against Supabase default privileges). Admin policy `"<T> admin all"` (`app_metadata.role='admin'`) on each. ✅
- `packages/templates/package_templates`: anon `r` (SELECT) only; admin write policy. ✅
- `projects`: anon column grant `(id, slug, status, template_id)` + policy `"projects anon published read"` `using (status='published')` — **draft rows invisible**. ✅
- `published_invitations`: projects only `published_config`; integration tests prove anon cannot `select invitation_config` from events (42501) and a draft project returns 0 rows to anon. ✅
- Behavioral confirmation: `commercial-private.test.ts` (7 tests) + `catalog.test.ts` (3 tests) all green.

### 3. Atomicity + slug retry — ✅ PASS
- RPC inserts customer→order(draft)→project(draft)→event(draft) in one plpgsql function (implicit single transaction — all-or-nothing). ✅
- Slug collision → `-2` suffix: integration test asserts `slug === base-2` and exactly 1 row per slug. ✅
- Invalid template_id / package_id / package↔template mismatch → `P0001` exception **and full rollback** (customer count = 0 after). ✅
- anon cannot execute RPC (42501/PGRST202, nothing created). ✅
- `generateUniqueProjectSlug` unit tests: base, `-2`, `-3`, up to 10 collisions (→`-11`), never trusts pre-check. ✅

### 4. Flow — ✅ PASS
- Public form (`ProjectForm.tsx` RHF+zod) → `createProjectDraft` Server Action → service-role client → RPC. E2E: form creates the 4-row draft; success view shows `/{slug}`. ✅
- `/[slug]` returns **404 while project is draft** (e2e `create-project-draft.spec.ts`). ✅
- Legacy `events.slug` still resolves via view UNION ALL (e2e `slug-routing.spec.ts` legacy test + integration `commercial-private` legacy test). ✅
- Published project renders at `/[slug]`; collision slugs `base`/`base-2` resolve to their own content (e2e). ✅
- Server Action safeguards: honeypot (ABUSE_REJECTED), local-stack guard (`assertLocalNoviStack` + loopback check), rate limit via `consume_service_request_rate_limit` (RATE_LIMITED), `definition_ref` validated against `templateRegistry` (INVALID_TEMPLATE). Unit-tested. ✅

### 5. Resolved decisions 6–9 — ✅ PASS (with one WARNING on idempotency reuse, see below)
| Decision | Evidence | Result |
|---|---|---|
| D6 RPC SECURITY INVOKER, service-role only | `prosecdef=f`, proacl, `revoke from anon, public; grant to service_role, authenticated` | ✅ |
| D7 `orders.total` NOT NULL + `deposit_amount` + `currency default 'COP'` | 00012 DDL + integration asserts `total=packagePrice` snapshot, `currency='COP'` | ✅ |
| D8 `projects.package_id` + `template_id` kept (denormalization) | 00013 columns + comment; integration asserts both FKs on created project | ✅ |
| D9 structured columns + declarative `invitation_config` blob, no per-template columns | 00014 columns + RPC writes both; form builds blob from `defaultConfig` + `applyConfigEdit` | ✅ |
| D1 projects≠events / hierarchy | FKs `orders.customer_id`, `projects.order_id` (explicit), `events.project_id` | ✅ |
| D2 package/template independent | `package_templates` junction; `templates.definition_ref` text NOT NULL, comment "NOT a FK", app-side `isValidTemplateId` | ✅ |
| D3 no customer auth | `customers` has identity columns only, no auth | ✅ |
| D4 service_requests stays lead | zero migrations/touches on `service_requests` in this change | ✅ |
| D5 staged draft creation | all 4 rows land `status='draft'` | ✅ |

## Test Results Table

| Suite | Command | Expected | Actual | Result |
|-------|---------|----------|--------|--------|
| Unit | `pnpm test` | 470/470 | **470/470** (56 files) | ✅ |
| Integration | `pnpm test:integration` | 54/54 | **54/54** (9 files) | ✅ |
| E2E | `pnpm test:e2e` | 22/22 | **22/22** (13 specs) | ✅ |
| Typecheck | `npx tsc --noEmit` | 0 | **0** | ✅ |
| Lint | `pnpm lint` | 0 errors | **0 errors / 5 warnings** | ✅ |

E2E specs exercised: smoke, characterization (CHAR-002), create-edit-publish (basic + elegante), published-isolation, corrupt-draft-config, save-validation-issues, admin-guests, public-invitation-token, slug-collision, **create-project-draft (WU-5)**, **slug-routing (WU-6)**.

## Spec Compliance Matrix

Spec source = `proposal.md` §6 Flow + §9 Success Criteria + design.md §9 test plan (no separate specs/ file).

| Requirement / scenario | Coverage | Test | Result |
|---|---|---|---|
| Migrations create all 6 new tables + evolve events; slug UNIQUE enforced | [I][S] | `catalog`, `commercial-private`, `rpc-create-project-draft` suites + live SQL | ✅ COMPLIANT |
| Package selection limits templates to `package_templates`; definition_ref validates against registry | [U][I][E] | `events.test.ts` (INVALID_TEMPLATE), form e2e, RPC mismatch P0001 | ✅ COMPLIANT |
| Staged action creates customer+order+project(draft)+event(draft) atomically | [I][E] | `rpc-create-project-draft.test.ts` (6 tests), e2e draft flow | ✅ COMPLIANT |
| `/[slug]` resolves projects.slug; private-first (draft 404) | [E] | `create-project-draft.spec.ts`, `slug-routing.spec.ts` | ✅ COMPLIANT |
| Legacy events.slug dual-resolve preserved | [I][E] | view UNION ALL + `slug-routing` legacy test | ✅ COMPLIANT |
| RLS: anon no private tables; anon reads catalog; view exposes only published_config | [I] | `commercial-private` (7), `catalog` (3), `rls-matrix` | ✅ COMPLIANT |
| RPC SECURITY INVOKER + execute revoked anon/public | [I][S] | `prosecdef=f` live + `rpc` anon-denied test | ✅ COMPLIANT |
| Slug suffix retry on 23505 → `-2` | [U][I][E] | `slug.test.ts` (4), `rpc` collision test, e2e collision | ✅ COMPLIANT |
| No customer-auth code; service_requests untouched | [S] | git diff scope | ✅ COMPLIANT |

**Compliance summary**: 9/9 scenarios compliant — all with passing covering tests at runtime.

## Correctness (Static Evidence)

| Check | Status | Notes |
|-------|--------|-------|
| `prosecdef` = f (SECURITY INVOKER) | ✅ | Verified live via pg_proc |
| RPC execute ACL | ✅ | anon/public absent; authenticated + service_role present |
| `idx_projects_slug_unique` UNIQUE | ✅ | Live pg_indexes |
| View `security_invoker=true` | ✅ | Live reloptions |
| Anon column grants on projects | ✅ | exactly `(id, slug, status, template_id)` |
| `invitation_config` not anon-readable | ✅ | no anon SELECT grant; 42501 in integration |
| `orders.total` snapshot from `packages.price` | ✅ | RPC `select p.price`; integration asserts equality |
| 23505 retry loop inside RPC txn | ✅ | `exception when unique_violation` + `v_attempt` |
| Events NOT NULL slug/name handled | ✅ | RPC derives event slug (project slug + 8-hex id) — documented deviation in migration header; tested |
| Rollback blocks in every migration | ✅ | All 11 files carry `-- Rollback (down):` comments |

## Coherence (Design)

| Decision | Followed? | Notes |
|----------|-----------|-------|
| Atomicity & privilege (D1) | ✅ | One txn, INVOKER, service-role only |
| Slug UNIQUE = source of truth | ✅ | Index + RPC retry; `existsFn` only a short-circuit |
| Package/template independence (D2) | ✅ | Junction + definition_ref app-validated |
| Intentional denormalization (D3→D8) | ✅ | package_id + template_id kept on projects |
| Event form contract (D4→D9) | ✅ | structured cols + blob; no per-template cols |
| Private-first posture | ✅ | Grants + policies + view verified live |
| **Idempotency-hash reuse** | ⚠️ PARTIAL | Hash computed and used as rate-limit fingerprint fallback, but **no dedup-on-retry** (submitServiceRequest returns the existing row for a repeated hash; createProjectDraft does not) — bounded by rate limit 3/600s per fingerprint. Design §1 lists "idempotency hash" among reused safeguards. |

## Issues Found

**CRITICAL**
1. **No `apply-progress.md` / TDD Cycle Evidence table for this change** (Strict TDD protocol gap). The change directory contains only `proposal/design/explore/tasks`; no apply-progress artifact exists anywhere in the repo or git history for `sprint1-sales-machine` (archived changes all carry one). Per `strict-tdd-verify.md` Step 5a this is flagged CRITICAL — "apply phase did not report TDD evidence". **Mitigating facts (verified independently in this run):** every WU commit's test files exist (RED evidence recoverable), all tests pass at execution (GREEN confirmed: 470+54+22), commit messages self-report per-WU test counts (e.g. `a4cd7c3`: "Unit 464/464, e2e 19/19, tsc clean, lint 0 errors"). This is a process/artifact gap, **not** a code defect; the orchestrator decides whether to backfill the artifact before archive.

**WARNING**
1. **Idempotency safeguard partially reused** (design §1 lists "idempotency hash" among `submitServiceRequest` safeguards). Implementation computes `idempotencyHash` and folds it into the rate-limit fingerprint only (`fingerprintSource` falls back to `key:<hash>` when no email). There is no dedup-on-retry (double-submit creates 2 projects, bounded by 3/600s rate limit). Recommend recording as known-limitation or adding a dedup lookup in a follow-up; does not break any spec scenario.
2. **Lint warnings introduced by this change (2 of 5):** `src/lib/actions/events.ts:3` unused `randomUUID` import (WU-5), `src/lib/validation/project.test.ts:108` unused `_key` (WU-5). 0 errors; cosmetic.
3. **`tasks.md` WU4-1 text says `SECURITY DEFINER`** while the resolved decision (proposal/design §4/§1) and the shipped migration are **`SECURITY INVOKER`** (commit `e299a53` "fix(db): create_project_draft security invoker per Decision #1"). The implementation is correct (invoker, `prosecdef=f`); the task text is stale. Update `tasks.md` WU4-1 to `SECURITY INVOKER` for traceability.

**SUGGESTION**
1. `published_invitations` view carries a nominal full anon ACL (`arwdDxtm`) because the migration only ran `grant select` without an explicit `revoke all` — Supabase default privileges grant ALL to anon on new relations. **Inert**: the view is `is_updatable=NO` (UNION ALL) and `security_invoker=true`, so no write path exists. For defense-in-depth parity with design §4 ("grant select … to anon"), add `revoke all on public.published_invitations from anon, authenticated;` before the grant in a follow-up.
2. Design §8 notional numbering (00001–00009) vs actual files (00002–00016) — reconcile the design table or add a note, since tasks.md already uses the real names.

## TDD Compliance (Strict module)

| Check | Result | Details |
|-------|--------|---------|
| TDD Evidence reported (apply-progress) | ❌ | No `apply-progress.md` for this change — CRITICAL (see Issues) |
| All tasks have tests | ✅ | 18/18 tasks map to test files that exist |
| RED confirmed (tests exist) | ✅ | `slug.test.ts`, `project.test.ts`, `events.test.ts`, `public-invitation.test.ts`, `catalog/commercial-private/rpc-create-project-draft/rls-matrix` integration, 2 e2e specs |
| GREEN confirmed (tests pass) | ✅ | 470 + 54 + 22 all pass on execution |
| Triangulation adequate | ✅ | slug: 4 cases (base/-2/-3/10-collisions); RPC: 6 cases; boundary parse: 6 cases; action: 7 cases |
| Safety Net for modified files | ⚠️ | Not auditable — no apply-progress table; commit messages claim per-WU suite runs |

**TDD Compliance**: 4/6 checks pass; the 2 non-passing are the missing artifact (CRITICAL) and the consequently unauditable safety-net column.

## Test Layer Distribution

| Layer | Tests (this change) | Files | Tool |
|-------|---------------------|-------|------|
| Unit | ~20 new/updated cases (slug 4, project 13, action 7, boundary 6) | 4 | vitest hermetic |
| Integration | 16 new (catalog 3, commercial-private 7, rpc 6) + rls-matrix/elegante updates | 3 new + 2 updated | vitest + supabase-js @553xx |
| E2E | 4 new (draft 1, routing 3) | 2 | Playwright Chromium :3100 |
| **Total** | **546 passing** (470 unit + 54 integration + 22 e2e) | | |

## Changed File Coverage

Coverage analysis skipped — no coverage tool detected (`@vitest/coverage-v8` not installed; `config.yaml` `coverage.available: false`). Not a failure.

## Assertion Quality

**Assertion quality**: ✅ All assertions verify real behavior — no tautologies, no ghost loops, no orphan empty-checks, no type-only-only assertions, no mock-heavy tests (integration suites hit the real DB; unit tests assert concrete values like `{success:true, data:{slug:'ana-perez-boda'}}`, `P0001`, `count=0`, exact slug strings).

## Quality Metrics

**Linter**: ✅ 0 errors / ⚠️ 5 warnings (2 introduced by this change — see Issues)
**Type Checker**: ✅ 0 errors (`npx tsc --noEmit`)

## Drift vs proposal/design needing artifact updates

1. `tasks.md` WU4-1: change `SECURITY DEFINER` → `SECURITY INVOKER` (stale text; implementation already correct).
2. Design §8 numbering table: reconcile notional 00001–00009 with actual 00002–00016 (or note the mapping).
3. Design §1 "idempotency hash" reuse: annotate as partial (fingerprint-only) or accept the limitation.
4. Optional hardening (not required): revoke-then-grant on the view ACL; drop unused `randomUUID` import.

## Verdict

**VERIFIED WITH WARNINGS** — implementation fully matches spec/design/tasks; all 546 tests green exactly as predicted (470/54/22), RPC SECURITY INVOKER and private-first RLS verified live, no code/migration defect. Blocking decision for the orchestrator: the missing `apply-progress.md` (Strict-TDD CRITICAL, process-only — evidence independently confirmed here) and whether to backfill it before archive.