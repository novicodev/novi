# Delta for commercial-hierarchy

## ADDED Requirements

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