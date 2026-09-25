# ADR 0022: Canonical public invitation route dispatches by project mode

- Status: accepted
- Date: 2026-09-25
- Roadmap: `SR-P0-12`
- Supersedes: the public-route portions of ADR-0012 and ADR-0018

## Context

Shared Runtime was available only at `/i/[slug]`, while legacy templates used
`/[slug]`. That left two public pipelines for one product and encouraged URLs,
metadata and admin links to depend on snapshot presence instead of a declared
project contract.

## Decision

`/[slug]` is the sole canonical public route. `published_invitations` exposes
the non-sensitive `project_mode` discriminator through its `security_invoker`
view. A `shared-runtime` row resolves only a validated, registered
`published_runtime`; it returns not found when that snapshot is absent,
invalid, or has an unknown release. A `legacy-template` row resolves only its
validated `published_config` and registered template renderer.

The route never falls back from one pipeline to the other, even when both
published columns happen to contain data. The view continues to expose only
published snapshots and public routing metadata; drafts, raw answers, briefs,
and private media paths remain absent.

`/i/[slug]` redirects to `/<slug>` during the QA-link transition, preserving a
single `invitacion` guest token query parameter. New publication results and
admin links use the canonical route.

## Consequences

- Existing legacy invitations remain available at their current canonical URL.
- Shared Runtime token isolation remains enforced by its server-side loader
  after canonical dispatch.
- A future removal of `/i/[slug]` is a compatibility cleanup, not another
  renderer migration.
