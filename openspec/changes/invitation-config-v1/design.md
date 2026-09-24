# InvitationConfigV1 — ownership, lifecycle and transition design

## Scope

This documentation change defines the target contract for `SR-P0-01`. It does
not change TypeScript schemas, database columns, migrations, renderer code, UI
or stored data.

The normative architecture decision is ADR-0018. This document maps that
decision to the current repository and records the compilation sequence that a
later implementation issue must follow.

## Current-state review

| Surface | Current contract | Target interpretation |
| --- | --- | --- |
| Onboarding | `events.form_answers` plus structured `events` columns; `buildCorrectedEventState` revalidates reachability | Canonical factual input under ADR-0008 |
| Legacy render projection | `InvitationConfigSchema`, `events.invitation_config`, `draft_config`, `published_config`, `/<slug>` | `LegacyTemplateConfig`; compatibility only, not a Shared Runtime source |
| Creative direction | Versioned current `project_briefs` row | Canonical preferences/direction, never factual authority |
| Entitlements | `projects.package_id -> packages.capabilities`, classified by `resolveCommercialAccess` | Implemented commercial input; additive project grants have a typed boundary, while persistence waits for the first approved addon |
| Client assets | Project-scoped `project_assets`, with `purpose='invitation'` and `usage_consent_at` | Authorized media source; source paths stay private |
| Facts adapter | `resolveRuntimeFacts`, server-only | Private derived `RuntimeFacts`; do not persist its object |
| Design adapter | `resolveDesignPlan` with closed registries | Produces target `DesignConfig` |
| Runtime builder | `buildSharedRuntimeDraft` | Transitional builder to be split into Content/Design/Capability compilation later |
| Private preview | `events.runtime_draft` and `/admin/.../runtime-preview` | Validated draft only; not approval evidence |
| Publication | `buildAndPublishSharedRuntime`, asset compensation, `events.published_runtime` | Fresh compile + authorized approval + atomic public snapshot |
| Public route | `/i/[slug]` reads validated `published_runtime` through `published_invitations` | Exact-release public boundary |

ADR-0014 described `shared-runtime@1` before a loader existed. ADR-0016 added
the one allowed release and ADR-0017 added publication, so the latter decisions
describe the live lifecycle.

## Target compiler boundary

The target compiler accepts only server-resolved source records for one
project/event scope:

```text
CompileInvitationConfigV1Input (private)
├── corrected event answers + canonical event identity
├── validated brief identity/revision/content
├── resolved commercial entitlements
├── authorized project media and allowlisted Novi media identities
└── exact release catalogs
```

It derives four models:

- `RuntimeFacts`: private normalized facts with presence/source diagnostics;
- `ContentConfig`: public-safe fixed editorial slots and minimum public facts;
- `DesignConfig`: resolved plan/layout/variants/theme choices;
- `CapabilityConfig`: ordered executable behaviors after entitlement, payload,
  renderer-support and fallback checks.

Only the minimized public factual projection and the three `*Config` sections
belong in `InvitationConfigV1`. `RuntimeFacts` itself, raw brief content,
entitlement records and private asset metadata do not.

## Source precedence and conflicts

There is no general “last write wins”. The compiler resolves each concern by
its owner:

1. A corrected reachable answer or its ADR-0008 structured event column owns a
   fact.
2. A brief may influence design and bounded non-factual editorial choices, but
   a conflicting fact in the brief is ignored and reported for correction.
3. A package/add-on/grant may entitle a feature, but cannot supply its factual
   payload.
4. An asset record proves identity/scope; classification, consent and catalog
   rights determine whether it may be compiled.
5. Release catalogs own choreography and executable vocabulary. Input prose
   cannot override them.

Missing or conflicting required facts fail publication. Optional values are
omitted with a closed fallback. The compiler never fills unknown event facts
from a sibling invitation, a generic brief phrase or a renderer default.

## Lifecycle sequence

