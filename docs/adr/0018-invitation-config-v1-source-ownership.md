# ADR 0018: InvitationConfigV1 and canonical source ownership

- Status: accepted
- Date: 2026-09-24
- Roadmap: `SR-P0-01`

## Context

ADRs 0014 through 0017 established a closed Shared Runtime contract, a
server-owned design-plan adapter, a single active development release and one
compensated publication operation. The resulting pipeline is safe but its
persisted document still places factual projection, editorial content, design
preferences, resolved design decisions and executable capabilities beside one
another without naming their different owners.

Novi also has an older template pipeline. Its TypeScript `InvitationConfig`,
`events.invitation_config`, `events.draft_config`, `events.published_config`
and public `/<slug>` route are not the future Shared Runtime configuration.
Using “invitation config” for both families hides the transition boundary.

This decision defines the logical `InvitationConfigV1` contract and its source
ownership before any schema, persistence or renderer expansion. It does not
rename code or columns and does not change a stored document.

## Decision

### Vocabulary and lifecycle

The following terms have one meaning:

| Term | Meaning | Persisted? | Mutable? |
| --- | --- | --- | --- |
| Canonical source | Private record that owns a fact, preference, entitlement or authorized asset | yes, in its owning table/catalog | through its own workflow |
| Derived model | Server-only result computed from canonical sources, including `RuntimeFacts`, `ContentConfig`, `DesignConfig` and `CapabilityConfig` | no | recomputed, never edited |
| Validated draft | `InvitationConfigV1` candidate that passed the exact release schema; it may be saved privately in `events.runtime_draft` for preview | yes, privately | replace-only by a new compilation |
| Approved draft | The exact freshly compiled and validated candidate accepted by an authorized publication action | approval boundary, not a second editable blob | no in-place edits |
| Public snapshot | Complete public-safe copy written to `events.published_runtime`, with immutable release and source identity | yes, publicly readable through the gated view | never patched; republish atomically replaces it with a new complete snapshot |

`runtime_draft` alone proves validation, not human approval. In the current
single-operation flow, the authorized `buildAndPublishSharedRuntime` action is
the approval boundary: it rereads the sources, recompiles and validates the
candidate, then commits that exact draft and its public snapshot together.
Future workflows may capture approval separately, but must bind it to the
candidate fingerprint and invalidate it after any source change.

### Canonical ownership

Each value has one authoritative home. Derived copies and public snapshots are
evidence of a compilation, never a second source of truth.

| Concern | Canonical authority | Compiler rule |
| --- | --- | --- |
| Event facts and client answers | `events.form_answers`, with the structured `events` identity/operational columns assigned by ADR-0008 | Build corrected, reachable answers server-side. A legacy template projection may be checked for compatibility but cannot overrule its owning answer/column. |
| Approved client wording | Its owning answer in `events.form_answers` | Copy only when the answer's approval state permits publication; otherwise omit or fail closed. |
| Editorial content that is not a fact | Registered Novi copy plus explicitly approved, bounded brief fields | May frame facts, but must not invent, alter or become authority for them. |
| Creative preferences and direction | The current validated `project_briefs` row identified by definition and revision | Resolve through a registered adapter. Raw brief prose, references and URLs are never public configuration. A duplicated fact in the brief is ignored as factual authority. |
| Commercial entitlements | Package plus explicit add-on/grant records | Resolve an entitlement set server-side. Copy, UI visibility, `features`, brief values and answers cannot grant behavior. The current package capability set is the implemented source; add-on/grant storage requires a later approved contract. |
| Executable runtime capabilities | No independent source; `CapabilityConfig` is derived from entitlements, valid payload, release support and fallback policy | Enable only the intersection of those four gates. An entitlement alone is insufficient. |
| Client-owned media | `project_assets` rows scoped to the project, classified for invitation use and explicitly consented | Resolve only by opaque ID; private paths never enter the config or public snapshot. |
| Novi-owned media | A registered, rights-reviewed Novi media catalog | Resolve only allowlisted catalog identities. The catalog is shared infrastructure, not permission to mix project media. Its persistence model is deferred. |
| Layouts, variants, tokens and primitives | Versioned server-owned release catalogs | Briefs select only through a closed adapter; no source can supply executable presentation values. |

