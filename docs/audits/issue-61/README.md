# #61 — Explicit Data API grants

The append-only migration restores missing operational grants on a clean opt-in database and removes unused anonymous/authenticated privileges from an existing legacy-grants database. It preserves CHAR-002 column grants and every existing RLS policy and RPC body. No hosted database was inspected or modified; this is not evidence of production exposure or of a production rollout.

Review the [before/after matrix](matrix.md), then `20261112235410_explicit_api_grants.sql` and the integration regressions. All findings below were reproduced locally on main `6ea7db0`, Supabase CLI 2.109.1, PostgreSQL 17.6.

## Findings and justification

| Finding | Minimal change and reason |
|---|---|
| Clean `false` loses service_role CRUD on events, commercial/administrative tables, catalog, guests, onboarding and rate limits; it also loses authenticated CRUD on events | Explicit SELECT/INSERT/UPDATE/DELETE for the named operational tables. Existing service operations and SECURITY INVOKER RPCs require these even with BYPASSRLS. The existing restricted analytics, consent, assets, intake and recovery grants remain as authored. |
| Clean `false` loses service_role SELECT on the publication view and EXECUTE on the three public RSVP functions | Restore those explicit grants; preserve token checks, anon-only legacy identity lookup and anon/authenticated RSVP contract. |
| Legacy anon retains events write ACLs although RLS blocks those writes; the UNION view retains irrelevant write ACLs | Revoke these unused privileges. Public reads remain column-scoped on underlying events/projects. No blanket SELECT is added. |
| CLI `false` leaves TRUNCATE/REFERENCES/TRIGGER/MAINTAIN on newly created relations | Revoke these unused non-API permissions from PUBLIC/anon/authenticated on the 28 named existing relations. In particular TRUNCATE is not protected by RLS. Keep service_role maintenance privileges as currently deployed. |
| Five trigger functions retain PUBLIC EXECUTE (including when `false`) | Revoke PUBLIC/anon/authenticated EXECUTE on those named functions. They are trigger implementations, not supported RPC endpoints; trigger invocation continues without caller EXECUTE. |
| Future postgres-created public objects still get residual privileges; PostgreSQL globally defaults function EXECUTE to PUBLIC | Revoke postgres default relation/sequence privileges for API roles in public, and global default function EXECUTE from PUBLIC plus schema-local defaults from API roles. The global PUBLIC function revoke is necessary because schema defaults are additive. Future migrations must explicitly grant required service/API access. No managed-owner defaults are changed. |

All existing tables have RLS; the publication view uses security_invoker. Anonymous draft rows are filtered without an error when permitted columns are selected; forbidden columns and private tables return 42501. authenticated without admin retains grants but private rows are filtered by RLS. Admin uses the same database role and existing app_metadata authorization. service_role bypasses RLS, not SQL privileges. Existing public catalog and `susana_songs` SELECT/INSERT contracts remain intact. Retired creation/intake RPCs remain inaccessible, including to service_role.

## Reproduction and defaults

Two new synthetic-only projects were used: `/tmp/novi61-baseline` (`true`, API/DB 55391/55392) and `/tmp/novi61-clean` (`false`, 55301/55302), copied from main migrations. Existing stacks were inventoried before starting and left alone. Both completed historical migrations. The original RLS matrix failed before the fix on clean false (3 failures, 20 skipped from failed fixtures, 1 pass), then passed 24/24 after it. The migration also applied successfully to the legacy true database.

Use `psql -X -v ON_ERROR_STOP=1 "$REVIEWED_LOCAL_DB_URL" -f docs/audits/issue-61/privileges.sql` to reproduce the read-only inventory. Inspect effective privileges as well as raw ACLs: PUBLIC is grantee 0, not a pg_roles row. The inventory includes both exposed schemas, columns, sequences, all function signatures, defaults and policies. The regression creates a table/identity sequence/function inside a rolled-back transaction and checks effective privileges for all three API roles.

CLI 2.109.1 accepts both flag values after the warning's stated removal date. `false` removes table CRUD, sequence SELECT/USAGE and direct function API-role defaults for postgres, leaving relation Dxtm, sequence UPDATE and global PUBLIC function EXECUTE. Hence config retains the supported flag as false and corrects the obsolete removal promise. Existing ACLs are not automatically rewritten. Supabase-managed `supabase_admin` defaults and GraphQL's managed entrypoint remain unchanged; future managed-owner objects need their own review. No sequences currently exist in the exposed schemas. Neither flag is a security audit of previously created objects.

