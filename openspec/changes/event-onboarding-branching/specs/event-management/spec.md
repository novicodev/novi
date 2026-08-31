# Delta for event-management

## MODIFIED Requirements

### Requirement: Drafts Without form_answers Degrade Gracefully

The system MUST handle pre-branching and pre-onboarding project events without failure. Missing `form_answers`, `definition_id`, version, or route metadata MUST be treated as an empty raw-answer tree and compatible linear/default behavior. Admin review MUST show available derived configuration and an explicit empty/raw-answers state.
(Previously: only missing `form_answers` and minimal configuration were covered.)

#### Scenario: Old draft opens safely

- GIVEN an event created before branching with `form_answers='{}'` and no route metadata
- WHEN admin review or correction loads it
- THEN the derived configuration is shown, the answers view is empty, and linear fallback applies

### Requirement: Unidirectional Deterministic Admin Sync

Admin correction MUST resolve the trusted definition/version and route from `start`, accept edits only to structured inputs and canonical `form_answers`, remove or exclude unreachable branch answers, and deterministically re-derive `invitation_config`. Admin MUST NOT edit both blobs manually.
(Previously: correction was unidirectional but route reachability was unspecified.)

#### Scenario: Admin correction removes stale branch data

- GIVEN an admin changes a decisive answer so a prior branch is unreachable
- WHEN correction is saved
- THEN stale fields are excluded, `form_answers` remains canonical, and the projection is re-derived

#### Scenario: Client route metadata is not trusted

- GIVEN an edit request includes a forged active path
- WHEN the server processes correction
- THEN it re-resolves the route and rejects unreachable fields