`events.invitation_config` is a deterministic compatibility projection of
answers for the legacy template pipeline. It is not a source for new Shared
Runtime behavior and must be removed from the compiler's authority path when a
later implementation issue adopts this decision.

### Logical InvitationConfigV1

`InvitationConfigV1` is the validated, data-only output of the server compiler
for release `shared-runtime@1`. The logical contract has these bounded parts:

```text
InvitationConfigV1
├── release + schema identity
├── provenance (bounded source revisions/fingerprints)
├── publicFacts (minimum publishable factual projection)
├── content: ContentConfig
├── design: DesignConfig
├── capabilities: CapabilityConfig
└── assets (draft IDs or public opaque paths, depending on boundary)
```

- `RuntimeFacts` is a richer, private intermediate with presence, rejection
  reasons and source pointers. The object itself is server-only and MUST NOT be
  written to `runtime_draft` or `published_runtime`. `publicFacts` contains only
  the minimal validated values required to render the invitation; it is a
  compiled copy, not authority.
- `ContentConfig` contains fixed, named editorial slots. It may consume
  `RuntimeFacts`, approved copy inputs and registered Novi copy.
- `DesignConfig` contains the resolved design-plan identity, layout, variants
  and bounded theme choices. Preferences are compiler inputs, not a parallel
  public section and not direct style control.
- `CapabilityConfig` contains only executable, entitled behavior. A capability
  with no safe payload or renderer support is absent or carries a closed
  unavailable state; it is never advertised as executable.
- Draft asset references use authorized private IDs. Publication replaces them
  with opaque public copies. Neither form contains source storage paths or
  arbitrary URLs.

The current `shared-runtime@1` serialized field names remain a transitional
physical representation until a separately approved schema issue maps them to
these logical sections. This ADR does not authorize that rewrite.

### Compilation and publication

```text
canonical private sources
        |
        v
server-only correction + RuntimeFacts
        |
        +--> ContentConfig
brief --+--> DesignConfig
grants -+--> CapabilityConfig
assets -+--> authorized asset references
        |
        v
validated InvitationConfigV1 candidate
        |
        +--> private preview draft
        |
authorized publish action (fresh reread + approval)
        |
        v
immutable public snapshot + opaque public media
```

Compilation is fail-closed and deterministic for the same normalized source
set and release catalogs, excluding operational metadata such as capture time
and newly allocated opaque media paths. Publication never copies an old draft
without confirming it represents the freshly reread source set.

### LegacyTemplateConfig during transition

In architecture and new documentation, **LegacyTemplateConfig** means the
existing `InvitationConfigSchema` family and its
`invitation_config`/`draft_config`/`published_config` lifecycle. This is a
conceptual alias only:

- no TypeScript symbol, database column, route or stored JSON is renamed here;
- `/<slug>` remains the legacy template publication path;
- `/i/[slug]` remains the Shared Runtime publication path;
- no value crosses between the families merely because both render an
  invitation.

A later migration may rename or retire legacy surfaces only after inventorying
stored data and consumers.

### `shared-runtime@1` evolution and freeze

`shared-runtime@1` has not yet been declared a production contract. Until the
freeze event, an explicitly reviewed change may modify its document shape,
closed vocabulary or renderer choreography in place only when all of the
following hold:

1. no customer production snapshot has been published under the release;
2. schema, compiler, renderer, fixtures, ADR/OpenSpec and negative tests change
   atomically;
3. every development draft/snapshot is rebuilt rather than silently migrated;
4. the change preserves the prohibitions and ownership rules in this ADR; and
5. a human approves any schema or persistence change.

The release freezes at the earlier of:

