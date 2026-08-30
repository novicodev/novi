# Delta for package-catalog

## ADDED Requirements

### Requirement: Capability Matrix Contract

The catalog MUST define a capability matrix: `packages.capabilities jsonb` (structured capability IDs) is the gate source for the public wizard — `filterFormDefinition(def, capabilities)` (event-onboarding) MUST determine visible fields, and the capability contract MUST be validated app-side against a known capability vocabulary (unknown IDs MUST be rejected or ignored consistently — never crash the form). `features` remains copy display and MUST NOT act as a gate. Básico/Pro/Premium MUST share the SAME form definition — packages differ only in enabled capabilities, never in the questions asked.

#### Scenario: Capability IDs validated against vocabulary

- GIVEN a package row with a capability ID outside the known vocabulary
- WHEN the wizard resolves visible fields
- THEN the unknown ID is handled deterministically (rejected at validation or ignored) and the form still renders

#### Scenario: Matrix contract consistent across packages

- GIVEN Básico, Pro and Premium with `packages.capabilities` populated
- WHEN the capability matrix is queried for the wizard
- THEN each package resolves a deterministic capability set that filters the shared form without altering the questions

#### Scenario: features never gates

- GIVEN a `features` array containing a display string like "Hasta 50 invitados"
- WHEN field visibility is computed
- THEN `features` has zero effect; only `capabilities` IDs gate visibility