References: [Supabase Data API security](https://supabase.com/docs/guides/api/securing-your-api), [PostgreSQL default privileges](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html). The installed CLI's observed behavior takes precedence over its stale date warning.

## Deployment and rollback

1. Human review the matrix and exact migration; capture live ACLs/defaults with the read-only inventory before approving any hosted action. Compare any production-only objects, custom roles or grants separately. This PR does not authorize a production migration.
2. Apply preceding migrations, then this migration transactionally. It works with either starting flag/default regime; no application deployment or RPC/RLS replacement is required. Configure local opt-in only alongside the migration, so clean databases do not lose runtime permissions.
3. Smoke-test catalog, publication, Astro/Novi RSVP, admin and service-only payment/onboarding operations. Keep future tables/functions opt-in with explicit grants in their own migrations.

Rollback is a new reviewed migration restoring the captured pre-deploy object ACLs and postgres defaults. Do not reset a hosted database, drop objects, edit history or grant ALL TABLES. Reverting the config comment/value alone does not undo ACLs. Restore authenticated events CRUD, service operational grants and public read-column boundaries explicitly if repairing a partial deployment. Do not restore anon table SELECT on events/projects or expose draft columns as a rollback shortcut. Restore removed non-API privileges or PUBLIC trigger EXECUTE only if the captured ACL and a demonstrated dependency justify it. The global postgres default-function change affects future functions in other schemas too; restore the captured global default if reverting that policy.

## Validation and residual risks

Validation results are recorded below after final clean replay. SQL-only privilege changes need no screenshots; focused E2E checks cover the browser boundaries. Advisors still flag four pre-existing mutable trigger search_paths and the intentionally public song INSERT policy; changing bodies/RLS is outside #61. Historical service_role trigger EXECUTE and maintenance ACLs can differ between true/false databases; these are not additional public Data API endpoints. No conclusion is drawn about hosted grants, production rollout or physical Safari.

| Command | Result |
|---|---|
| `pnpm lint` | PASS, 0 errors; 13 existing warnings |
| `pnpm typecheck` | PASS |
| `pnpm test` | PASS, 214 files / 1,752 tests |
| `pnpm build` with app variables from local .env.test.local | PASS |
| `supabase db reset --local --no-seed --workdir /tmp/novi61-clean` | PASS, all historical migrations plus #61 replayed with false |
| `pnpm seed:admin` then `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi61-clean pnpm test:integration` | PASS after clean replay, 45 files / 269 tests; includes default table/identity sequence/function probe |
| `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi61-clean pnpm test:e2e e2e/catalog-filters.spec.ts e2e/published-isolation.spec.ts e2e/react-novi-rsvp.spec.ts e2e/request-intake.spec.ts` | 9 PASS / 4 FAIL (with retries). All 8 catalog cases and paid-lifecycle RSVP pass. |
| Same publication/intake specs on source archived from main `6ea7db0`, `--grep 'draft edits after publish\|390px' --retries=0` | Both failure classes reproduced: publication waits for removed `+ Crear evento`; intake waits for `getByLabel('Música', exact:true)`. Main redirects `/admin/events` to projects; the current addon labels include description/price and require a delivery destination. No UI/test-contract changes included in #61. |
| `supabase db advisors --local --workdir /tmp/novi61-clean --type security --level warn` | 5 existing warnings described above, 0 errors |

The initial full integration attempt omitted NOVI_TEST_SUPABASE_WORKDIR: existing SQL test guards rejected the different stack URL before SQL writes. Only the corrected, explicit-workdir results above count as validation. REST fixtures always targeted the synthetic clean database. The new SQL regression requires an exact REST/SQL stack URL match too.

Cleanup: stopped novi61-clean and novi61-baseline with `supabase stop` (backups retained); Playwright stopped its build servers. Final `docker ps` has neither #61 stack. Existing novi, novi72, novi301, novi338 and novi-astro-confirmation stacks, the unrelated Postgres and shared tool containers were preserved. Existing unrelated Next servers were left running.
