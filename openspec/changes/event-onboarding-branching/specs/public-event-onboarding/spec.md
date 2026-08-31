# Delta for public-event-onboarding

## ADDED Requirements

### Requirement: Incremental Draft Persistence

When resume/draft persistence is enabled, the wizard SHOULD persist the current canonical answers, definition identifier/version, and visited-node metadata incrementally without duplicating `invitation_config`. Persistence MUST be atomic per checkpoint and MUST never make client route metadata authoritative.

#### Scenario: Checkpoint supports resume

- GIVEN valid answers at a branch checkpoint
- WHEN the wizard saves incrementally
- THEN a later resume restores answers and compatible route context without a second store

#### Scenario: Checkpoint failure does not corrupt the wizard

- GIVEN an incremental save fails
- WHEN the visitor continues locally
- THEN the current in-memory answers remain usable and final server validation remains authoritative

## MODIFIED Requirements

### Requirement: Conceptual Unnumbered Navigation

The wizard MUST navigate through the trusted resolved DAG while preserving conceptual labels and stable anchors: Tipo de evento → Tu evento → Información → Revisar → Crear proyecto. It MUST NOT expose internal node IDs or numeric step names. A visible progress/hitos affordance SHOULD identify current and visited concepts.
(Previously: navigation was conceptual and unnumbered but strictly linear.)

#### Scenario: Branch reveals relevant question

- GIVEN a decisive answer with a matching ordered edge
- WHEN the visitor continues
- THEN the next resolved node is shown with the same conceptual navigation language

#### Scenario: Back follows visited route

- GIVEN a visitor has traversed a branch and entered answers
- WHEN Back is activated
- THEN the wizard returns to the prior visited node and preserves still-reachable answers

### Requirement: Back Navigation Never Loses Data

The wizard MUST preserve reachable answers across back/forward and re-entry. When a decisive answer changes, it MUST recompute from `start`, clear abandoned-branch fields from the effective submission tree, and show a visible discard notice. Motion MAY use only opacity/transform, MUST honor `useReducedMotion`, and MUST NOT be required for content, focus, validation, or submission.
(Previously: back/forward preserved all answers because the flow had no branches.)

#### Scenario: Changed choice discards abandoned answers

- GIVEN a completed branch and a changed decisive answer
- WHEN the route recomputes
- THEN abandoned fields are cleared from submission and the discard is announced visibly

#### Scenario: Reduced motion remains usable

- GIVEN a user prefers reduced motion
- WHEN a branch transition occurs
- THEN content, focus, validation, and navigation work without required animation

### Requirement: Wizard State Is Not Persisted Truth

The wizard MUST persist incrementally only as an explicit draft/resume concern; its local state remains provisional. Every continue and final submit MUST use the current resolved route, while final server validation MUST re-resolve the graph and ignore client `activePath`.
(Previously: state was ephemeral and only final submission persisted.)

#### Scenario: Resume uses compatible fallback

- GIVEN an old draft without route metadata or an old definition version
- WHEN the wizard resumes
- THEN it uses documented linear/default fallback and does not fail solely because branching metadata is absent
