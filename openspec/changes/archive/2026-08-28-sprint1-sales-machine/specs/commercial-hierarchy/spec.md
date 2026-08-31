# Delta for commercial-hierarchy (new domain — delta IS the full spec)

## ADDED Requirements

### Requirement: Commercial Hierarchy Tables

The system MUST model the commercial hierarchy `customer → order → project → event` as first-class tables with explicit FKs: `orders.customer_id → customers.id`, `orders.package_id → packages.id`, `projects.customer_id → customers.id`, `projects.order_id → orders.id` (explicit FK, NOT inference), `projects.package_id → packages.id`, `projects.template_id → templates.id`, `events.project_id → projects.id` (one project owns its event). `projects.package_id`/`template_id` are intentional denormalization recording the project's production decisions (a customer may buy `Premium` yet later switch template). `orders.total numeric NOT NULL` is the immutable price snapshot at purchase time; `orders.deposit_amount` is nullable until checkout; `orders.currency` defaults to `'COP'`. Statuses are TEXT with CHECK constraints: `project_status` implements `draft` in Sprint 1 (`ready`,`in_progress`,`review`,`approved`,`published` documented for Sprint 2/3); `order_status` implements `draft` (`deposit_paid` Sprint 3, `cancelled` later).

#### Scenario: Staged creation lands all four rows as draft

- GIVEN a customer submits the public form with a valid package/template
- WHEN `create_project_draft` runs
- THEN `customers`, `orders`, `projects`, `events` rows are created; project/order/event all have `status='draft'`; `orders.total` equals the package price at that moment and `orders.currency='COP'`

#### Scenario: Price snapshot is immutable

- GIVEN an order with `total` snapshot created
- WHEN the package `price` changes later
- THEN the existing order's `total` is unchanged (checkout in Sprint 3 uses the snapshot, not the current list price)

### Requirement: Staged Transactional Draft Creation

The public flow MUST create the hierarchy atomically through ONE staged transactional path: the `createProjectDraft` Server Action (reusing `submitServiceRequest` private-first safeguards: idempotency hash, rate-limit, honeypot; plus `assertLocalNoviStack()`) validates the RHF+zod payload, validates `definition_ref` against `templateRegistry`, and calls the Postgres RPC `create_project_draft(...)` via the service-role server client. The RPC MUST be declared `SECURITY INVOKER` (NOT `SECURITY DEFINER`): it does not escalate privileges, runs with caller privileges, and its only caller is the service-role client (`bypassrls`). `execute` on the RPC MUST be revoked from `anon`/`public` and granted only to `service_role` (+`authenticated` for ops). The RPC MUST run all four inserts inside a single transaction — all-or-nothing; any failure rolls back completely. The RPC MUST retry the project insert with the next slug suffix on `unique_violation` (23505).

#### Scenario: Atomic all-or-nothing creation

- GIVEN an invalid `template_id`/`package_id` or a package↔template mismatch
- WHEN `create_project_draft` executes
- THEN it raises `P0001` and rolls back the whole transaction (customer count returns to 0); no partial rows remain

#### Scenario: RPC unreachable from anon

- GIVEN an anon client
- WHEN it attempts to execute `create_project_draft`
- THEN denied (42501 / no such function) and nothing is created; `pg_proc.prosecdef = f` (SECURITY INVOKER) verified

#### Scenario: Double-submit bounded by rate limit

- GIVEN a repeated submit from the same fingerprint
- WHEN the Server Action safeguard runs
- THEN the idempotency hash feeds the rate-limit fingerprint (3/600s per fingerprint); honeypot submissions are rejected (`ABUSE_REJECTED`)

### Requirement: Private-First Commercial Access

`customers`, `orders`, `projects` MUST be private: anon gets NO table-level grant and 0 rows (admin-only RLS via `app_metadata.role='admin'`); the service-role client bypasses RLS for inserts. `packages`/`templates`/`package_templates` are catalog → anon SELECT only. On `events`, ONLY `project_id` is anon-granted (CHAR-002-safe, non-sensitive FK); `invitation_config`/`draft_config`/`published_config` MUST never be anon-readable by direct query. The public read path MUST expose exclusively `events.published_config` through the `published_invitations` view (`security_invoker = true`) joined from `projects` (status `published`); a draft project MUST return 0 rows to anon.

#### Scenario: Draft project invisible to anon

- GIVEN a project with `status='draft'` (Sprint 1 state)
- WHEN anon queries `published_invitations` or `projects`
- THEN 0 rows returned; `invitation_config` remains unreadable (42501 on direct select)

#### Scenario: View exposes only published_config

- GIVEN a published project
- WHEN anon reads `published_invitations`
- THEN the row carries `slug`, `published_config`, `template_key` (= `definition_ref`), `project_id`, `event_id` — never `invitation_config` or `draft_config`; `security_invoker = true` and `is_updatable = NO`

#### Scenario: Legacy events remain readable

- GIVEN a legacy event row with `project_id IS NULL` and `status='published'`
- WHEN anon queries `published_invitations`
- THEN it resolves through the view's `UNION ALL` legacy branch (`events.slug` + `events.published_config` + `events.template`)