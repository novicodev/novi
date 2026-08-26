# Apply Progress: Slice A remediation + Slice B P1 gate

**Change**: `novi-private-first-request-funnel`
**Mode**: Strict TDD
**Delivery**: stacked-to-main, bounded P1 gate slice (ask-always)
**Review budget**: within the 400-line slice boundary

## Completed tasks

- [x] 1.1–1.5 Existing Slice A implementation retained; no unrelated documentation was changed.
- [x] 1.6 HMAC configuration fails closed without a predictable fallback.
- [x] 1.7 Idempotency lookup precedes cooldown; cooldown is recorded only after a successful insert; duplicate confirmation preserves configured WhatsApp behavior.
- [x] 1.8 Anonymous direct INSERT is revoked; the intended public action uses the server-only service-role client.
- [x] 1.9 Verification commands completed. P1 auth/admin/RLS hard gate remains unresolved and real PII must not be used.
- [x] 2.1a Internal admin route group now fails closed unless the request user has the authenticated `admin` app-metadata role.
- [x] 2.1b Event and editor server actions, including storage upload, authenticate and authorize on every call; the check runs before input/database work.
- [x] 2.1c Forward migration removes permissive `events` policies, preserves anonymous reads of published invitations, and restricts event/storage writes to admins.
- [x] 2.1d Runtime Supabase verification is complete for the signed REST event/Storage matrix; the current task label for this deliverable is `2.1c`.
- [x] 2.1e Login/proxy/form RED/GREEN contracts added for the bounded auth session slice.
- [x] 2.1f `/login` uses Supabase browser SSR password sign-in, redirects successful sessions to `/admin/events`, and exposes generic errors plus admin logout.
- [x] 2.1g Next.js 16 `src/proxy.ts` delegates to the existing Supabase cookie/session updater; no root `middleware.ts` convention is present.
- [x] 2.1h Manual signed-session validation is complete: signed REST coverage plus browser checks confirmed admin login at `/login` redirects to `/admin/events`, reload preserves the session, logout blocks admin access, and staff login is blocked. Synthetic credentials were used only for validation and must be removed or rotated; no real PII or inbox/handoff is enabled.

## TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.6 | `src/lib/service-requests.test.ts` | Unit | N/A (new behavior) | ✅ Missing export/fallback test failed first | ✅ 2 tests passed | ✅ Missing secret + configured secret | ✅ Dynamic secret lookup; no fallback |
| 1.7 | `src/lib/actions/service-requests.test.ts` | Unit | ✅ 10/10 relevant baseline | ✅ Retry/cooldown/WhatsApp tests failed first | ✅ 6 action tests passed | ✅ Existing duplicate, configured WhatsApp, persistence failure | ✅ Lookup and cooldown ordering isolated |
| 1.8 | `src/lib/actions/service-requests.test.ts` + migration review | Unit/static contract | ✅ 10/10 relevant baseline | ✅ Service-role client mock failed first | ✅ Public action tests passed | ✅ Insert payload and service-client path | ✅ Removed anonymous grant/policy |
| 1.9 | N/A (verification task) | Quality gates | ✅ 153/153 | ✅ N/A | ✅ Full gates passed | ✅ Full suite | ✅ N/A |
| 2.1a–b | `src/lib/auth/authorization.test.ts`, `src/lib/actions/events.test.ts`, `src/lib/actions/storage.test.ts` | Unit | ✅ 154/154 | ✅ Unauthorized tests failed before guard | ✅ 6 authorization tests passed | ✅ anonymous + non-admin paths | ✅ shared fail-closed helper |
| 2.1c | Migration review | Static/unit unavailable | N/A (SQL not executable in local test stack) | ✅ Policy contract authored first | ⏳ Requires Supabase apply | ⏳ Runtime matrix pending | ✅ Forward-only migration |
| 2.1e–g | `src/lib/auth/login.test.ts`, `src/proxy.test.ts`, `src/app/login/LoginForm.test.tsx` | Unit/static contract | ✅ Existing auth/request tests passed | ✅ Imports failed before implementation | ✅ 5 focused tests passed | ✅ Generic error, proxy delegation/matcher, form contract | ✅ Shared helper and Next.js 16 convention |

