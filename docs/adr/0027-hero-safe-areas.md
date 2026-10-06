# ADR 0027: Cataloged hero safe areas

- Status: proposed for review with #216
- Date: 2026-10-05
- Depends on: ADR 0025 and ADR 0026

## Decision

The release owns the complete hero tuple: semantic media focal point, text zone,
alignment, overlay, height and permitted decoration zone. The strict schema
accepts only catalog entries for the four existing hero identities. A project
cannot supply coordinates, CSS, a new variant or a custom overlay. Existing
`design.composition.heroFocalPoint` remains the only serialized focal decision;
the renderer resolves the other fields from layout identity and that point.

`hero-corners` is permitted only for portrait and garden tuples. The image is
clipped to the upper decorative band, behind an opaque or near-opaque text
treatment, and hidden below 768 px. Night and artwork tuples reject the
decoration. This prevents copy and floral artwork from competing at narrow
widths while retaining the catalog asset where the treatment is compatible.

The hero keeps title and protagonist identities in full and lets long words
wrap. Only a short eyebrow (up to 60 characters) and short optional venue label
(up to 80 characters) join them. Venue facts remain in the venue section when
the hero omits its label. Hosts, dedications, story paragraphs and instructions
stay in opening/narrative or structured sections. There is currently no hero
phrase or date field to project. Adding either requires a separate content
contract review; narrative text cannot choose layout.

The selected focal point is a semantic decision made while reviewing the hero
asset and approved with the design composition. It is never derived from file
name, upload order, alt text or image analysis. The value survives draft to
published config. Replacing the hero asset requires reviewing that decision
again; the current asset reference does not itself store focal metadata.

## Rendering and contrast

Solid panels use the verified canvas background. Soft panels and scrims place
at least 98% of that opaque color behind the hero copy; text uses the palette's
validated foreground. The image remains visible outside the text treatment.
The missing-media state keeps the same geometry and a release-owned fallback
surface. CSS `object-position` implements semantic left/right/top/center crop;
no face detector or coordinate is used. The hero has no action control. Action
and focus pairs are defined by ADR 0026 for subsequent renderer adoption.

This changes the current hero rendering only. Composition beats and other
section surfaces still await #217. No SQL, RLS, Storage, environment or
capability change is involved. The stricter decoration check may reject a
development candidate that paired night/artwork with `hero-corners`; such a
candidate needs design review and regeneration before publication. Rollback
restores the catalog, validation and hero CSS together.
