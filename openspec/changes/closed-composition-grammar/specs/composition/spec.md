# Composition requirements

## Requirement: Release-owned closed grammar

Composition MUST use closed vocabularies for surface, density, content width,
alignment, layout and transition. Every beat MUST declare all frame properties
and atomic empty-state omission. Plans MUST have exact key/revision, hero
reference and profile constraints. Duplicate slots/IDs MUST be rejected.

### Scenario: Multi-slot grouping
- GIVEN a catalog plan
- WHEN inspected
- THEN moments/countdown, venue/map and RSVP/closing may share beats
- AND beat definitions remain in the immutable release catalog

### Scenario: Attempted project override
- GIVEN unknown frame values, slots, plan revisions or caller-supplied beats
- WHEN validated or resolved
- THEN the input is rejected
- AND no free sections, component imports, class names or ordering reach persisted config

## Requirement: Source-derived compatibility

ContentProfile MUST be derived from validated ContentConfig, CapabilityConfig
and normalized authorized asset roles. It MUST exclude names, slugs, copy,
CSS, raw brief, paths and guest identity. World and composition MUST remain
separate decisions joined only by a closed tuple table.

### Scenario: Normalized content variants
- GIVEN 1–3 moments, narrative present/absent and optional supported capabilities
- WHEN the profile is derived
- THEN availability and constraints are deterministic for all current plans
- AND renaming the invitation does not alter the profile

### Scenario: Unknown world/plan pair
- GIVEN an unreviewed world/plan pair or unsupported revision
- WHEN resolved
- THEN it fails closed without fallback or a new brief-adapter policy

## Requirement: Atomic omission

A group with no available slots MUST be omitted as one unit, including its
frame, surface and transition metadata. Retained groups MUST contain only
available slots. The future rendered frame MUST also omit an empty final render.

### Scenario: Empty optional response beat
- GIVEN no RSVP payload and no closing content
- WHEN resolved
- THEN no response beat or frame exists

### Scenario: Closing without RSVP
- GIVEN meaningful closing but no RSVP payload
- WHEN resolved
- THEN response contains only narrative.closing
- AND no RSVP control is implied

### Scenario: Transition without destination
- GIVEN approved transition copy targeted at unavailable RSVP or gallery
- WHEN resolved
- THEN transition is omitted without inventing destination content

### Scenario: Guest capability without guest
- GIVEN guest-personalization capability but no request-scoped guest content
- WHEN resolved
- THEN no guest greeting becomes available
- AND the profile contains no guest identity

## Requirement: Deferred rendering and capabilities

SectionFrame MUST be a data-only contract in this issue. No current renderer
choreography, serialized schema or style is changed. Reserved gallery/music/gift/
song-request/guest-RSVP semantics MUST NOT introduce capabilities or payloads;
existing authorized gallery image references may retain their read-only slot.
