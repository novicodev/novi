# Documentation Review Report: 072-client-onboarding

**Date**: 2026-09-01
**Reviewer**: sdd-doc-review (automated)

## Actions Performed

### Architecture Documentation
- **File**: `docs/adr/0010-client-continuous-onboarding.md`
  - **Action**: Created
  - **Summary**: Recorded the V2 brief boundary, linear append after event branching, read-only review snapshot, server-owned bounded asset upload, atomic creation, and the distinction between public submission and the admin workspace.
- **Existing ADR coherence**: `ADR-0008` remains authoritative for event answers and the derived invitation projection. `ADR-0009` remains authoritative for project brief ownership, lifecycle independence, and admin collaboration. ADR-0010 extends those decisions and does not supersede either one.

### ADR
- **Status**: Created
- **File**: `docs/adr/0010-client-continuous-onboarding.md`
- **Title**: Continuous Client Onboarding (Event Intake, Brief, Assets, Review)
- **Rationale**: The proposal introduces a durable cross-domain boundary: client-submitted design intent and assets must enter the existing project model without mixing `form_answers`, `project_briefs.content`, or invitation configuration, and without opening project Storage to anonymous clients.

### Feature Documentation
- **File**: `features/projects/README.md`
  - **Action**: Updated
  - **Summary**: Distinguished the public continuous onboarding submission from the admin-only workspace; documented the V2 brief, review snapshot, server-owned asset staging, project-prefix containment, and public route.
- **File**: `features/invitations/README.md`
  - **Action**: Updated
  - **Summary**: Extended the public onboarding capability and flow with `Design brief → Assets → Review`; documented that brief content is separate from event answers and that invitation rendering/publication remain unchanged.

### Other Documentation
- **Files**: None
  - **Action**: No changes
  - **Summary**: README and existing specs were reviewed for contract coherence. The proposal does not mark them for update, so no additional documentation was generated in this phase.

## Contract Review Findings

- `EventFormDefinition` and `ProjectBriefDefinition` are now explicitly described as separate registries. The event-only navigation graph remains the source of event reachability.
- The documentation now distinguishes the public, narrowly scoped onboarding submit action from admin-gated project workspace and collaboration actions. Anonymous access to `project-assets` is not broadened.
- Existing invitation asset paths under `events/{eventId}/...`, invitation publication, and `invitation_config` projection semantics remain unchanged.
- The related specs were reviewed but intentionally not edited: detailed V2 fields, upload lifecycle, public action authorization, and atomic RPC semantics belong in `sdd-spec`/`sdd-design`, not in this review phase.

## Risks and Recommendations

1. **Staging ambiguity**: the proposal mentions memory/FormData staging, while the asset state is still described as `pending`/`complete`. The spec phase should define whether files are only submitted at the final step or can survive retries/reloads.
2. **Authorization contract**: the spec/design should name the exact public action boundary, rate limits, idempotency behavior, and how a pre-creation request is prevented from selecting another project's prefix.
3. **Atomicity limits**: the design should define the order of project creation, object upload, metadata insert, and cleanup, including timeout and retry behavior for five 10 MB files.
4. **V2 compatibility**: the spec should define the complete bounded field vocabulary, requiredness, max lengths/items, version resolution, and how legacy V1 briefs render in the admin workspace.
5. **Verification coverage**: integration tests should cover anon/non-admin/admin Storage and RPC matrices, traversal and MIME/size rejection, cleanup after metadata failure, separated persistence, and unchanged invitation publication paths. E2E should cover back-navigation, review, failed submission, and successful project creation.

## Summary

- Architecture docs changed: 1 ADR created
- ADRs created: 1
- Feature docs changed: 2
- Other docs changed: 0
- Specs changed: 0 (reserved for the next SDD phases)
