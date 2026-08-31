# Delta for event-management

## ADDED Requirements

### Requirement: Project Ownership and Celebration Columns

The `events` table MUST evolve to be owned by a `projects` row and to carry structured celebration data. `events.project_id uuid REFERENCES projects(id) ON DELETE CASCADE` MUST be added (nullable — legacy rows keep `project_id NULL` and remain admin-editor events) plus an index `idx_events_project_id`. Structured, queryable/filterable columns MUST be added: `type`, `celebrant`, `date` (date), `time` (time), `location`. A new editable declarative blob column `invitation_config jsonb NOT NULL DEFAULT '{}'` MUST be added: it carries the `InvitationConfig` (hero/parents/story/etc.) built by the NEW commercial flow (`createProjectDraft`), bootstrapped from `getTemplate(id).defaultConfig` and mutated with editor `updateSection`/`updateRootValue` semantics. `published_config` remains the gated public snapshot for BOTH flows. The legacy `draft_config` column MUST be retained for the admin editor until a later change backfills `draft_config → invitation_config` and drops it. CHAR-002-safe exposure: ONLY `project_id` is granted to anon; `invitation_config`/`draft_config`/`published_config` MUST never be anon-readable by direct query.

#### Scenario: New flow writes invitation_config

- GIVEN a project-created event via `create_project_draft`
- WHEN the RPC inserts the event
- THEN `project_id` links to the project, structured celebration columns hold the form's `type/celebrant/date/time/location`, `invitation_config` holds the declarative blob, and `status='draft'`

#### Scenario: Legacy rows unaffected

- GIVEN pre-existing events with `project_id IS NULL`
- WHEN the evolution migration runs (idempotent `add column if not exists`)
- THEN rows keep working through the admin editor (`draft_config` untouched); legacy invites resolve publicly via the `published_invitations` view's UNION ALL branch

#### Scenario: Anon reads only project_id

- GIVEN an anon client
- WHEN it selects from `events`
- THEN only `project_id` is readable; `select("invitation_config")` is denied (42501) — no draft blob leaks

### Requirement: invitation_config joins the blob contract (MODIFIED — Dual JSONB with Zod Single Source)

The system MUST store THREE blob roles on `events`: `draft_config JSONB NOT NULL DEFAULT '{}'` (legacy admin-editor editable), `invitation_config JSONB NOT NULL DEFAULT '{}'` (new-flow editable declarative blob), and `published_config JSONB` (gated public snapshot). The contract `InvitationConfigSchema` MUST remain the single source of truth validated in Server Actions, Editor, Renderer, and the new commercial form — both editable blobs are written and validated against the same schema. `published_config` MUST continue to be the only blob the public read path projects.

#### Scenario: New blob writes validate Zod

- GIVEN `invitation_config` with `hero.title=""`
- WHEN the commercial form validates before submit
- THEN it is rejected by `InvitationConfigSchema`; the RPC is never called

#### Scenario: Public page still reads only published_config

- GIVEN `published_config` válido y `invitation_config`/`draft_config` modificados sin publicar
- WHEN se lee `/[slug]`
- THEN la query proyecta solo `published_config` y no expone ningún blob editable