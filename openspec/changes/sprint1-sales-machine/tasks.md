# Tasks: Sprint 1 — Sales/Production Machine (package → form → project in `draft`)

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~1400–1800 (9 migrations + ~6 TS modules + ~6 test files + e2e) |
| 400-line budget risk | High |
| Chained PRs recommended | Yes |
| Suggested split | WU-1 → WU-2 → WU-3 → WU-4 → WU-5 → WU-6 → WU-7 (stacked-to-main) |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| 1 | Catalog schema + seed (packages/templates/package_templates) | PR 1 (base main) | DDL + anon SELECT grants + seed; tests in unit/integration |
| 2 | Commercial tables (customers/orders/projects/events ALTER) + private RLS + view | PR 2 | FKs, CHECK enums, UNIQUE slug, private-first RLS, published_invitations view |
| 3 | Slug collision fix (lib/slug.ts) | PR 3 | generateUniqueProjectSlug + unit tests; UNIQUE index shipped in WU-2 |
| 4 | RPC create_project_draft (atomic + slug retry) | PR 4 | SECURITY INVOKER + grants; integration atomicity test |
| 5 | Server Action + RHF form | PR 5 | createProjectDraft action + public form island |
| 6 | Public routing /[slug] dual-resolve | PR 6 | projects.slug + legacy events.slug UNION ALL |
| 7 | Tests & verify pass | PR 7 | RLS matrix, atomicity, slug retry, e2e |

---

## WU-1: Catalog schema & seed

- [x] **WU1-1** Create `packages` table + trigger in `supabase/migrations/20260828000002_create_packages.sql` (id, name, slug UNIQUE, description, features jsonb, price numeric, timestamps).
  - *Files*: `supabase/migrations/20260828000002_create_packages.sql`
  - *Depends on*: none
  - *Tests*: integration `tests/integration/catalog.test.ts` (anon SELECT ok; admin insert ok)
  - *Acceptance*: table exists; `slug` UNIQUE enforced; anon can SELECT; insert-collision returns 23505.

- [x] **WU1-2** Create `templates` table (with `definition_ref text not null`) + trigger in `supabase/migrations/20260828000003_create_templates.sql` + comment noting app-side registry validation (no FK).
  - *Files*: `supabase/migrations/20260828000003_create_templates.sql`
  - *Depends on*: none
  - *Tests*: integration `tests/integration/catalog.test.ts`
  - *Acceptance*: `definition_ref` required; anon can SELECT; comment documents registry mapping.

- [x] **WU1-3** Create `package_templates` M:N junction (PK (package_id,template_id), ON DELETE CASCADE) in `supabase/migrations/20260828000004_create_package_templates.sql`.
  - *Files*: `supabase/migrations/20260828000004_create_package_templates.sql`
  - *Depends on*: WU1-1, WU1-2
  - *Tests*: integration — junction rows joinable; cascade delete verified.
  - *Acceptance*: composite PK; FK cascade both directions; anon can SELECT for availability lookup.

- [x] **WU1-4** RLS for catalog: `packages`/`templates` anon SELECT + authenticated admin write policies; `package_templates` anon SELECT + admin write (mirror design §4 pattern).
  - *Files*: appended to `supabase/migrations/20260828000008_rls_commercial.sql`
  - *Depends on*: WU1-1..WU1-3
  - *Tests*: `tests/integration/rls-matrix.test.ts` (extend: anon reads catalog; anon cannot INSERT).
  - *Acceptance*: anon SELECT returns rows; anon INSERT denied (42501); admin CRUD ok.

- [x] **WU1-5** Seed Básico/Premium packages + Basic Event/Editorial templates + mapping in `supabase/migrations/20260828000010_seed_catalog.sql` (idempotent; `definition_ref` validated against `src/templates/registry.ts` keys during authoring).
  - *Files*: `supabase/migrations/20260828000010_seed_catalog.sql`
  - *Depends on*: WU1-4
  - *Tests*: integration — seeded rows visible to anon; `package_templates` links exist.
  - *Acceptance*: 2 packages + 2 templates + junction rows present after apply; re-apply idempotent.

## WU-2: Commercial tables (private-first)

- [x] **WU2-1** Create `customers` table + trigger in `supabase/migrations/20260828000011_create_customers.sql` (id, name, email/phone CHECKs, timestamps).
  - *Files*: `supabase/migrations/20260828000001_create_customers.sql`
  - *Depends on*: none
  - *Tests*: `tests/integration/rls-matrix.test.ts` (anon no access)
  - *Acceptance*: table exists; anon SELECT/INSERT denied (42501).

