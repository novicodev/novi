# project-brief Specification

## Purpose

Canonical project-level brief storage and editing, separate from event onboarding and invitation rendering.

## Requirements

### Requirement: One Current Project Brief

Each project MUST have at most one current `project_briefs` row, enforced by `project_id` as its primary key and foreign key. Stable values belong in typed columns; evolving values belong in one bounded `content` JSON object. `definition_id` and `definition_version` identify the schema, while `revision` identifies the saved data revision for optimistic concurrency. A brief MUST NOT implicitly copy data to event or service-request fields.

#### Scenario: Brief saves current data
- GIVEN an admin saves valid title, summary, dates, and content for a project
- WHEN the write succeeds
- THEN the project has one current row with typed values, bounded content, and an incremented revision

#### Scenario: Revision conflict is rejected
- GIVEN an admin submits a brief using an older revision
- WHEN another save has already advanced the revision
- THEN the write fails without overwriting the current row

### Requirement: Declarative Definition Validation

`ProjectBriefDefinition` MUST be a separate declarative registry describing field identity, type, requiredness, limits, and version. It MUST NOT rename or generalize `EventFormDefinition`. Server writes MUST resolve `definition_id` and `definition_version`, validate content and authorization, and fail closed when the definition is unavailable.

#### Scenario: Invalid content is not persisted
- GIVEN content contains an unknown, malformed, or over-limit field
- WHEN the server validates the write
- THEN it returns field-level errors and persists nothing

### Requirement: Creation and Compatibility Boundary

The single create-project flow MUST collect event intake, then project brief, then review. Its backend transaction MUST create `Project`, `Event` with `form_answers`, `ProjectBrief` with `content`, and the creation activity entry separately. Brief edits MUST NOT write `form_answers`, `invitation_config`, `draft_config`, or published snapshots. Existing empty answers, drafts, invitation assets, and `project_id IS NULL` events remain valid; no backfill is allowed.

#### Scenario: Existing project has no brief
- GIVEN a pre-change project with event data but no brief
- WHEN an admin opens the workspace
- THEN it shows an empty brief state and leaves all existing event data unchanged

## Non-goals

Customer-facing forms, invitation-editor configuration, event-answer replacement, service-request-to-project conversion, synchronization, comments, rich-text attachments, and collaborative editing are deferred.
