# Documentation Review Report: novi-project-brief-collaboration

**Date**: 2026-08-30
**Reviewer**: sdd-doc-review (automated)
**Mode**: openspec + Engram replica; review-only per repository convention. No product code or existing documentation was modified in this phase.

## Executive Summary

The proposal's documentation impact is directionally correct but needs a more precise
document map before implementation. This change adds a new canonical project-level
brief and internal collaboration boundary; it is not only an extension of the existing
event editor, onboarding answers, or commercial hierarchy. A new ADR is warranted for
that boundary, while the existing commercial, event, onboarding, invitation-editor, and
private-first documents need targeted cross-references and invariant updates.

The repository convention established by earlier doc reviews is review-only: required
documentation changes are listed here and should be executed in `sdd-apply` slices, not
written during this phase. The requested project/admin feature documentation also lacks
a concrete path and must be resolved before the apply tasks are finalized.

## Proposal Checklist Parse

| Item | Proposal says | Disposition |
|---|---|---|
| No changes required | Unchecked | Not applicable |
| ADR | Brief ownership, structured/JSON boundary, admin-only security | **Required; create a new ADR** |
| Project/admin feature documentation | Update when implemented | **Required; target path must be named** |

## Repository Architecture Reviewed

- `docs/adr/0007-commercial-data-model.md` owns `customer → order → project → event`, project status, and the commercial distinction between projects and events.
- `docs/adr/0008-canonical-event-info-capture.md` owns `form_answers` as canonical onboarding input and `invitation_config` as its derived render projection.
- `docs/adr/0004-private-first-intake-separated-from-events.md` owns the separation between `service_requests` and event production plus the admin security prerequisite.
- `openspec/specs/commercial-hierarchy/spec.md` and its README define current project ownership, status, and private-first commercial access.
- `openspec/specs/event-management/spec.md` defines legacy events, project-owned events, four event blobs, and the public publication boundary.
- `openspec/specs/invitation-editor/spec.md` defines legacy draft editing and the project-event correction flow.
- `openspec/specs/event-onboarding/spec.md` and `public-event-onboarding/spec.md` define canonical onboarding answers and the wizard-to-project handoff.
- `features/invitations/README.md` is the only existing feature README and currently documents the invitation lifecycle, onboarding, and admin correction surface.
- `README.md` contains the architecture overview, current data model, routes, testing, rollback, and documentation index.

## Findings by Document

### 1. New ADR required: `docs/adr/0009-project-brief-and-internal-collaboration.md`

- **Action**: Create during `sdd-apply` using the repository ADR template.
- **Decision to record**: `project_briefs` is the canonical project brief; it is not a
  copy of `events.form_answers`, `events.invitation_config`, or
  `service_requests.message`.
- **Boundary to record**: stable/filterable fields belong in typed columns; evolving
  brief content is one bounded `content jsonb` validated by `ProjectBriefDefinition`.
- **Security to record**: the MVP workspace is admin-only, with server-side action and
  transition validation plus deny-by-default anon/non-admin access. Future memberships,
  project RBAC, and realtime collaboration remain out of scope.
- **Lifecycle to record**: `projects.status` is distinct from `events.status`; status
  transitions are explicit and server-validated.
- **Compatibility to record**: project-to-event handoff is an explicit adapter with
  provenance; existing `events.project_id IS NULL` rows, invitation blobs, and
  `events/{eventId}/...` asset paths remain unchanged.
- **Why new rather than amending ADR-0007/0008**: ADR-0007 records the commercial
  hierarchy and ADR-0008 records onboarding answer ownership. This change introduces a
  separate operational workspace and collaboration data boundary that neither ADR owns.
  The new ADR should relate to both rather than duplicate their decisions.

### 2. `openspec/specs/commercial-hierarchy/spec.md` and README

- **Action**: Update in the later spec/documentation slice, not in this review-only
  phase.
- Clarify that project lifecycle status and event publication status are independent,
  including the allowed project transition graph and who may perform transitions.
- Add the project-brief relationship without making `project_briefs` a replacement for
  `projects`, `events`, or `form_answers`.
- Document that project assets and collaboration records are project-owned but do not
  change the public `published_invitations` surface.
- Add the admin-only access invariant and the distinction between application gate,
  server-side validation, and database RLS.

### 3. `openspec/specs/event-management/spec.md`

- **Action**: Targeted clarification required.
- Preserve the existing event publication contract and explicitly state that a project
  brief does not write `draft_config`, `invitation_config`, `published_config`, or
  `form_answers` implicitly.
- Preserve legacy events with `project_id IS NULL` and the existing
  `events/{eventId}/...` invitation asset paths.
- Define the adapter/provenance boundary for any explicit project-to-event handoff so
  future implementers do not infer a second brief-to-invitation synchronization path.

### 4. `openspec/specs/invitation-editor/spec.md` and `features/invitations/README.md`

- **Action**: Targeted clarification required; no invitation redesign.
- State that the new project workspace is not a replacement for the legacy invitation
  editor and does not make `project_briefs.content` an editor config source.
- Preserve legacy drafts, invitation assets, `draft_config` behavior, and the existing
  `form_answers → transform → invitation_config` correction flow for project events.
- Document the boundary between editing project brief data and editing the invitation
  projection. Any explicit adapter must be the only documented bridge.