- the first verified customer production publication under
  `shared-runtime@1`; or
- an explicit release-acceptance decision recorded by maintainers.

After freeze, existing v1 snapshots and their meaning are compatibility
obligations. Changes to document shape, required fields, vocabulary, layout
semantics, capability payloads or renderer interpretation require a new
release decision. Backwards-compatible security, accessibility and defect
fixes may remain on v1 only when they preserve the accepted contract and are
covered against existing snapshots. This ADR does not create
`shared-runtime@2` or multi-release support.

### Isolation invariants

Every compilation and publication MUST satisfy all of these invariants:

1. Facts, brief, commercial entitlements and project assets belong to the same
   project/event scope. A global “latest” row or a caller-supplied foreign ID
   cannot join sources.
2. A project asset is usable only for its owning project and only with its own
   invitation classification and consent. Reference assets never become
   deliverable media.
3. Reusable Novi catalog entries may be shared; client content, media,
   fingerprints, guest identity and approval never are.
4. Guest personalization is resolved per request and is never persisted into a
   shared snapshot.
5. Draft and public documents contain no private path, signed URL, raw brief,
   editor state or unbounded source payload.
6. Publication copies media to new opaque paths and validates the complete
   public document before the database commit. Failure compensates copied
   objects as required by ADR-0017.
7. Loaders resolve the exact release and validated snapshot. There is no
   implicit latest version, cross-invitation fallback or partially valid
   render.

### Prohibited configuration surface

No canonical source, derived model, draft or public snapshot may contain or
execute client/brief-supplied JSX, HTML, CSS, class names, component imports,
routes, filesystem paths, Storage source paths, arbitrary URLs, arbitrary
tokens, arbitrary capability names, a generic `sections[]` page-builder model
or executable expressions. New vocabulary requires a reviewed, closed catalog
and release decision.

### Relationship to ADRs 0014–0017

- ADR-0014 remains the closed-contract foundation. Its “schema only, no
  loader” state was temporary and was superseded operationally by ADRs 0016
  and 0017.
- ADR-0015 remains the private-brief adapter boundary. This ADR places its
  resolved output inside `DesignConfig` and forbids the brief from becoming
  factual authority.
- ADR-0016 remains the single-release registry decision.
- ADR-0017 remains the publication and compensation contract. This ADR names
  the freshly compiled candidate as the approved draft and the committed copy
  as the public snapshot.

## Consequences

- Future compiler/schema issues have a single ownership matrix and cannot
  introduce a second facts or brief authority.
- `RuntimeFacts` may evolve privately without becoming public API or persisted
  state.
- The current physical `shared-runtime@1` shape is recognized as transitional;
  changing it still needs its own human-approved issue.
- The legacy template pipeline remains functional but is no longer confused
  with the target configuration contract.
- A first production publication is a one-way compatibility event and must be
  recorded deliberately.

## Alternatives considered

| Alternative | Why rejected |
| --- | --- |
| Persist `RuntimeFacts` as the draft | Exposes private source pointers and absence reasons, couples persistence to compiler internals and creates a candidate facts authority. |
| Treat `project_briefs` as a complete invitation source | Duplicates facts, lets free text control rendering and breaks ADR-0008/0009 ownership. |
| Treat package capabilities as executable capabilities | Entitlement without payload, renderer support and fallback produces advertised behavior that cannot run safely. |
| Continue calling both pipelines `InvitationConfig` | Conceals incompatible lifecycles and encourages accidental bridging between template and Shared Runtime data. |
| Freeze v1 immediately | Adds compatibility cost before a verified customer publication; the controlled pre-production window is sufficient and explicit. |
| Allow additive arbitrary sections/tokens | Recreates a page builder and bypasses closed renderer ownership. |

## Human gate and deferred work

This decision is documentation-only. Implementing the logical section names,
approval evidence, add-on/grant storage, Novi media catalog, schema changes,
migrations or compatibility policy requires a separate issue and explicit
human approval before any schema or persistence change begins.
