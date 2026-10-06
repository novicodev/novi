# ADR 0024: Closed semantic narrative slots

- Status: proposed for review with issue #213
- Date: 2026-10-05
- Issue: https://github.com/novicodev/novi/issues/213

## Release condition

The maintainer confirmed on 2026-10-05 that no customer invitation is in
production. Existing projects use Novi capabilities externally to Shared
Runtime; those projects do not constitute a `shared-runtime@1` publication.
No explicit release acceptance was found in the repository. This change uses
the pre-freeze window in ADR-0018 and does not declare release acceptance.
Schema, compilation, renderer projection, fixtures and negative tests change
as one reviewed unit. There is no SQL migration or production operation.

## Decision

`ContentConfig.narrative` is a strict object with four optional named slots:
`opening`, `reflection`, `transition`, `closing`. The slot key is the role;
there is no redundant role field, array, duplicate role or configurable order.
Each block accepts a heading (1–240 characters), zero to eight paragraphs
(1–1200 characters each), and an attribution (1–200 characters). Limits apply
to the supplied text; wording is preserved, not synthesized or rewritten.
Whitespace-only strings and markup delimiters are rejected. A block requires
a meaningful heading or at least one meaningful paragraph. Attribution alone
is invalid. Empty narrative is `{}`; absent roles create no region.

Only `transition` accepts an optional `target`: `moments`, `venue`, `rsvp`,
`gallery`. It describes a semantic relationship. It is not an anchor, route,
component identity, composition choice or entitlement. It never creates a
link or enables an unavailable capability. Placement and eventual target
availability handling belong to the release composition work in #214/#217.
Hosts remain in structured hero content. Guest personalization remains a
request-scoped capability. Neither becomes authored narrative.

## Source projection and development rebuilds

The existing approved message source maps verbatim to `narrative.opening`.
Its accompanying protagonist signature maps to `attribution` only when that
message is present. No heading, reflection, transition or closing is inferred
from facts, brief, visual world or capabilities. There is currently no approved
source workflow for those additional roles; their schemas do not authorize
writing source copy or a new onboarding UI.

The former canonical `ContentConfig.invitation` field is rejected. Development
`runtime_draft` and `published_runtime` documents using it must be regenerated
from owning sources, reviewed, approved and republished through the normal
lifecycle. Do not patch JSON, silently migrate signatures or reuse old approval
fingerprints. If sources no longer exist, stop rather than invent copy.
The canonical footer remains its existing technical content contract; it is
not reclassified as emotional closing.

The older transitional Shared Runtime schema remains a separate contract.
Its renderer fallback still reads its invitation slot, but `TextBlock` now
returns null for signature-only content. This compatibility path is not an
alternate source for canonical compilation.

## Rendering and omission

The renderer boundary projects validated narrative independently of facts,
design and capabilities. If a typed caller bypasses validation, invalid blocks
are omitted atomically by the projection, including their attribution/target.
Stored invalid documents fail closed at the exact-release loader schema.
`TextBlock` independently guards empty headings/paragraphs and returns null
before creating any section, padding, divider or attribution node.

Until the composition grammar is adopted, the renderer uses its existing
text-block slot and release-owned role sequence opening, reflection,
transition, closing. No layout, surface, CSS, spacing, variant, choreography
catalog or project-controlled order is introduced in this issue. #214/#217
will assign semantic narrative slots to beats.

## Verification and rollback

Schema tests cover all roles, heading/paragraph combinations, target allowlist,
text bounds, orphaned attribution, empty content, markup and crossed domains.
Compiler tests protect absent/unapproved copy, exact approved wording and
separation of source domains. Structural tests assert zero narrative sections
for signature-only and empty narrative across every layout. Browser regression
asserts omission in private preview and public publication at responsive sizes.

Before any future rollout, rebuild development documents with the reviewed
compiler. Reverting this pre-production change requires reverting the complete
code/schema unit and rebuilding development documents from canonical sources
again; no database history or customer snapshot is migrated.
