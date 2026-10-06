# ADR 0026: Semantic surfaces and required contrast pairs

- Status: proposed for review with #215
- Date: 2026-10-05
- Depends on: ADR 0025 / merged #214 (PR #280)

## Decision

The release owns four exact roles from the composition grammar: `canvas`,
`soft`, `contrast`, `media`. `SharedRuntimeResolvedTheme.surfaces` contains
opaque background, foreground, muted, accent, border, focus and action pairs
(default/hover/active plus border/focus) for every role. The strict Zod schema
rejects extra or absent roles/keys, malformed colors and incomplete states.
`resolveBeatSurface` and `resolveSurfaceTokens` validate required pairs and select
only the beat's declared role. Neighbor insertion, omission and ordering cannot
select a different surface. No project ID, slug, name or world branch participates.

The existing three palette presets retain their six base colors. Release formulas
produce canvas from background, soft from 70% surface / 30% background, contrast
from primary, and media from 86% surface / 14% primary. Mixes are rounded opaque
sRGB HEX values, not CSS transparency or browser-dependent color interpolation.
Media is an opaque backing, not permission to place text over an arbitrary photo;
hero coverage and overlays belong to #216.

Foreground/muted/accent prefer the existing corresponding colors if legible,
otherwise the stronger of the existing text and canvas colors. Contrast sections
therefore receive a compatible foreground without changing palette identity.
Actions use primary when it separates from the surrounding surface by at least
3:1, otherwise the stronger text/canvas color. Their foreground uses the stronger
text/canvas color. Hover/active mix 8%/14% toward that foreground only if both text
and boundary thresholds remain valid; otherwise retain the default background.
Interaction must still have a non-color cue; the current RSVP uses underline for
hover/active and a 2px outline with 4px offset for keyboard focus.

All text, including muted and accent text, requires 4.5:1. Required borders,
focus indicators and action boundaries require 3:1 against their actual backing.
Every action state requires text/background 4.5:1. Thresholds are unrounded.
These use [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
This pair validation is not a claim of full WCAG conformance.

## Runtime and ownership

`resolveSharedRuntimeTheme` now validates every generated role/state before
returning a theme. Missing or failing required pairs fail closed. Existing
canonical and transitional config refinements already call this resolver, so
generation/loading/publication cannot bypass it. No new HEX fields, palette IDs,
capabilities, source adapters or presentation controls enter persisted data.
Existing bounded legacy overrides remain unchanged in schema and are subject
to stricter validation; this issue does not authorize per-project palette creation.

Scoped release tokens are `--inv-frame-{bg,text,muted,accent,border,focus}` and
`--inv-{action,on-action,action-hover,on-action-hover,action-active,on-action-active,action-border,action-focus}`.
They are derived in code, not serialized. #217 must apply them to each frame and
its descendants, including CTA state selectors, rather than inherit global
canvas colors. The global compatibility token `--inv-on-action` is computed
against primary and is consumed immediately by RSVP, guest greeting and the
existing music button, which previously treated `surface` as a foreground.
This changes no primitive order, grouping or variants and grants no capability.

The existing renderer's `data-surface-preset` and position-dependent surface CSS
remain transitional implementation. They are **not** the new surface contract.
As explicitly assigned in #215, #217 removes their use and adopts per-beat frame
roles. No new semantic rule uses `nth-of-type`; the existing rule is not described
as deterministic or compliant by this PR. Existing decorative/translucent border
rules and photo overlays also remain outside the new pair guarantee until their
respective renderer/hero adoption. Do not claim full-page accessibility yet.

## Compatibility and verification

The maintainer confirmed no customer production Shared Runtime invitations in
this session; external use of Novi capabilities is separate. No explicit release
acceptance was found. ADR 0018's pre-freeze window applies to stricter validation
and token interpretation. Stored development candidates with invalid legacy
overrides must be regenerated and explicitly approved through the existing
pipeline; there is no JSON rewrite or automatic repair of stored snapshots.
No SQL, RLS, storage or environment contract changes are required.

Unit tests cover all palettes/roles/states, malformed and missing pairs,
invisible borders/focus, invalid action/surface/contrast foregrounds, and real
composition resolution with optional beats inserted/omitted. The regression
fixture `surface === primary` passed the old canvas-only checks but made RSVP
1:1; the stricter resolver rejects it. Shipped presets' global RSVP pairs pass.
Chromium smoke reproduces RSVP markup with the real stylesheet at 390/1440px,
checking actual computed colors, hover/active and keyboard focus for all palettes.
This is an isolated CSS fixture, not the publication journey or a public rollout.
Before CSS is frozen from `387adc1` for reproducibility in shallow checkouts.

Rollback restores the previous theme/CSS together. It does not edit persisted
sources or snapshots. Removing the new checks would reintroduce the documented
contrast risk and should receive review.
