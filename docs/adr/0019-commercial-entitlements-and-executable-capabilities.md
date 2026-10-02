# ADR 0019: Commercial entitlements and executable capabilities

> La autoridad de paquetes y su matriz comercial se sustituyen por [ADR 0024](0024-base-addons-paid-private-onboarding.md). Los contratos de ejecución y la separación entre permisos y soporte del runtime siguen vigentes.

- Status: proposed
- Date: 2026-09-24
- Roadmap: `SR-P0-05`

## Context

`packages.capabilities` predates Shared Runtime. Its current arrays mix three
different concerns:

- editorial and asset inputs such as `hosts`, `dress_code`, `gifts`, `photos`
  and `logo`;
- commercial behavior such as `whatsappRsvp`, `noviRsvp`,
  `guestManagement`, `music` and `giftRegistry`;
- the historical generic onboarding gate `rsvp`.

Onboarding previously interpreted that array as field visibility while the
runtime independently interpreted selected values as product capabilities.
That duplication could advertise behavior that had no public payload, select
two RSVP channels, or let an unknown value drift into a new surface.

ADR-0018 established that package plus explicit project grants own commercial
entitlements and that `CapabilityConfig` is derived. This decision defines the
closed taxonomy and the minimum grant-resolution boundary. It does not add a
billing catalog, grant table, price, order mutation or executable addon.

## Decision

### One classified package vocabulary

Every value read from `packages.capabilities` passes through
`resolveCommercialAccess`. The accepted vocabulary has these classes:

| Class | IDs | Meaning |
| --- | --- | --- |
| Base content/input | `hosts`, `dress_code`, `gifts`, `photos`, `logo` | Controls capture or authorized input. It is not a commercial entitlement and cannot activate runtime behavior. |
| Commercial entitlement | `whatsappRsvp`, `noviRsvp`, `guestManagement`, `music`, `gallery`, `envelopeMotion`, `giftRegistry` | Makes behavior commercially eligible. It still needs facts, payload, release/primitive support and fallback. |
| Legacy onboarding compatibility | `rsvp` | Preserves historical field filtering. It is never a runtime entitlement by itself. |

Schedule, reserved colors, countdown and venue are base content/facts and are
not package entitlements. They need no package ID merely because the renderer
can display them.

The canonical commercial behavior vocabulary is:

| Entitlement | Behavior capability candidates | Onboarding gate |
| --- | --- | --- |
| `whatsappRsvp` | `rsvp-whatsapp` | generic RSVP plus WhatsApp contact |
| `noviRsvp` | `rsvp-novi` | generic RSVP plus Novi RSVP |
| `guestManagement` | `guest-management`, `guest-personalization` | managed-guest workflow |
| `music` | `music` | music intent and source capture |
| `gallery` | `gallery` | photo/gallery input |
| `envelopeMotion` | `envelope-motion` | none until its own workflow exists |
| `giftRegistry` | `gift-registry` | registry option |

Recognition in this catalog is not proof that the behavior is executable or
that a future addon price has been approved. In particular, gallery,
envelope/motion, Novi RSVP, gift registry and music remain absent from a public
Shared Runtime capability until their own payload and primitive contracts are
complete.

### Package and grant resolution

The resolver accepts the package array and optional additive project grants:

```text
package capabilities + project grants
                  |
                  v
      resolveCommercialAccess
        |       |        |
        |       |        +--> bounded provenance: package/addon/manual-grant
        |       +-----------> onboarding gates
        +-------------------> commercial entitlements -> behavior candidates
```

A grant is only `{ entitlement, source }`, where source is `addon` or
`manual-grant`. The result retains only bounded commercial provenance and no
price, payment, order or customer data. Grants do not mutate the package.

Grant persistence is deliberately deferred until the first real addon has an
approved lifecycle. At that point a separate issue must define ownership,
RLS, grants, revocation, audit, compiler fingerprinting and integration tests
before adding a table.

### Constraints

- `whatsappRsvp` and `noviRsvp` are mutually exclusive. If both are present,
  neither channel is effective.
- `guestManagement` requires `noviRsvp`; otherwise guest management and guest
  personalization are omitted.
- Unknown package IDs and unknown project grants are reported and omitted.
- Content/input IDs never appear in the resolved entitlement set.
- `features` remains display copy and never grants access or execution.
- Brief values and onboarding answers cannot create entitlements.

### Executable capability gate

The runtime consumes only the resolved entitlement set. An active published
capability still requires the complete invariant from ADR-0018 and #159:

```text
active capability = entitlement
                  + factual eligibility
                  + valid public or request-scoped payload
                  + exact-release primitive/layout support
                  + closed fallback
```

Countdown and venue do not require commercial entitlement. In
`shared-runtime@1`, only countdown and request-scoped guest personalization
currently pass the executable contract. Entitled WhatsApp RSVP, music and Maps
remain omitted while their public payload contracts are unavailable.

## Current XV package matrix

The existing package rows resolve as follows without a migration:

| Package | Content/input IDs | Effective entitlements |
| --- | --- | --- |
| Invitación | hosts, dress code, gifts, photos, logo | WhatsApp RSVP, music |
| Confirmaciones | hosts, dress code, gifts, photos, logo | Novi RSVP, guest management/personalization, music, gift registry |

This decision classifies the current JSON arrays at the server boundary. It
does not rewrite production package rows or declare every recognized behavior
ready for sale or runtime execution.

## Consequences

- Package, onboarding and runtime share one closed resolver and one mapping.
- Adding an ID to a package cannot silently add executable behavior.
- Project-specific addons can be modeled and unit-tested before persistence is
  justified by a real product.
- Existing content capture continues to work without turning content slots
  into paid features.
- Invalid commercial combinations fail closed with inspectable diagnostics.

## Alternatives considered

| Alternative | Why rejected |
| --- | --- |
| Treat every package ID as an entitlement | Makes editorial content and inputs billable by accident. |
| Let onboarding and runtime keep separate maps | Recreates vocabulary drift and inconsistent RSVP behavior. |
| Persist a generic addon/grant table now | No first addon lifecycle, revocation rule or billing contract has been approved. |
| Let addons patch package JSON | Mutates the product definition and loses per-project provenance. |
| Publish entitlement names directly | An entitlement without payload and primitive is not executable behavior. |
