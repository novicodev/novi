# Hero safe areas

The Shared Runtime MUST resolve each hero from an exact release-owned tuple of
layout identity, semantic focal point, text zone, alignment, overlay, height and
allowed decoration zone. Unknown values, coordinates, extra properties and
unlisted combinations MUST fail validation. Hero corner decoration MUST be
rejected when the tuple does not reserve space for it.

The hero MUST preserve the full event and protagonist identities, wrap long
names at 320 and 390 px, and keep optional label content short. Long venue
details, hosts, stories and instructions MUST render in their appropriate
non-hero sections. A missing hero image MUST retain intentional geometry and
legible text. Image crop MUST use the approved semantic focal point from the
design config; neither filename nor upload order may select it.

At 320, 390, 768 and 1440 px, text MUST remain in the viewport without
clipping, decoration MUST remain behind or outside the copy treatment, and the
selected left/right/top/center focal point MUST be respected. Hero text MUST
meet the approved contrast pair over its actual overlay. Reduced motion MUST
not be required for legibility or fallback.
