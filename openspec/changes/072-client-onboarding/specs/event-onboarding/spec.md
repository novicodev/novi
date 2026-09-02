# Delta for event-onboarding

## MODIFIED Requirements

### Requirement: Guided Submission Pipeline

`createProjectDraft` v2 and the client onboarding submission MUST validate the full event answers tree against `EventFormAnswersSchema`, preserve honeypot, idempotency, rate-limit, and stack guards, re-resolve the registered event route server-side, run pure transforms server-side, re-validate `InvitationConfigSchema` at its strict boundary, and persist `p_form_answers` separately from brief content and assets. Invalid or unreachable answers MUST prevent the RPC and all creation side effects.
(Previously: the pipeline validated and persisted event intake without the continuous client brief/assets payload.)

#### Scenario: Valid event answers retain existing semantics
- GIVEN a valid answers tree from the continuous wizard
- WHEN the server submits it
- THEN structured event columns and derived `invitation_config` are produced exactly by the existing pure transforms, with raw `form_answers` preserved

#### Scenario: Invalid or unreachable answers are rejected
- GIVEN an answer fails the schema or belongs to an unreachable branch
- WHEN final server validation runs
- THEN it returns an error before the creation RPC and does not persist a project

### Requirement: Brief and Event Answer Separation

`EventFormDefinition`, `events.form_answers`, and the `form_answers → invitation_config` transform MUST remain authoritative for event onboarding. `ProjectBriefDefinition` and `project_briefs.content` MUST remain separate contracts, including in the single client wizard. The backend MUST store event answers and brief content separately; brief values MUST NOT enter `form_answers`, `invitation_config`, `draft_config`, or published snapshots.
(Previously: separation applied to admin brief creation and the earlier guided flow.)

#### Scenario: Client brief does not alter event projection
- GIVEN a client submits a brief containing date, host, palette, or style values
- WHEN the project is created
- THEN only event answers drive event columns and invitation projection; the brief remains in `project_briefs.content`

#### Scenario: Legacy empty answers remain compatible
- GIVEN an existing event has `{}` or no `form_answers`
- WHEN an admin reads onboarding data
- THEN empty-answer behavior remains unchanged and no backfill is required
