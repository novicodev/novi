# Delta for event-management

## ADDED Requirements

### Requirement: form_answers Canonical Answers Column

The `events` table MUST add a fourth blob role: `form_answers jsonb NOT NULL DEFAULT '{}'` (additive, idempotent migration; no data migration — pre-existing rows read `'{}'`). `form_answers` MUST be the CANONICAL representation of what the client responded — NOT a cache of `invitation_config` (ADR-0008 invariant 1). It MUST be private: NEVER granted to anon (CHAR-002 pattern — only `project_id` is anon-granted), and the `published_invitations` view (security_invoker) MUST NOT project it. The blob role ordering on `events` MUST be documented: `draft_config` (legacy editor, to be backfilled/dropped), `invitation_config` (derived render projection), `published_config` (gated public snapshot), `form_answers` (canonical raw answers).

#### Scenario: Migration adds form_answers idempotently

- GIVEN the migration applied twice
- WHEN `SELECT form_answers FROM events` runs
- THEN the column exists once; pre-existing rows return `'{}'`; re-apply does not fail

#### Scenario: form_answers no-fuga for anon

- GIVEN a project event with populated `form_answers` and an anon client
- WHEN anon selects `form_answers` (direct or via the `published_invitations` view)
- THEN denied (42501) or absent from projection — no onboarding answer leaks; `project_id` remains the only anon-readable `events` column

#### Scenario: security_invoker view keeps the surface narrow

- GIVEN the `published_invitations` view (`security_invoker = true`)
- WHEN anon reads a published project
- THEN the projection carries `published_config`, `slug`, `template_key`, `project_id`, `event_id` only — `form_answers` is never projected

### Requirement: Drafts Without form_answers Degrade Gracefully

The system MUST handle project events created before this change (no `form_answers`, minimal `invitation_config`) without failure: the admin review/correction surface MUST degrade gracefully when answers are absent (show the derived config; treat `form_answers='{}'` as "no raw answers recorded"). No backfill migration is required.

#### Scenario: Pre-onboarding draft reviewed without answers

- GIVEN a pre-change project event with `form_answers='{}'`
- WHEN the admin review surface loads it
- THEN the derived `invitation_config` is shown and the answers view renders empty state instead of erroring

### Requirement: events.template Correct for Project Events

The `create_project_draft` RPC MUST set `events.template` from the SELECTED template's `definition_ref` (resolved from `projects.template_id → templates.definition_ref`), NOT the hardcoded default `basic-event-v1`. Project events MUST therefore carry the template key the customer actually chose, so the admin list/editor and public resolution use the correct template. The legacy `createEvent` path (TemplateIdSchema validation) MUST remain unchanged.

#### Scenario: Project event carries selected template

- GIVEN a draft created with package Premium and template `editorial-calida-v1`
- WHEN the RPC inserts the event
- THEN `events.template = 'editorial-calida-v1'` (not `basic-event-v1`); admin list and editor resolve the editorial definitions

#### Scenario: Legacy path unchanged

- GIVEN a legacy event created via `createEvent`
- WHEN the template column is read
- THEN validation via `TemplateIdSchema` and the CHECK constraint still apply exactly as before