# Delta for component-definitions

## MODIFIED Requirements

### Requirement: Definition Completeness Guard

A completeness test MUST fail `pnpm test` when: (a) a renderOrder SectionId or the `theme` pseudo-section lacks a ComponentDefinition, or (b) a FieldDefinition key path does not exist in `InvitationConfigSchema` (no dead controls). Exemptions MUST be declared explicitly and MUST NOT grow silently: **gallery** (bespoke panel in v1) and **musicUrl** (deferred — no consuming renderer section).

#### Scenario: Editable-surface coverage

- GIVEN basic-event-v1, editorial-calida-v1 and elegante-v1
- WHEN the completeness test runs
- THEN every renderOrder section + `theme` has a definition, and editorial definitions include intro.story, intro.guestLabel, photoShare.url, photoShare.pending and the 8 editorial theme tokens
(Previously: GIVEN enumeraba solo los 2 templates.)

#### Scenario: No dead controls

- GIVEN all FieldDefinition key paths
- WHEN resolved against `InvitationConfigSchema`
- THEN every path resolves (a musicUrl field fails unless its exemption is declared)

#### Scenario: Exemption drift caught

- GIVEN a schema field with no definition and no declared exemption
- WHEN `pnpm test` runs
- THEN the completeness test fails naming the missing key

### Requirement: Registration Economy (ADR-0002 amendment)

Adding a template SHOULD require only: the template folder (incl. `definitions.ts`) + 3 one-line static registrations (registry entry, `TemplateIdSchema` literal, renderer `COMPOSES`) + 3 scoped test-guard syncs (`definitions.test.ts` TEMPLATE_IDS/loadDefs/exemptions, `registry.test.ts` local COMPOSES map, `source-contracts.test.ts` case-6 pin) — zero editor or renderer-logic edits. DB CHECK migration ships pre-rows with rollback notes (in-slice for the demo, per `event-management`). A template reusing basic's sections inherits basic's documented exemption set (SHARED + EDITORIAL_ONLY_LEAVES) without new keys.
(Previously: omitía los 3 test-guard syncs y trataba la migración CHECK como follow-up fuera de slice.)

#### Scenario: Editor consumes registry generically

- GIVEN definitions reachable from the registry entry
- WHEN editor tab/field resolution runs for the templates
- THEN no template-id literals exist in editor code

#### Scenario: Test guards sync, not editor logic

- GIVEN a new template registered with its 3 one-line registrations
- WHEN `pnpm test` runs without the 3 test-guard syncs
- THEN the suite stays RED (TEMPLATE_IDS, loadDefs, exemptions, COMPOSES map, case-6 pin) — the syncs are guards, not editor/renderer logic