# ADR 0014: Shared Runtime contract v1

- Status: accepted
- Date: 2026-09-17

## Context

ADR-0012 introduced a narrow legacy runtime for literal bespoke releases. The
next runtime must eventually reuse behavior without turning invitation data into
a page builder, and without changing the existing bespoke snapshots.

## Decision

`shared-runtime@1` is a closed, separately versioned JSON contract. Its root
contains `schemaVersion: 1` and the exact release `{ implementationKey:
"shared-runtime", version: 1 }`. It keeps confirmed facts (`facts`) separate
from editorial content (`content`), requested behavior (`capabilities`), design
intent (`designPreferences`), and the resolved design decision
(`resolvedDesignPlan`, `layoutKey`, `variants`, and `themeTokens`). It records
only bounded origin metadata: source, positive source revision, and capture
time.

The v1 vocabulary is deliberately small and closed. Layouts, design-plan keys,
variants, token values, content detail kinds, capabilities, and asset roles are
enums. `content` uses named fixed slots; it has no `sections`, ordering field,
component identifiers, markup, HTML, JSX, CSS, class names, or arbitrary
tokens. The layout chooses the renderer-owned choreography. Only the two
approved layout/design-plan/hero-variant tuples validate.

Media is an `assetId` plus an enum role and alt text. The document contains no
asset URL, signed URL, storage path, or editor state. A future server renderer
will resolve an authorized public representation from the ID after publication.

The persisted-document validator is a compatibility union:

| Document family | `schemaVersion` | release | Validation | Loader in Issue 1 |
| --- | --- | --- | --- | --- |
| Legacy runtime document | absent | prior valid release shape | preserves current schema | existing literal bespoke loaders only |
| Bespoke Catalina/Isabella | absent | exact `catalina-xv@1` or `isabella-jardin-luz@1` | legacy branch, then registry allowlist | yes |
| Shared Runtime | `1` | exact `shared-runtime@1` | strict v1 branch | no |

`shared-runtime@1` deliberately has no registry entry or renderer in this
issue. It can be schema-validated but cannot be saved as a renderable runtime,
published, or served until a later issue supplies an explicit loader and
publication path. Existing loaders continue to reject any release without a
literal implementation.

## Consequences

- Existing `runtime_draft` and `published_runtime` snapshots are neither
  rewritten nor migrated; no SQL change is needed.
- Future issues may add primitives, layouts, renderer, asset resolution, and
  authoring only by consuming these closed terms or versioning the contract.
- Adding a new layout, variant tuple, token vocabulary, or composition model is
  a contract change and requires a new reviewed schema/release decision; it is
  not arbitrary content data.
- The legacy `RuntimeThemeOverrides` remain only for bespoke compatibility and
  are not a Shared Runtime styling API.

## Deferred

Shared primitives, layout components, renderer dispatch, asset authorization
and public URL resolution, design-plan generation, UI, migration of existing
projects, and release publication are outside this decision.
