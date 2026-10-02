# ADR 0018: Catalog selection and standardized production intake

> El flujo comercial y la autorización por paquetes se sustituyen por [ADR 0024](0024-base-addons-paid-private-onboarding.md). Se conservan los contratos de datos y ejecución aplicables.

- Status: accepted
- Date: 2026-09-30

## Decision

New projects remain Shared Runtime with no legacy `template_id`.
`projects.catalog_design_id` owns the fixed commercial catalog identity, linked
to the order through `order_id`. The acquisition request captures that ID before
conversion. IDs remain stable across display-name changes and cannot be replaced
after assignment. They are not a second `DesignConfig` input.

New private intakes use five capture steps: data, celebration, content, assets and
review. They do not solicit or require creative preferences. Existing intakes keep
their versioned legacy flow; historical briefs and answers are not backfilled or
deleted. `events.form_answers` and consented `project_assets` retain their ownership.

The existing `ProjectEntitlementGrant` contract gains private project persistence.
Package capabilities plus grants are resolved at the same server boundary for
onboarding, admin correction and runtime generation. Only admin operations assign
contracted grants; no new capabilities or pricing model are introduced.

## Consequences

Finalizing intake is separate from compiling, approving and publishing a runtime.
The commercial reference constrains the design agreed with the client, but does not
automatically populate a creative brief or runtime visual configuration. Automated
catalog-to-runtime mapping is outside this iteration. Fixed-design production uses
the existing internal tooling and publication gates.

See [implementation, owners, compatibility and verification](../onboarding-production.md).