- [x] **WU2-2** Create `orders` table + FKs + `order_status` CHECK + trigger in `supabase/migrations/20260828000012_create_orders.sql` (total numeric NOT NULL, deposit_amount, currency default 'COP').
  - *Files*: `supabase/migrations/20260828000005_create_orders.sql`
  - *Depends on*: WU2-1, WU1-1
  - *Tests*: integration — anon no access; admin insert ok; CHECK rejects bad status.
  - *Acceptance*: FKs enforce; currency defaults COP; anon denied.

- [x] **WU2-3** Create `projects` table + FKs + `project_status` CHECK + **UNIQUE slug index** `idx_projects_slug_unique` + indexes + trigger in `supabase/migrations/20260828000013_create_projects.sql` (keeps package_id + template_id denormalization).
  - *Files*: `supabase/migrations/20260828000006_create_projects.sql`
  - *Depends on*: WU2-2, WU1-1, WU1-2
  - *Tests*: integration — UNIQUE slug enforced (23505 on dup); anon no table access.
  - *Acceptance*: slug UNIQUE; status CHECK; anon denied table-level.

- [x] **WU2-4** ALTER `events` in `supabase/migrations/20260828000014_alter_events_add_project.sql`: add `project_id` FK (ON DELETE CASCADE) + idx, `type/celebrant/date/time/location` columns, `invitation_config jsonb not null default '{}'`, idempotent; grant SELECT(project_id) to anon (CHAR-002-safe).
  - *Files*: `supabase/migrations/20260828000007_alter_events_add_project.sql`
  - *Depends on*: WU2-3
  - *Tests*: integration — `project_id` anon-readable; `invitation_config` NOT granted to anon.
  - *Acceptance*: columns added; FK cascade; only `project_id` anon-exposed; `draft_config` retained.

- [x] **WU2-5** Private-first RLS for `customers`/`orders`/`projects` + `projects` anon published-read policy + column grant; create `published_invitations` view (`security_invoker=true`, UNION ALL legacy events) + anon grant — in `supabase/migrations/20260828000015_private_rls_view.sql`.
  - *Files*: `supabase/migrations/20260828000008_rls_commercial.sql`
  - *Depends on*: WU2-1..WU2-4
  - *Tests*: `tests/integration/rls-matrix.test.ts` (draft project → 0 rows to anon via view; only published_config exposed, never invitation_config); `tests/integration/published-invitations.test.ts` (new).
  - *Acceptance*: anon sees only `status='published'` rows; column-level no-leak of draft; legacy `events.slug` resolves via UNION ALL.

## WU-3: Slug collision fix

- [x] **WU3-1** Extend `src/lib/slug.ts` with `generateUniqueProjectSlug(base, existsFn?)`: base=`generateSlug(input)`; loop `base`, `base-2`, `base-3`; `existsFn` is a short-circuit only, not authoritative.
  - *Files*: `src/lib/slug.ts`, reuse `generateSlug`/`isBlockedSlug`
  - *Depends on*: none
  - *Tests*: `src/lib/slug.test.ts` (unit, hermetic `pnpm test`) — sequence `salome-port`,`-2`,`-3`; deterministic mock existsFn; never trusts pre-check.
  - *Acceptance*: suffix sequence correct; handles base already-N; returns string per call.

## WU-4: RPC create_project_draft