## Verification evidence

- `pnpm test`: 28 files, 160 tests passed.
- `pnpm lint`: passed.
- `pnpm exec tsc --noEmit`: passed.
- `pnpm build`: passed.

## Remote anonymous INSERT drift remediation (2026-08-24)

- [x] 1.8a Added forward-only migration `supabase/migrations/20260824000005_close_service_request_anonymous_insert.sql`.
- The migration revokes table-level and every current column-level `INSERT` privilege from `anon`, drops `service_requests anonymous validated insert`, and reasserts the narrow `service_role` insert grant used by the server action.
- The migration does not drop or replace `service_requests authenticated select` or `service_requests authenticated update`; those admin policies remain defined by `20260824000003_grant_service_request_admin_access.sql`.
- No existing migration was edited and no request/event/user data was changed. Applying this forward migration to the linked remote and re-running signed privilege checks remain deployment/verify steps.

### Remote drift remediation TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.8a | `src/lib/service-request-admin-rls.test.ts` | Unit/static migration contract | ✅ 2/2 focused baseline | ✅ Missing migration caused 2 failures | ✅ 4/4 focused tests passed | ✅ Table revoke, column revoke, policy removal, service-role preservation, and admin-policy retention | ✅ Explicit all-column revoke; no applied migration edited |

### Remediation verification evidence

- Focused RED: `pnpm exec vitest run src/lib/service-request-admin-rls.test.ts` failed on the missing migration (2 new contract tests failed; existing 2 passed).
- Focused GREEN: the same command passed with **4/4 tests** after adding the migration.
- Required full gates passed after this apply: `pnpm test` (**36 files, 184 tests**), `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, and `git diff --check`.
- Remote schema is intentionally not mutated by this apply phase; remote policy/grant reconciliation must be confirmed after deployment.

## Prior fresh-context verification before remote remediation (2026-08-24)

- Local verification rerun: `pnpm test` **36 files / 182 tests passed**, `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, and `git diff --check` all passed.
- Fresh linked-remote evidence confirms the required `service_requests`, internal event/Storage RLS, admin request access, and distributed rate-limit objects exist, including the service-role-only limiter RPC.
- **Acceptance blocker found:** the linked remote schema still exposes `service_requests anonymous validated insert` and anonymous column-level INSERT grants. Current local task 1.8 explicitly revokes that boundary and the action uses the server-only service-role client. Remote deployment is therefore out of sync with the current implementation/privacy contract.
- Strict-TDD audit remains complete for available unit/static layers: referenced test files exist, all full-suite tests pass, and no trivial assertion patterns were found. Integration/MSW, Playwright, and coverage remain unavailable by design.
- Synthetic credential/fixture cleanup is recorded as complete in the later evidence entries; no real PII was used. No commit or PR was created.

**Historical status: BLOCKED pending remote `service_requests` anonymous INSERT policy/grant reconciliation. Superseded by the final verification below.**

## Slice C apply (2026-08-24)

- [x] 3.1 Integration and E2E capabilities were rechecked. `@testing-library/react`, MSW, and Playwright are not installed, so no integration/E2E test is claimed; unit/static contracts remain the honest available layer.
- [x] 3.2 Replaced the process-local cooldown with the forward migration `20260824000004_service_request_rate_limit.sql`. Its service-role-only `SECURITY DEFINER` RPC atomically consumes a hashed contact fingerprint, applies configured bounds, prunes one-day limiter evidence, and fails closed when unavailable. `SERVICE_REQUEST_RATE_LIMIT_MAX` defaults to 3 and `SERVICE_REQUEST_RATE_LIMIT_WINDOW_SECONDS` defaults to 600; invalid values fail closed.
- [x] 3.3 Added correlation-only accepted/rejected logs (`requestId`, `code`, `latencyMs`, `status`) plus privacy, retention, and abuse-alert guidance in the root README, invitation README, and ADR-0004. No PII, IP, contact value, request content, or idempotency key is logged.

