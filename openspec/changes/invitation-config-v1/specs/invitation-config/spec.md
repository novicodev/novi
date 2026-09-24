# InvitationConfigV1 delta specification

## ADDED Requirements

### Requirement: Canonical source ownership

The compiler MUST treat corrected reachable `events.form_answers` and the
structured `events` fields assigned by ADR-0008 as the sole factual authority;
the current validated `project_briefs` row as the authority for creative
preferences and direction; package plus explicit add-on/grant records as the
authority for commercial entitlements; and same-project `project_assets` or a
rights-reviewed Novi catalog as the authority for media identity. Derived
models, legacy template configuration, drafts and public snapshots MUST NOT
become a second source of truth.

#### Scenario: Brief conflicts with a fact

- GIVEN a brief repeats an event fact differently from its canonical event answer
- WHEN the server compiles the invitation
- THEN it uses the canonical event value and ignores or reports the conflicting brief value as factual input

#### Scenario: Legacy projection conflicts with answers

- GIVEN `events.invitation_config` differs from corrected reachable answers
- WHEN the Shared Runtime compiler resolves facts
- THEN the legacy projection cannot overrule the answer or owning structured event column

### Requirement: Server-only derived models

The compiler MUST derive `RuntimeFacts`, `ContentConfig`, `DesignConfig` and
`CapabilityConfig` server-side. `RuntimeFacts` MUST retain private
presence/source diagnostics and MUST NOT be persisted in `runtime_draft` or
`published_runtime`. `InvitationConfigV1` MUST contain only the minimal public
factual projection plus separated Content, Design and Capability sections.

#### Scenario: RuntimeFacts stays private

- GIVEN compilation produces field sources and absence reasons
- WHEN a private draft and public snapshot are serialized
- THEN neither document contains the `RuntimeFacts` object, source field paths or absence diagnostics

#### Scenario: Configuration concerns remain separate

- GIVEN a valid compiler result
- WHEN `InvitationConfigV1` is validated
- THEN editorial slots, resolved design decisions and executable capabilities occupy distinct bounded sections

### Requirement: Executable capabilities fail closed

`CapabilityConfig` MUST enable a runtime capability only when its commercial
entitlement, valid public payload, exact-release renderer support and closed
fallback policy are all present. UI copy, package feature copy, answers and
brief preferences MUST NOT grant runtime behavior.

#### Scenario: Entitled capability has no payload

- GIVEN the project is entitled to a capability but its safe public payload is missing
- WHEN `CapabilityConfig` is derived
- THEN the capability is absent or closed as unavailable and the renderer does not advertise it as executable

#### Scenario: Brief requests an unentitled capability

- GIVEN a brief asks for behavior not present in the resolved commercial entitlements
- WHEN `CapabilityConfig` is derived
- THEN the request does not enable that behavior

### Requirement: Validated draft and approval boundary

A validated draft MUST be a complete schema-valid `InvitationConfigV1`
candidate and MAY be persisted privately for preview. The presence of
`runtime_draft` MUST NOT itself represent approval. Publication MUST reread the
scoped canonical sources, compile and validate a fresh candidate, and bind the
authorized approval action to that exact candidate/source identity.

#### Scenario: Saved preview becomes stale

- GIVEN a validated private draft exists and one canonical source changes
- WHEN an admin publishes
- THEN publication recompiles from the current sources rather than copying the stale draft

#### Scenario: Draft exists without publication approval

- GIVEN `runtime_draft` contains a valid document
- WHEN no authorized publication action succeeds
- THEN the invitation remains unpublished and the draft is not public evidence of approval

### Requirement: Immutable public snapshot

Publication MUST validate a complete public-safe document, replace private
asset IDs with new opaque public copies and commit the exact draft, full public
snapshot and event publication state as one database operation. A published
snapshot MUST NOT be patched in place; republishing MUST create and validate a
new complete snapshot before atomically replacing the active value. This
requirement does not mandate snapshot history.

#### Scenario: Source edit does not mutate public output

- GIVEN a valid public snapshot and a later edit to answers, brief or assets
- WHEN no republish succeeds
- THEN the existing public invitation is byte-for-byte unaffected by that source edit

#### Scenario: Publication fails after copying media

- GIVEN media was copied for a publication attempt
- WHEN public validation or the database commit fails
- THEN no new snapshot becomes visible and objects copied by that attempt are compensated

### Requirement: LegacyTemplateConfig transition boundary

Architecture documentation MUST use `LegacyTemplateConfig` for the existing
`InvitationConfigSchema` plus
`invitation_config`/`draft_config`/`published_config` family. This conceptual
name MUST NOT by itself rename TypeScript symbols, columns, stored JSON or the
`/<slug>` route. The legacy family MUST NOT be treated as the
`InvitationConfigV1` authority or persistence lifecycle.

#### Scenario: Both pipelines remain isolated

- GIVEN an event has legacy template configuration and a Shared Runtime draft
- WHEN either pipeline is edited or published
- THEN no value crosses to the other pipeline without an explicit reviewed migration

### Requirement: Closed data-only contract

No source, derived model, draft or public snapshot SHALL contain or execute
input-supplied JSX, HTML, CSS, class names, component identifiers/imports,
routes, filesystem paths, private Storage paths, signed or arbitrary URLs,
arbitrary tokens, arbitrary capability names, executable expressions or a
generic `sections[]` page-builder model. New vocabulary MUST be registered in
a closed release catalog and reviewed.

#### Scenario: Brief includes presentation code

- GIVEN a brief or answer contains markup, styles, a route or a component name
- WHEN the compiler validates inputs
- THEN that value cannot control output structure, styling, navigation or execution

### Requirement: Invitation isolation

Compilation MUST root every source join in one project/event scope. Client
assets MUST belong to that project, be classified for invitation use and carry
explicit consent. Reference assets, private fingerprints, raw brief content,
guest identity and approval from another invitation MUST NOT cross the
boundary. Guest personalization MUST be resolved per request and MUST NOT be
stored in the shared snapshot.

#### Scenario: Asset belongs to another project

- GIVEN a caller supplies an otherwise valid asset ID owned by a different project
- WHEN the invitation is compiled or published
- THEN the operation fails closed without exposing or copying that asset

#### Scenario: Personalized request renders

- GIVEN a published shared snapshot and a valid invitation token
- WHEN the public route resolves the guest
- THEN guest identity enriches only that request and the persisted snapshot remains unchanged

### Requirement: Pre-production v1 evolution and freeze

Before the first verified customer production publication under
`shared-runtime@1` or an explicit maintainer release-acceptance decision,
whichever occurs first, an in-place v1 contract correction MAY occur only as an
explicitly reviewed atomic schema/compiler/renderer/docs/tests change. Existing
development documents MUST be rebuilt, not silently migrated. Any schema or
persistence change MUST receive human approval first.

After that freeze event, v1 document shape, required fields, vocabulary,
capability payloads and renderer interpretation MUST remain compatible with
existing snapshots. A contract or semantic change MUST require a new release
decision. This requirement MUST NOT be interpreted as creating v2 or
multi-release support.

#### Scenario: Breaking correction before freeze

- GIVEN no production v1 snapshot or explicit release acceptance exists
- WHEN maintainers approve a breaking v1 correction
- THEN all contract surfaces and tests change together and development documents are rebuilt

#### Scenario: Semantic change after freeze

- GIVEN the v1 freeze event has occurred
- WHEN a proposal changes a layout meaning, capability payload or accepted document shape
- THEN it cannot ship in place as `shared-runtime@1`
