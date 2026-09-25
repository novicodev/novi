# ADR 0017: Shared Runtime publication is one product operation

- Status: superseded by ADR-0021
- Date: 2026-09-19

## Context

Shared Runtime already had separate draft construction, media copying and
snapshot publication primitives. Exposing those as independent admin actions
allowed a saved draft to become stale after facts, brief or asset changes and
made a partial Database/Storage operation visible to the user.

## Decision

The admin product exposes one Shared Runtime operation. It rereads canonical
`events.form_answers`, the current versioned `project_briefs` row and the
ordered invitation-use assets with explicit consent. It resolves the closed
design plan, builds and validates the draft, copies authorized media to opaque
public paths, validates the public document, and commits `runtime_draft`,
`published_runtime`, event publication status and publication time in one
database update.

The database update is the commit point. If media preparation or public
contract validation fails, no database publication is attempted. If the
database commit fails, every object copied by that attempt is removed from the
public bucket before the operation reports failure.

Every Shared Runtime snapshot records bounded SHA-256 fingerprints for the
exact facts, brief and ordered asset set used by the build. Brief revision and
asset count are also recorded. Raw brief content, private storage paths and
source asset IDs remain absent from the published snapshot.

The admin exposes `/i/[project-slug]` only when `published_runtime` validates
against the published contract, its exact release remains registered, and the
event is published. The separate `published_config` and `/[slug]` pipeline is
unchanged.

## Consequences

- Rebuilding after any source change produces a new captured source identity.
- Shared Runtime documents created before source fingerprints became mandatory
  must be rebuilt; they are not migrated or silently treated as current.
- Database and Storage cannot share a transaction. Compensation makes failed
  attempts invisible to the product; an infrastructure failure during cleanup
  can leave only an unreferenced opaque object, never a public snapshot that
  points at missing media.
- Preview draft saving remains an internal primitive, but publication is no
  longer presented as a separate second admin step.
