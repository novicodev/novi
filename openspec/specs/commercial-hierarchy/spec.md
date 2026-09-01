# commercial-hierarchy Specification

## Purpose
Jerarquía comercial de Novi: `customer → order → project → event` como tablas first-class. El flujo público `createProjectDraft` (Server Action + RPC `SECURITY INVOKER` vía service-role) crea la cadena completa de forma atómica y en `draft` (Sprint 1: sin pagos, sin customer auth). RLS private-first: las tablas comerciales son invisibles para anon; la única superficie pública es la vista `published_invitations` (solo `published_config`). Creado vía `sprint1-sales-machine` (2026-08-28). Actualizado vía `event-onboarding` (2026-08-28): `packages.capabilities jsonb` (IDs estructurados que gatean la visibilidad de campos del wizard) + RPC v2 `create_project_draft` (param aditivo `p_form_answers`, `events.template` setea el `definition_ref` seleccionado; SECURITY INVOKER, transacción y grants intactos). Actualizado vía `novi-project-brief-collaboration` (2026-09-01): relaciones project-owned aditivas (`project_briefs`, collaboration records) sin reemplazar orders/events/estado; indicadores de lifecycle independientes (project status sin `published`; evento/invitación dueña de publicación).

## Requirements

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

### Requirement: Packages Capability Matrix

The `packages` table MUST add `capabilities jsonb NOT NULL DEFAULT '[]'` (additive, idempotent migration) holding structured capability IDs (e.g. `["photos","music","logo","rsvp","guests-50"]`). Capability IDs MUST gate wizard field visibility via `filterFormDefinition` (event-onboarding) — unlike `features`, which remains copy display and MUST NOT act as a gate. The seed MUST populate `capabilities` for the existing Básico/Premium packages idempotently (re-apply MUST NOT duplicate or clobber). All packages share the same form; capabilities only filter visibility.

#### Scenario: Seed populates capabilities idempotently

- GIVEN the seed migration applied twice
- WHEN `SELECT capabilities FROM packages` runs
- THEN Básico and Premium carry their structured ID arrays exactly once; re-apply leaves them unchanged

#### Scenario: Capabilities drive field visibility

- GIVEN package Premium with `capabilities` containing `rsvp`
- WHEN `filterFormDefinition(def, capabilities)` runs for the wizard
- THEN the `rsvp`-gated field is visible for Premium and hidden for a package without it

### Requirement: RPC v2 create_project_draft Additive Params

The `create_project_draft` RPC MUST evolve to v2 accepting `p_form_answers jsonb` (additive param alongside the existing `p_invitation_config jsonb`). The RPC MUST remain `SECURITY INVOKER` (NOT `SECURITY DEFINER`, `pg_proc.prosecdef = f`), MUST keep `execute` revoked from `anon`/`public` and granted only to `service_role` (+`authenticated` for ops), with revoke/grant re-verified in migration and integration tests. The single transaction (customer→order→project→event, all-or-nothing, slug retry on 23505) MUST be preserved. `p_form_answers` MUST be persisted into `events.form_answers`; the RPC MUST NOT transform answers — the Server Action passes the already-derived `p_invitation_config`.

#### Scenario: v2 persists answers and config atomically

- GIVEN a valid `p_form_answers` and derived `p_invitation_config`
- WHEN the RPC v2 executes
- THEN `events.form_answers` holds the answers and `events.invitation_config` holds the derived projection; all four rows land atomically in `draft`

#### Scenario: Security posture unchanged

- GIVEN an anon client
- WHEN it attempts to execute `create_project_draft`
- THEN denied (42501 / no such function); `pg_proc.prosecdef = f` re-verified; nothing is created

#### Scenario: Rollback still all-or-nothing

- GIVEN a duplicate slug collision exhausting retries or an invalid template/package
- WHEN the RPC v2 runs
- THEN it raises and rolls back the whole transaction; no partial rows remain

### Requirement: Project-Owned Workspace Relations

The existing `projects` table MUST remain the commercial unit and MUST gain additive relations to the canonical `project_briefs` and collaboration records. These relations MUST NOT replace `orders`, `events`, package/template decisions, or the existing project status contract. Project-owned records MUST be private to admins under the same private-first boundary.

#### Scenario: Relations preserve hierarchy

- GIVEN a project with an order and event
- WHEN a brief, task, activity entry, or asset is added
- THEN each record references the project without changing order, event ownership, or event publication status

#### Scenario: Public hierarchy remains private

- GIVEN an anon client
- WHEN it queries project-owned workspace tables
- THEN no rows or sensitive columns are returned

### Requirement: Independent Lifecycle Indicators

Project lifecycle status MUST be displayed and filtered independently from event/invitation publication status. Project status MUST exclude `published`; event/invitation owns publication. Derived indicators MUST not be writable client fields or alter the existing `published_invitations` surface. Both `approved` plus unpublished and `in_progress` plus published are valid combinations.

#### Scenario: Project and event statuses diverge safely

- GIVEN a project in `review` with a draft event
- WHEN the admin views the project
- THEN both statuses are shown distinctly and the public invitation remains unpublished

#### Scenario: Publication does not change project status

- GIVEN an `in_progress` project with an event ready for publication
- WHEN the invitation is published
- THEN the project remains `in_progress` and only event/invitation publication state changes