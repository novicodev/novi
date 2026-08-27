# component-definitions Specification

## Purpose
Capa de datos pura por template que declara cada campo editable del editor (incluida la superficie oculta editorial), transportada dentro de las entradas del registry según ADR-0002. Consumida por los tests de completitud (guard machine-managed) y por el editor generado (schema-driven-editor). Source of truth actualizado vía `novi-component-definition-layer` (2026-08-27).

## Requirements

### Requirement: FieldDefinition and ComponentDefinition Shapes
The system MUST export pure-data types `FieldDefinition` and `ComponentDefinition`. A ComponentDefinition MUST declare `sectionId` (SectionId or the `theme` pseudo-section), an exact Spanish `label`, and ordered `fields: FieldDefinition[]`. A FieldDefinition MUST declare a key path into `InvitationConfig`, a Spanish `label`, and `control` ∈ `text|textarea|color|date|time|toggle|image`; it MAY declare `placeholder`, `maxLength`, `fallbackKey`. Definitions MUST contain no components or functions (ADR-0002 data-only) and MUST live in template entry data (`src/templates/*/definitions.ts`, reachable via registry exports without importing editor or renderer code).

#### Scenario: Definitions are pure data
- GIVEN `src/templates/*/definitions.ts` of both templates
- WHEN imports resolve
- THEN no component/function exports; reachable from the registry entry with zero editor/renderer imports

#### Scenario: Control enum validity
- GIVEN every FieldDefinition in both templates
- WHEN validated
- THEN `control` ∈ the enum, and the enum includes `time` (hora inputs)

### Requirement: Definition Completeness Guard
A completeness test MUST fail `pnpm test` when: (a) a renderOrder SectionId or the `theme` pseudo-section lacks a ComponentDefinition, or (b) a FieldDefinition key path does not exist in `InvitationConfigSchema` (no dead controls). Exemptions MUST be declared explicitly and MUST NOT grow silently: **gallery** (bespoke panel in v1) and **musicUrl** (deferred — no consuming renderer section).

#### Scenario: Editable-surface coverage
- GIVEN basic-event-v1, editorial-calida-v1 and elegante-v1
- WHEN the completeness test runs
- THEN every renderOrder section + `theme` has a definition, and editorial definitions include intro.story, intro.guestLabel, photoShare.url, photoShare.pending and the 8 editorial theme tokens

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

#### Scenario: Editor consumes registry generically
- GIVEN definitions reachable from the registry entry
- WHEN editor tab/field resolution runs for the templates
- THEN no template-id literals exist in editor code

#### Scenario: Test guards sync, not editor logic
- GIVEN a new template registered with its 3 one-line registrations
- WHEN `pnpm test` runs without the 3 test-guard syncs
- THEN the suite stays RED (TEMPLATE_IDS, loadDefs, exemptions, COMPOSES map, case-6 pin) — the syncs are guards, not editor/renderer logic
