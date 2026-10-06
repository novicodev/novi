# ADR 0028: CompositionPlan rendering

- Status: proposed for review with #217
- Date: 2026-10-06
- Depends on: ADR 0025, ADR 0026 and ADR 0027

## Decision

The Shared Runtime renders each release-owned `CompositionPlan` beat through a
`SectionFrame`. The renderer maps only registered semantic slots to existing
primitives; a plan cannot select imports, CSS, or project-specific behavior.
The frame owns outer width, alignment, density, surface, transition and
spacing. Empty beats produce no wrapper or decoration.

Composition profiles are derived while compiling canonical V1 content. For
legacy/transitional snapshots, the runtime adapter derives the same profile
from existing projected fields. The profile is internal to rendering and is
not added to the published JSON contract. Visual-world and layout compatibility
is checked at compile time for V3 design input; the stored layout remains the
renderer key.

The catalog controls slot grouping: invitation narrative with welcome,
moments with countdown, venue with directions/map, and RSVP with closing.
Unregistered content such as music, gifts, song requests and guest RSVP remains
unrendered. Gallery entries require a resolved source. Text with attribution
alone does not create a narrative section.

## Consequences

Primitive components remain responsible for behavior and content. The shell
controls responsive composition and semantic surfaces, with no position-based
surface alternation or project identity branches. No database migration or
published schema change is required. Preview, approval and public rendering
continue to consume the same compiled runtime artifact.