### Slice C TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.1 | `openspec/config.yaml` + test capability review | Capability/static | ✅ Existing 11/11 focused request tests | ✅ Missing integration/E2E packages confirmed unavailable | ✅ Unit/static fallback documented | ✅ Available vs unavailable layers recorded | ✅ No unsupported tooling added |
| 3.2 | `src/lib/actions/service-requests.test.ts`, `src/lib/service-request-rate-limit.test.ts` | Unit/static migration contract | ✅ 6/6 existing action tests | ✅ RPC/rate-limit assertions failed before implementation | ✅ 11/11 focused tests passed | ✅ allow, deny, RPC error, thrown RPC, retry, and migration privacy paths | ✅ bounded config helper and atomic RPC |
| 3.3 | `src/lib/actions/service-requests.test.ts` | Unit/static observability contract | ✅ Existing request suite | ✅ safe log assertions failed before instrumentation | ✅ 11/11 focused tests passed | ✅ accepted and rejected entries plus PII/key exclusions | ✅ one structured observer with stable fields |

### Slice C verification evidence

- Focused RED/GREEN: `pnpm exec vitest run src/lib/actions/service-requests.test.ts src/lib/service-request-rate-limit.test.ts` — 11/11 passed.
- Integration/E2E: unavailable (`@testing-library/react`, MSW, and Playwright are absent); no coverage is claimed for those layers.
- The migration is forward-only and does not alter auth roles, invite data shape, public request behavior, or admin privacy boundaries.

### Slice C deployment-aware verification merge (2026-08-24)

