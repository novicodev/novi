# Package entitlements, project grants and runtime capabilities

## Scope

This change implements the code-level taxonomy for `SR-P0-05`. It centralizes
classification and resolution for the existing `packages.capabilities` array,
defines an additive in-memory project-grant input, and makes onboarding and
Shared Runtime consume the same result.

It does not create grant persistence, prices, billing products, orders, UI or
new executable runtime payloads.

## Current-state evidence

- `packages.capabilities` contains content/input IDs and behavior IDs in the
  same JSON array.
- onboarding filters authored fields directly from that array;
- Shared Runtime independently checks `guestManagement`, `music` and
  `whatsappRsvp`;
- #159 already prevents a behavior without payload/support/fallback from being
  persisted, but it receives an unclassified product array.

## Resolution boundary

`resolveCommercialAccess` is a pure server-safe function. It accepts raw
package strings and optional project grants and returns:

- ordered, validated commercial entitlements;
- ordered behavior capability candidates;
- onboarding gates;
- bounded provenance (`package`, `addon`, `manual-grant`); and
- rejected/invalid-combination diagnostics.

The function never receives or returns prices or financial records. It does
not mutate either input.

## Compatibility

The existing package rows need no migration. Content IDs remain valid
onboarding gates but are excluded from entitlements. The historical `rsvp` ID
may keep legacy onboarding visible but cannot activate runtime behavior.

The existing current XV package values resolve deterministically into the two
commercial sets recorded in ADR-0019. Unknown values and mixed RSVP channels
fail closed.

## Runtime integration

`resolveSharedRuntimeCapabilityResolution` consumes resolved entitlements
rather than interpreting product strings directly. The #159 payload and
release checks remain authoritative. Layout/primitive validation remains at
the final draft/schema boundary, so a commercial entitlement cannot bypass it.

## Persistence boundary

The `ProjectEntitlementGrant` input proves the minimum composition contract for
an addon without choosing a storage model. Persistence begins only with an
approved real addon and must then add integration coverage for RLS, audit,
revocation, compiler fingerprints and project isolation.