- [x] **WU4-1** Write `create_project_draft(...)` RPC in `supabase/migrations/20260828000016_rpc_create_project_draft.sql`: atomic inserts customer→order(draft)→project(draft)→event(draft) with slug-suffix loop on 23505; `SECURITY INVOKER` (Decision #1 — minimum privilege; sole privileged caller is the service-role client); execute revoked from anon/public, granted service_role + authenticated.
  - *Depends on*: WU2-1..WU2-4, WU3-1 (suffix algorithm mirrored in SQL)
  - *Tests*: `tests/integration/rpc-create-project-draft.test.ts` — happy path 4 rows draft; 23505→`-2`; P0001 + rollback; anon denied.
  - *Acceptance*: all-or-nothing; slug collision auto-suffixed; RPC unreachable from anon.

## WU-5: Server Action + form

- [x] **WU5-1** Add `createProjectDraft` Server Action in `src/lib/actions/events.ts`: reuse `submitServiceRequest` safeguards (idempotency/rate-limit/honeypot), `assertLocalNoviStack()`, validate RHF+zod payload, validate `definition_ref` against `templateRegistry` (`src/templates/registry.ts`), call `create_project_draft` via `createServiceRoleClient()`; return `{projectId, slug, secureDraftLink}`.
  - *Files*: `src/lib/actions/events.ts`, reuse `src/lib/actions/service-requests.ts`, `src/lib/supabase/server.ts`
  - *Depends on*: WU4-1
  - *Tests*: integration `tests/integration/create-project-draft.test.ts` (service-role path); unit for zod schema.
  - *Acceptance*: action creates customer+order+project(draft)+event(draft); status='draft'; invalid `definition_ref` rejected.

- [x] **WU5-2** Build public RHF+zod form island: package select → templates filtered by `package_templates` → structured event fields (`type/celebrant/date/time/location`) + `InvitationConfig` blob (editor `updateSection`/`updateRootValue` semantics, bootstrap from `getTemplate(id).defaultConfig`) → `event.invitation_config`; submit to `createProjectDraft`.
  - *Files*: new `src/app/request/ProjectForm.tsx` (+ zod schema in `src/lib/validation/project.ts`), reuse `RequestForm.tsx`, `src/lib/editor/fieldValues.ts`
  - *Depends on*: WU5-1
  - *Tests*: e2e `e2e/create-project-draft.spec.ts` — form → draft; 404 while draft; collision yields distinct URLs; legacy `/[slug]` resolves.
  - *Acceptance*: end-to-end draft created; template list limited to package; structured + blob both persisted.

## WU-6: Public routing

- [x] **WU6-1** Update `src/app/[slug]/page.tsx` to resolve `projects.slug` via `published_invitations` (anon client), `migrateConfig` + `InvitationConfigSchema.safeParse`, `getRenderer(template_key)` (no template-id literals); keep legacy `events.slug` resolution via view UNION ALL; `isBlockedSlug` first.
  - *Files*: `src/app/[slug]/page.tsx`, `src/lib/public-invitation.ts` (read-boundary parse helper), reuse `InvitationRenderer.tsx`, `registry.ts`
  - *Depends on*: WU2-5, WU5-2
  - *Tests*: unit `src/lib/public-invitation.test.ts` (boundary parse: valid/v0/malformed/non-object/permissive); e2e `e2e/slug-routing.spec.ts` (published project renders, legacy event resolves, collision slugs resolve to own content). Draft → 404 kept in `e2e/create-project-draft.spec.ts` (WU-5).
  - *Acceptance*: draft project → 404; published renders via definition_ref; no draft leak.

## WU-7: Tests & verify

- [x] **WU7-1** RLS matrix: extend `tests/integration/rls-matrix.test.ts` — anon no-read private tables, anon reads catalog, `published_invitations` no-leak (only published_config), draft invisible.
  - *Files*: `tests/integration/rls-matrix.test.ts`
  - *Depends on*: WU2-5
  - *Tests*: run `pnpm test:integration`.
  - *Acceptance*: all assertions green; 0 draft rows to anon.

- [x] **WU7-2** Atomicity + slug retry integration: `tests/integration/create-project-draft.test.ts` (WU4-1) — failure rolls back all; 23505 yields `-2`.
  - *Files*: `tests/integration/create-project-draft.test.ts`
  - *Depends on*: WU4-1
  - *Tests*: `pnpm test:integration`.
  - *Acceptance*: rollback verified; retry suffix verified.

- [x] **WU7-3** E2E suite: `e2e/create-project-draft.spec.ts` form→draft, 404-while-draft, collision distinct URLs, legacy slug. Run `pnpm test:e2e` + `pnpm lint` + `pnpm tsc --noEmit`.
  - *Files*: `e2e/create-project-draft.spec.ts`
  - *Depends on*: WU5-2, WU6-1
  - *Tests*: `pnpm test:e2e`.
  - *Acceptance*: all 6 e2e specs green; lint/tsc clean.

### Implementation Order
WU-1/2 (schema + RLS) are the foundation; WU-3 (slug lib) is independent and can land with WU-2's UNIQUE index; WU-4 RPC depends on both; WU-5 action/form depends on WU-4; WU-6 routing depends on WU-2 view + WU-5; WU-7 verifies each slice before stacking the next PR. Each PR is independently reviewable (≤400 lines when split per work unit).

### Next Step
Apply is gated: `Decision needed before apply: Yes` (delivery_strategy=ask-always, 400-line budget exceeded → chained/stacked PRs). Recommend confirming the stacked-to-main chain strategy, then proceed slice-by-slice via sdd-apply.
