# Delta for event-onboarding

## ADDED Requirements

### Requirement: Brief and Event Answer Separation

`EventFormDefinition`, `events.form_answers`, and the `form_answers -> invitation_config` transform MUST remain authoritative for event onboarding. `ProjectBriefDefinition` and `project_briefs.content` MUST be separate contracts. The single create-project flow MUST collect event intake before the brief, then review both; the backend MUST store `Event.form_answers` and `ProjectBrief.content` separately. A brief save MUST NOT write event answers or invitation configuration.

#### Scenario: Wizard answers remain canonical
- GIVEN a project event created through the guided wizard
- WHEN the project brief is created or edited
- THEN `events.form_answers` remains the raw canonical answer tree and its existing transform remains authoritative

#### Scenario: No implicit mirror
- GIVEN a brief containing similarly named date or host fields
- WHEN it is saved
- THEN no matching key is copied into `form_answers` or `invitation_config`

### Requirement: Legacy Empty Compatibility

Rows with missing or empty `form_answers` MUST continue to degrade to the existing empty state. Adding project briefs MUST NOT require backfilling answers or changing the wizard definition registry.

#### Scenario: Pre-onboarding event remains usable
- GIVEN a project event whose `form_answers` is `{}`
- WHEN an admin opens onboarding-related data
- THEN the existing empty-answer behavior appears and the brief is shown separately

## Non-goals

Renaming/generalizing `EventFormDefinition`, changing answer transforms, synchronizing brief and event data, and converting service requests into projects are out of scope. Existing empty answers and legacy event rows remain compatible.