- The existing feature README is currently invitation-focused; add a concise cross-link
  to the project/admin feature documentation rather than duplicating all workspace
  behavior there.

### 5. `openspec/specs/service-request-intake/spec.md` and ADR-0004

- **Action**: Targeted clarification required if the implementation exposes request-to-
  project brief handoff.
- Keep `service_requests` as the intake record and state that its message is not the
  canonical project brief.
- Document the explicit adapter and provenance fields/semantics, including whether a
  brief can be created from a request more than once and how the source request is
  identified.
- Preserve the existing private-first rule: public intake cannot read or mutate briefs,
  projects, events, tasks, activity, or assets.
- ADR-0004 should receive a related-ADR cross-reference, not a new ownership decision.

### 6. New project/admin feature documentation path

- **Action**: Create during `sdd-apply`, after the path is confirmed.
- Recommended path: `features/projects/README.md` because the existing feature index is
  domain-oriented and currently has only `features/invitations/README.md`.
- It should document the admin routes, brief editing, status transitions, tasks,
  append-only activity, project asset metadata/path rules, server actions, validation,
  authorization, empty states, and the Astro-reusable API boundary.
- It must explicitly distinguish project status from event status and identify which
  data is canonical versus derived.
- The proposal should name this path; “project/admin feature documentation” is too vague
  for reliable downstream tasks.

### 7. `README.md`

- **Action**: Conditional, after implementation stabilizes the routes and data model.
- Update the architecture diagram/data model, admin route inventory, project brief and
  collaboration flow, security boundary, testing commands/fixtures, and documentation
  index if the new workspace is part of the supported repository surface.
- Do not document speculative memberships, RBAC, realtime, comments, notifications,
  automation, payments, or CRM because the proposal excludes them.
- The current README already states that `service_requests` is separate from events and
  that project events use `form_answers`; those statements must remain true after this
  change and should be amended rather than replaced.

## Missing Documentation Requirements

- The proposal names new capabilities (`project-workspace`, `project-brief`, and
  `project-collaboration`) but does not name their spec paths. The `sdd-spec` phase must
  create three capability specs or explicitly justify combining them.
- The status transition graph is not specified. Documentation must define allowed
  states, terminal/reversible transitions, invalid-transition behavior, and whether
  event publication can proceed independently.
- The canonical shape and versioning rules for `ProjectBriefDefinition` are only
  conceptual. The spec must define definition/version compatibility, validation error
  behavior, and the bounded `content` contract.
- The adapter/provenance contract is not defined. Documentation must identify source
  record, source version/timestamp, actor, and whether the adapter is one-way and
  repeatable.
- Task ownership semantics are incomplete: optional `assignee_user_id` needs behavior
  for reassignment, deleted users, and whether it is informational or authorization.
- Append-only activity needs a minimum event schema, actor identity, allowed event
  types, ordering/timestamp behavior, and an explicit prohibition on arbitrary secret or
  PII payloads.
- Asset documentation needs ownership, path containment, metadata fields, deletion and
  orphan behavior, MIME/size limits, and a clear statement that invitation event paths
  are unchanged.
- The proposal says “RLS denies anon/non-admin access” but does not identify the exact
  read/write surfaces or whether service-role operations are permitted. The specs must
  document the matrix and fail-closed behavior.
- Astro reuse is mentioned but no API contract is identified. The design/spec phase must
  define whether reuse means framework-agnostic domain functions, HTTP endpoints, or a
  typed server boundary, without expanding the public access surface.
- The proposal's success criteria are unchecked and contain no documentation acceptance
  criteria. Add documentation checks for canonical ownership, transition rules,
  provenance, security matrix, legacy compatibility, and the feature README.

## Scope and Delivery Review

The estimated documentation work is approximately 50–80 changed lines across one new
ADR, one new feature README, four to six existing specs/ADRs, and the root README only
if routes/data-model support is exposed. This is within the 400-line documentation
review budget, but the product implementation is explicitly planned as stacked slices.
Keep documentation with the slice that introduces each contract: brief/ownership and
status first, then collaboration records/assets, then root README consolidation.

## Summary

- Architecture docs changed: **0 in this phase** (review-only; one new ADR required at apply)
- ADRs created: **1 recommended** (`docs/adr/0009-project-brief-and-internal-collaboration.md`)
- Existing ADRs requiring related-reference review: **ADR-0004 and ADR-0007**; ADR-0008 should remain authoritative for onboarding answers
- Specs requiring updates: **commercial-hierarchy, event-management, invitation-editor, service-request-intake**
- New capability specs required in `sdd-spec`: **project-workspace, project-brief, project-collaboration** (or an explicitly justified consolidation)
- Feature docs: **1 new recommended** (`features/projects/README.md`; proposal must confirm path)
- Root README: **conditional update** after routes/schema stabilize
- Product code/migrations/tests: **0 changed**

**Status**: success (review-only; required documentation work is recorded for `sdd-spec`/`sdd-apply`)
**Next**: sdd-spec, then sdd-design; carry the required documentation tasks into sdd-apply
**Risks**: ambiguous capability/spec paths; project/event status conflation; a second brief or answer store; undocumented request handoff provenance; insufficient RLS surface matrix; asset path leakage; Astro reuse accidentally widening public access
**Skill Resolution**: paths-injected (sdd-doc-review, cognitive-doc-design)
