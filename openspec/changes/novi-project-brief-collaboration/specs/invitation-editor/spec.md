# Delta for invitation-editor

## ADDED Requirements

### Requirement: Invitation Editor Compatibility Boundary

The project workspace MUST NOT replace the invitation editor or make `project_briefs.content` an editor configuration source. Legacy `draft_config`, `invitation_config`, published snapshots, invitation assets, and the existing project-event correction flow MUST remain available to authorized admins. Brief edits MUST NOT bridge into invitation data. Event/invitation publication owns published state independently from project approval.

#### Scenario: Brief edit leaves legacy draft intact
- GIVEN a project event with an editable legacy draft
- WHEN an admin edits only the project brief
- THEN `draft_config`, invitation assets, and the editor's template resolution remain unchanged

#### Scenario: Invitation correction remains answer-driven
- GIVEN an admin corrects project-event onboarding data in the invitation editor
- WHEN the correction is saved
- THEN the existing answer-to-projection flow applies and the project brief is not silently rewritten

## Migration and Non-goals

No draft backfill, blob rename, asset-path migration, editor redesign, generic adapter, or project publication state is permitted in this change. Public publication behavior remains governed by the existing event/invitation published snapshot contract, including legacy `events/{eventId}/...` assets and routes.