```mermaid
sequenceDiagram
    actor Admin
    participant Publish as Authorized publish action
    participant Sources as Private canonical sources
    participant Compiler as Server-only compiler
    participant Storage as Private/public media storage
    participant DB as events runtime columns
    participant Public as /i/[slug]

    Admin->>Publish: Publish project invitation
    Publish->>Sources: Read scoped answers, event identity, brief, entitlements, assets
    Sources-->>Publish: One coherent source set
    Publish->>Compiler: Correct and normalize sources
    Compiler->>Compiler: RuntimeFacts -> ContentConfig
    Compiler->>Compiler: Brief + catalogs -> DesignConfig
    Compiler->>Compiler: Entitlements + payload + support + fallback -> CapabilityConfig
    Compiler-->>Publish: Validated InvitationConfigV1 candidate + fingerprints
    Publish->>Storage: Copy authorized media to new opaque public paths
    Storage-->>Publish: Public-safe asset references
    Publish->>Compiler: Validate complete public snapshot
    alt public snapshot valid
        Publish->>DB: Atomically write exact draft + snapshot + published state
        DB-->>Publish: Commit succeeds
        Publish-->>Admin: Public /i/[slug]
        Public->>DB: Read only gated published_runtime
        DB-->>Public: Exact validated release snapshot
    else validation or commit fails
        Publish->>Storage: Remove objects copied by this attempt
        Publish-->>Admin: Fail without visible partial publication
    end
```

The action approves only the candidate produced from that read. A saved preview
draft is replaceable and may be stale; it is never copied blindly to public
state.

## Draft and snapshot semantics

- A validated candidate is an in-memory compiler result.
- A private draft is an optional full candidate saved for preview. Updating it
  means replacing the whole document after recompilation.
- Approval is a decision about one exact candidate/source fingerprint. Today
  it is expressed by the authorized single publish action, not by the presence
  of `runtime_draft`.
- A public snapshot is a complete validated copy. It is not mutated field by
  field. Republishing creates another complete copy and atomically replaces the
  active value; this change does not require snapshot history.
- Editing any source does not mutate either persisted copy. It makes the draft
  stale and requires a rebuild; public output stays unchanged until republish.

## `shared-runtime@1` transition

Before the first verified customer production publication or explicit release
acceptance, whichever occurs first, reviewed breaking corrections may land on
v1 as one atomic schema/compiler/renderer/docs/tests change. Development
documents are rebuilt, not migrated or accepted through fallback parsing.

That event freezes the v1 document shape, vocabulary and semantics. After it,
contract or interpretation changes need a new release decision; this change
does not design v2 or a multi-release loader. Compatible security,
accessibility and defect fixes remain possible only when existing v1 snapshots
retain their contract meaning.

## Isolation and security properties

- Every source join is rooted in the requested project/event; caller-supplied
  cross-project IDs fail closed.
- Project media never crosses ownership boundaries. `reference` and
  unclassified assets remain non-deliverable.
- Reusable Novi media is referenced only through a rights-reviewed closed
  catalog; no catalog persistence is designed here.
- Guest identity is request-scoped enrichment, not shared snapshot data.
- Drafts and snapshots exclude raw briefs, private paths, signed URLs and
  editor state.
- The contract contains named slots and closed vocabularies, never generic
  sections or executable presentation input.

## Prohibited inputs

JSX, HTML, CSS, class names, component identifiers/imports, routes,
filesystem/Storage source paths, arbitrary or signed URLs, unregistered tokens,
arbitrary capability names, executable expressions and generic `sections[]`
are prohibited at every boundary.

## Migration boundary

For current code and database names, “LegacyTemplateConfig” is documentation
vocabulary only. No migration or rename is part of this change. A later issue
must receive human approval before changing:

- `SharedRuntimeDraftDocumentSchema` or
  `SharedRuntimePublishedDocumentSchema`;
- `events.runtime_draft` or `events.published_runtime`;
- the legacy config columns/types;
- release registry behavior;
- add-on/grant or Novi media-catalog persistence; or
- approval evidence.

## Alternatives rejected

- Persisting `RuntimeFacts`: leaks private compiler diagnostics and creates a
  second factual authority.
- Making the brief the document source: mixes facts, free prose and rendering
  decisions.
- Mapping entitlements directly to enabled features: permits capabilities with
  no safe executable payload.
- Reusing legacy config as compiler input: preserves historical drift and
  conflates the two publication lifecycles.
- Adding arbitrary layout/content escape hatches: turns the contract into a
  page builder.
