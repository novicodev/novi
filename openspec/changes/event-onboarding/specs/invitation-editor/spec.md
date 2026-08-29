# Delta for invitation-editor

## ADDED Requirements

### Requirement: Admin Correction of Project Events (Slice 3)

The admin editor MUST support reviewing and correcting PROJECT events (created by the commercial wizard) from the INPUT side: view the original `form_answers`, correct structured data, and recalculate `invitation_config` via the pure transform — a unidirectional, deterministic sync `form_answers → transform → invitation_config` (ADR-0008 invariant 3). The admin MUST NEVER edit both blobs manually: the editor edits the INPUT (`form_answers` + structured columns), and the system re-derives the OUTPUT (`invitation_config`) through the transform; hand-editing `invitation_config` as a second source of truth is forbidden (a second editor). Template resolution for project events MUST use the join `projects.template_id → templates.definition_ref` (not the `basic-event-v1` default), so definitions/Preview use the correct template. Pre-onboarding drafts without `form_answers` MUST degrade gracefully (see event-management delta).

#### Scenario: Admin corrects an answer and the projection re-derives

- GIVEN a project event with `form_answers` (e.g. guestCount 50) and derived `invitation_config`
- WHEN the admin corrects guestCount to 120 and saves
- THEN `form_answers` updates and the transform recalculates `invitation_config` deterministically; both stay consistent

#### Scenario: Project event resolves the correct template

- GIVEN a project event created with `editorial-calida-v1`
- WHEN the admin opens the editor
- THEN definitions/Preview derive from `editorial-calida-v1` via the `projects.template_id → templates.definition_ref` join, not the hardcoded default

#### Scenario: No manual double-write of blobs

- GIVEN the correction surface showing both `form_answers` and `invitation_config`
- WHEN the admin saves
- THEN only the input side is written; `invitation_config` is re-derived by the transform, never hand-edited alongside

#### Scenario: Draft without answers degrades gracefully

- GIVEN a pre-onboarding project event with `form_answers='{}'`
- WHEN the admin opens the correction surface
- THEN the derived `invitation_config` is shown with an empty-answers state; the flow does not error

### Requirement: Editor Writes Answers Never Config

The editor's correction flow MUST respect the form ≠ editor boundary (ADR-0008 invariant 6): the public wizard writes ANSWERS only; the pure transform is the sole writer of `invitation_config`; the visual editor remains the "exactly how it looks" surface. Slice 3 MUST NOT evolve the editor into a second onboarding input — the correction surface edits answers/structured data, and the transform re-derives the projection.

#### Scenario: Correction surface stays input-side

- GIVEN an admin correcting a project event
- WHEN the correction surface saves
- THEN it writes `form_answers`/structured columns; `invitation_config` changes only as the transform's deterministic output