# Package entitlement taxonomy delta specification

## ADDED Requirements

### Requirement: Package values are classified before use

The system MUST resolve every `packages.capabilities` value through one closed
catalog before onboarding or the runtime uses it. Content/input IDs MUST remain
separate from commercial entitlements. Unknown IDs MUST be reported and MUST
NOT grant onboarding visibility or runtime behavior.

#### Scenario: Content remains non-commercial

- GIVEN a package contains hosts, dress code, gifts, photos or logo IDs
- WHEN commercial access is resolved
- THEN those values may remain onboarding inputs but none appears in the entitlement set

#### Scenario: Unknown package value

- GIVEN a package contains a value outside the closed catalog
- WHEN commercial access is resolved
- THEN the value is reported and omitted from onboarding, entitlements and behavior candidates

### Requirement: Package and project grants compose without package mutation

Commercial access MUST be the ordered union of valid package entitlements and
valid additive project grants. A grant MUST carry only an entitlement ID and a
bounded source of `addon` or `manual-grant`. Resolution MUST NOT mutate the
package and MUST NOT expose price, payment or order data.

#### Scenario: Gallery addon on one project

- GIVEN a package without gallery and a project addon granting gallery
- WHEN commercial access is resolved
- THEN that project receives the gallery entitlement and addon provenance while the package input remains unchanged

#### Scenario: Unknown project grant

- GIVEN a project grant names an unknown entitlement
- WHEN commercial access is resolved
- THEN the grant is reported and grants no behavior

### Requirement: RSVP channels and dependencies fail closed

WhatsApp RSVP and Novi RSVP MUST be mutually exclusive. Guest management MUST
require Novi RSVP. An invalid combination MUST omit the affected entitlements,
onboarding gates and behavior candidates instead of choosing a channel by
array order.

#### Scenario: Package plus addon select both RSVP channels

- GIVEN the package grants WhatsApp RSVP and a project addon grants Novi RSVP
- WHEN commercial access is resolved
- THEN neither RSVP channel is effective and an incompatibility is reported

#### Scenario: Guest management without Novi RSVP

- GIVEN guest management is granted without Novi RSVP
- WHEN commercial access is resolved
- THEN guest management and guest personalization are omitted and the missing dependency is reported

### Requirement: Runtime behavior requires more than entitlement

The Shared Runtime resolver MUST consume commercial entitlements from the
central resolver. A published capability MUST still require factual
eligibility, a valid payload, exact-release primitive/layout support and a
closed fallback. Content IDs, legacy RSVP, feature copy, answers and brief text
MUST NOT activate runtime behavior.

#### Scenario: Entitled music lacks a public payload

- GIVEN a package grants music and the client requested it
- WHEN `shared-runtime@1` capabilities are resolved
- THEN music remains omitted with the registered fallback because its public payload is unavailable

#### Scenario: Guest personalization is executable

- GIVEN Novi RSVP and guest management are entitled
- WHEN `shared-runtime@1` capabilities are resolved for a supported layout
- THEN guest personalization may be active through its request-scoped payload contract

### Requirement: Grant persistence is deferred to the first real addon

This change MUST NOT create a generic billing or grant table. When the first
real addon is approved, its persistence change MUST define project ownership,
RLS, audit, revocation and integration tests before production use.

#### Scenario: Code-level addon contract before persistence

- GIVEN no addon persistence lifecycle has been approved
- WHEN this taxonomy is shipped
- THEN project grants exist only as a typed resolver input and no schema migration is introduced
