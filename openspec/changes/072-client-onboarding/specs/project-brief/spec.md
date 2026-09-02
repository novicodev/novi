# Delta for project-brief

## MODIFIED Requirements

### Requirement: Declarative Definition Validation

`ProjectBriefDefinition` MUST be a separate, strict, versioned registry describing stable field identity, control/type, requiredness, closed vocabularies, limits, and version. V1 (`brief-v1`) MUST remain resolvable for legacy reads. V2 MUST define bounded fields for visual preferences, palette, typography, references, desired elements, avoided elements, and free-form style guidance. Server writes MUST resolve the submitted id/version, validate against that exact definition, and fail closed when unavailable, stale, or mismatched.
(Previously: Definitions were separate and versioned, but only the placeholder V1 contract was required.)

#### Scenario: V2 content validates by field contract
- GIVEN a registered V2 definition and content with allowed values and limits
- WHEN the server validates it
- THEN validation succeeds and unknown fields, bad types, overlong values, and excess items are rejected

#### Scenario: Unknown or stale definition is not persisted
- GIVEN content references an unavailable or unsupported definition version
- WHEN the server validates the write
- THEN it returns a definition error and persists nothing

#### Scenario: Legacy V1 remains readable
- GIVEN an existing brief identifies `brief-v1`
- WHEN the workspace resolves its definition
- THEN it renders the V1 title/summary contract without backfilling or rewriting the row

### Requirement: Creation and Compatibility Boundary

The single create-project flow MUST collect event intake, then V2 project brief, optional assets, and review. Its backend transaction MUST create `Project`, `Event` with raw `form_answers`, `ProjectBrief` with separately validated `content`, asset metadata, and creation activity separately. Brief content MUST NOT write `form_answers`, `invitation_config`, `draft_config`, or published snapshots. Existing empty answers and briefs remain valid; no backfill is allowed.
(Previously: Creation collected event intake, brief, and review, without the client V2/assets stages.)

#### Scenario: Brief is stored separately from event answers
- GIVEN a valid client submission containing similarly named event and brief fields
- WHEN creation commits
- THEN brief fields exist only in `project_briefs.content` and event answers remain the submitted event tree

#### Scenario: Existing project has no brief
- GIVEN a pre-change project with event data but no brief
- WHEN an admin opens the workspace
- THEN it shows an empty brief state and leaves all existing event data unchanged
