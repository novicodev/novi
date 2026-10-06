# Theme requirements

## Requirement: Complete closed roles

The release MUST define canvas/soft/contrast/media with background, foreground,
muted, accent, border, focus and default/hover/active action pairs. Missing roles,
keys, malformed HEX and unknown fields MUST fail closed. Palette identity and
source data MUST NOT accept additional presentation colors or roles.

### Scenario: Required pair is absent or unreadable
- GIVEN absent onSurface, unreadable onContrast, or invalid onAction in any state
- WHEN a surface contract or theme is validated
- THEN it fails closed

## Requirement: Real backing contrast

All text roles and action state foregrounds MUST reach 4.5:1 on their actual
opaque background. Required borders/focus/action boundaries MUST reach 3:1.
Media backing MUST NOT substitute for hero photo-coverage verification.

### Scenario: Shipped light and dark palettes
- GIVEN each shipped palette
- WHEN all semantic role and state pairs are validated
- THEN every required pair passes without project overrides

### Scenario: Old RSVP uses identical surface and primary
- GIVEN the historical 1:1 foreground/background fixture
- WHEN resolved by the stricter theme gate
- THEN it is rejected
- AND current RSVP uses independently validated onAction with visible keyboard focus

## Requirement: Stable beat roles

A beat's surface MUST resolve from its #214 role, never DOM position, name, slug,
project or world-specific JSX. Scoped frame/action tokens MUST be release-derived.

### Scenario: Optional beats appear or disappear
- GIVEN the same plan with empty versus populated optional source content
- WHEN composition beats and their surfaces resolve
- THEN every surviving beat keeps the same surface tokens

## Requirement: Explicit adoption boundary

Current RSVP foreground/focus MAY consume the new global compatibility token.
Renderer adoption of scoped frame roles and removal of legacy position-based
surface selectors MUST belong to #217. No new order, grouping, variants or
capabilities are introduced by this change.