- Remote application evidence confirms `20260824000004_service_request_rate_limit.sql` was applied successfully.
- Remote SQL evidence confirms `public.service_request_rate_limits` exists with RLS enabled, `service_role` can execute `consume_service_request_rate_limit(text, integer, integer)`, and `anon`/`authenticated` cannot execute it.
- Fresh local gates passed: `pnpm test` (36 files, 180 tests), `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, and `git diff --check`.
- Slice C remains complete. Integration/E2E and coverage tooling remain intentionally unavailable and are not represented as passing coverage; the focused unit/static contracts plus remote privilege/schema evidence are the available proof layers.
- Verification caveat resolved by the remediation below: dedicated coverage now exercises invalid `SERVICE_REQUEST_RATE_LIMIT_MAX`/`WINDOW_SECONDS` configuration and proves the action fails closed.

### Cumulative status and rollback

- Cumulative tasks complete: 1.1–1.9, 2.1–2.1h, 2.2–2.5, and 3.1–3.3. The prior Slice A/B evidence above is retained unchanged.
- Rollback: remove the rate-limit RPC/table migration and action call, preserving `service_requests`; remove only the Slice C documentation/observability additions. Do not delete request or event data and do not loosen existing admin policies.

## Slice C strict-TDD verification remediation (2026-08-24)

- [x] Added focused coverage for invalid `SERVICE_REQUEST_RATE_LIMIT_MAX` and `SERVICE_REQUEST_RATE_LIMIT_WINDOW_SECONDS` values. The action returns `CONFIGURATION_ERROR`, omits WhatsApp confirmation, does not call the limiter, and does not create the service-role client or insert a request.
- [x] Existing implementation already fails closed through `rateLimitConfig()`; no production code change was required.
- [x] Fresh focused run passed: `pnpm exec vitest run src/lib/actions/service-requests.test.ts` — 11/11 tests.

### Strict-TDD remediation cycle evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|---|---|---|---|---|---|---|---|
| Slice C invalid configuration coverage | `src/lib/actions/service-requests.test.ts` | Unit | ✅ 9/9 focused baseline | ✅ Dedicated assertions written for both invalid env variables | ✅ 11/11 focused tests passed | ✅ `MAX=0` and non-numeric `WINDOW_SECONDS` exercise distinct validation branches | ➖ Test-only remediation; existing fail-closed implementation retained |

### Remediation verification evidence

- Required gates passed: `pnpm test` (36 files, 182 tests), `pnpm lint`, `pnpm exec tsc --noEmit`, and `pnpm build`.
- `git diff --check` passed.
- Scope remained test/artifact-only; no remote data or production implementation was modified.

## Slice B RLS remediation (2026-08-24)

- [x] 2.2a Added forward migration `20260824000003_grant_service_request_admin_access.sql` after confirming the applied intake migration revoked `authenticated` request privileges without an admin policy. It grants only `SELECT/UPDATE` to `authenticated`, gates both operations with `auth.jwt() -> 'app_metadata' ->> 'role' = 'admin'`, and explicitly preserves anonymous denial, authenticated `INSERT/DELETE` denial, and the service-role column-scoped intake insert.
- [x] 2.2 mutation boundary re-verified: `updateRequest` remains private behind `getAuthorizedClient()` before any database work; no mutation privileges or policies were added for non-admin users.

### Slice B RLS remediation TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.2a | `src/lib/service-request-admin-rls.test.ts` | Unit/static migration contract | N/A (new test) | ✅ Missing migration caused 2 focused failures | ✅ 2/2 focused tests passed | ✅ Admin grant/policies plus public/service-role preservation | ✅ Explicit revoke/grant boundary and idempotent policy replacement |
| 2.2 mutation boundary | `src/lib/actions/service-request-admin.test.ts` | Unit | ✅ Existing action contract | ✅ Existing unauthorized mutation contract retained | ✅ 4 action tests passed | ✅ Anonymous rejection, authorized writes, invalid input | ➖ No production change needed |

### Slice B RLS remediation verification evidence

- Focused RED/GREEN: `pnpm exec vitest run src/lib/service-request-admin-rls.test.ts` ended with 2/2 tests passing after the migration was added; the existing admin action suite also passed with 4/4 tests.
- Full requested gates passed: `pnpm test` (35 files, 175 tests), `pnpm lint`, `pnpm exec tsc --noEmit`, and `pnpm build` (dynamic request routes present). No remote migration was applied and no request data or user metadata was read or changed.
- P1 focused tests: 3 files, 6 tests passed after the authorization guard implementation.
- `pnpm lint`: passed; `pnpm exec tsc --noEmit`: passed; `pnpm build`: passed (routes remain dynamic for admin/editor).
- Focused baseline before changes: 2 files, 10 tests passed.
- Initial remediation RED run: expected failures for missing HMAC helper, cooldown helper, and new idempotency contract.
- Auth slice RED run: new login, proxy, and form modules were absent; focused tests failed before production implementation.
- Auth slice GREEN run: 5 focused tests passed. Integration/E2E and signed-session runtime evidence remain unavailable in this environment.

## Scope and blockers

This apply covers the P1 gate implementation only; it does **not** implement the request inbox or handoff UI/actions. The application guard and forward migration are authored, but the P1 gate is **not complete** until the migration is applied and Supabase behavior is verified with anonymous, authenticated non-admin, and authenticated admin sessions. No integration/RLS runner is installed, so unit tests cannot prove database policy behavior. Real PII remains prohibited.

The current bounded follow-up adds only the manual Auth entry surface. It does not
change the P1 role rule: authorization remains `app_metadata.role === 'admin'`
and never `user_metadata`. Next.js 16 documentation was checked through Context7
(`/vercel/next.js`); its middleware-to-proxy migration requires the root
`proxy.ts`/`proxy()` convention used here.

## Fresh verification merge (2026-08-24)

- The linked remote project now contains `public.events` and records the forward policy migration as version `20260824001802`, named `lock_down_internal_events` (`supabase_migrations.schema_migrations`).
- Remote `pg_policies` inspection confirms anonymous `SELECT` only for published `events`, authenticated-admin `ALL` for `events`, admin-only `INSERT/UPDATE/DELETE` for `invitation-assets`, and public `SELECT` for `invitation-assets`.
- Anonymous REST reads using the publishable key returned `[]` for both an unrestricted `events` query and `status=eq.draft`; this is negative-denial evidence only because the remote query exposed no published fixture for a positive published-read check.
- Signed authenticated non-admin and admin-positive runtime tests were not run: no disposable test-user credentials/session tokens are available. Task `2.1d` therefore remains incomplete, and the P1 gate remains closed for real PII/production operations.
- `supabase migration list` shows the remote applied version `20260824001802`; local files `20260823000001` and `20260823000002` remain listed as local-only because the remote deployment recorded the applied migration under the corrected timestamp/version.

## Fresh verification merge (2026-08-24, synthetic RLS fixtures)

- Remote migration `lock_down_internal_events` is applied as version `20260824001802` in the correct linked Supabase project.
- Synthetic `events` fixtures exist: `novi-rls-test-published` (`published`) and `novi-rls-test-draft` (`draft`).
- SQL-role runtime evidence: `anon` selecting the fixtures returned only `novi-rls-test-published`; the draft was invisible. Authenticated `staff` (`app_metadata.role=staff`) saw 0 events; authenticated `admin` (`app_metadata.role=admin`) saw 7 events.
- This is sufficient positive/negative evidence for the `events` portion of task `2.1d` and resolves the prior missing positive published-read evidence.
- Task `2.1d` remains incomplete overall: these are simulated database-role claims, not signed HTTP session tests, and Storage mutation behavior was not exercised. Keep the P1 gate closed for real PII/production operations until signed-session event/Storage coverage is available.

## Fresh verification merge (2026-08-24, signed REST session matrix)

- Synthetic disposable users `novi-test-admin@example.invalid` (`raw_app_metadata.role=admin`) and `novi-test-staff@example.invalid` (no role) were assigned temporary passwords only for testing; REST password login succeeded for the signed-session checks.
- Against the linked Supabase project, anonymous REST events reads saw `novi-rls-test-published` and not `novi-rls-test-draft`; the signed staff token saw zero events; the signed admin token saw an event.
- Signed Storage HTTP checks returned upload `400` for anonymous and staff tokens, upload `200` for the admin token, and admin cleanup `DELETE 200`.
- The signed REST matrix completes the runtime event/Storage boundary required by task `2.1c`. It does not by itself prove browser `/login` cookie refresh, browser logout, or UI redirect behavior; task `2.1h` remains incomplete and the P1 gate stays closed pending that browser evidence.

### Task-label reconciliation

Earlier progress entries called the runtime verification `2.1d`, while the current `tasks.md` labels the same runtime deliverable `2.1c`. The signed REST evidence marks that runtime deliverable complete under the current task label; the browser/manual-auth evidence is now also complete under `2.1h`.

## Manual browser evidence (2026-08-24)

- User manually confirmed that an admin can sign in at `/login` and is redirected to `/admin/events`.
- Reloading `/admin/events` preserves the authenticated session.
- Logging out blocks subsequent admin access.
- Staff login is blocked.
- This evidence is consistent with the signed REST event/Storage matrix and the existing unit contracts, so task `2.1h` and the overall P1 gate are complete.
- Synthetic/disposable credentials were used for validation and must be removed or rotated after verification.
- Slice B inbox/handoff and Slice C hardening remain pending by design.

## Slice B apply (2026-08-24)

- [x] 2.2 Added admin-only server actions for request list/detail, status updates, internal notes, and manual `event_id` association. Every action calls the shared fail-closed admin client gate; input validation precedes mutation; no action accepts or writes `draft_config`.
- [x] 2.3 Added `/admin/requests` and `/admin/requests/[id]`, linked from the authenticated admin navigation. The detail client component provides status, note, and existing-event association controls without changing event lifecycle.
- [x] 2.4 Documented the handoff procedure in the root and invitation feature READMEs; full local quality gates pass. Rollback boundary is limited to the new routes/actions/docs and leaves `service_requests` and `events` rows unchanged.

### Slice B TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.2 | `src/lib/actions/service-request-admin.test.ts` | Unit | ✅ 6/6 existing action tests | ✅ Missing action module failed import | ✅ 4 tests passed | ✅ authorized read/write, unauthorized, invalid input, no `draft_config` | ✅ shared update helper and fail-closed result |
| 2.3 | `src/app/(admin)/admin/requests/requests-ui.test.tsx` | Unit/SSR contract | N/A (new) | ✅ Missing component failed import | ✅ 1 test passed | ✅ controls assert status/note/manual association contract | ✅ compact client action component |
| 2.4 | Quality gates | Static/quality | ✅ Prior full suite | ✅ N/A | ✅ all commands passed | ✅ test/lint/typecheck/build | ✅ docs keep rollback and Slice C boundary explicit |

### Slice B verification evidence

- Focused RED/GREEN: 5 tests passed across the new action and UI contract suites.
- Full `pnpm test`: 33 files, 170 tests passed.
- `pnpm lint`, `pnpm exec tsc --noEmit`, and `pnpm build`: passed; build exposes dynamic `/admin/requests` and `/admin/requests/[id]` routes.
- No remote request data was read or mutated. Existing synthetic-user cleanup remains complete; `efc201417@gmail.com` was not touched.

## Compatibility slice apply (2026-08-24)

- [x] Migrated the server-only Supabase client to prefer `SUPABASE_SECRET_KEY` (`sb_secret_...`) while retaining `SUPABASE_SERVICE_ROLE_KEY` only as a documented temporary fallback.
- [x] Preserved browser key selection and kept `SERVICE_REQUEST_HMAC_SECRET` as an independent configuration value.
- [x] Added unit coverage for preferred-key selection, legacy fallback, and safe failure when neither server-only key is configured.
- [x] Updated `.env.example` and the setup snippet in `README.md` with the current key model.

### Compatibility slice TDD Cycle Evidence

| Task | Test File | Layer | Safety Net | RED | GREEN | TRIANGULATE | REFACTOR |
|---|---|---|---|---|---|---|---|
| Server key selection | `src/lib/supabase/server.test.ts` | Unit | N/A (new test file) | ✅ Preferred-key and missing-key assertions failed against the old implementation | ✅ 3/3 focused tests passed | ✅ Preferred, legacy fallback, and neither-key paths | ✅ Shared `serverKey` selection with trimmed values and documented fallback |

### Compatibility slice verification evidence

- `pnpm test`: 34 files, 173 tests passed.
- `pnpm lint`: passed.
- `pnpm exec tsc --noEmit`: passed.
- `pnpm build`: passed.

## Final verification reconciliation after remote migration (2026-08-24)

- Remote evidence now confirms `anon` has no `INSERT` privilege on `public.service_requests`, `service_role` has `INSERT`, and `service_requests anonymous validated insert` no longer exists.
- Remote evidence also confirms the prerequisite migrations/objects for `service_requests`, internal event/Storage RLS, admin request access, and distributed rate limiting are applied.
- Fresh local gates pass: `pnpm test` (36 files, 184 tests), `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, and `git diff --check`.
- Final entire-change status is **PASS WITH WARNINGS**. Warnings are limited to unavailable integration/MSW, Playwright, and coverage tooling, plus the existing Vite CommonJS/ESM warning; no live end-to-end request/RPC execution is claimed.
- No application code was modified during verification; no commit or PR was created.
