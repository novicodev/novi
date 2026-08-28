# component-definitions Specification

## Purpose
Capa de datos pura por template que declara cada campo editable del editor (incluida la superficie oculta editorial), transportada dentro de las entradas del registry según ADR-0002. Consumida por los tests de completitud (guard machine-managed) y por el editor generado (schema-driven-editor). Source of truth actualizado vía `novi-component-definition-layer` (2026-08-27).

## Requirements

### Requirement: FieldDefinition and ComponentDefinition Shapes

The system MUST export pure-data types `FieldDefinition` and `ComponentDefinition`. A ComponentDefinition MUST declare `sectionId` (SectionId or the `theme` pseudo-section), an exact Spanish `label`, and ordered `fields: FieldDefinition[]`. A FieldDefinition MUST declare a key path into `InvitationConfig`, a Spanish `label`, and `control` ∈ `text|textarea|color|date|time|toggle|image|select`; it MAY declare `placeholder`, `maxLength`, `fallbackKey`. Un FieldDefinition con `control:"select"` MAY declarar `options: {label, value}[]` (string-enum de variantes). En Opción A `select` se entrega como machinery — entrada exhaustiva en `CONTROL_BEHAVIOR` + render + cobertura de test — **sin instancias de campo**: las variantes por sección son Opción C (follow-up), no este cambio. Definitions MUST contain no components or functions (ADR-0002 data-only) and MUST live in template entry data (`src/templates/*/definitions.ts`, reachable via registry exports without importing editor or renderer code).
(Previously: `control` ∈ `text|textarea|color|date|time|toggle|image`; sin `select`.)

#### Scenario: Definitions are pure data

- GIVEN `src/templates/*/definitions.ts` of both templates
- WHEN imports resolve
- THEN no component/function exports; reachable from the registry entry with zero editor/renderer imports

#### Scenario: Control enum validity

- GIVEN every FieldDefinition in both templates
- WHEN validated
- THEN `control` ∈ the enum, and the enum includes `time` (hora inputs) y `select` (string-enum de variantes) con entrada exhaustiva en `CONTROL_BEHAVIOR`

### Requirement: Definition Completeness Guard

A completeness test MUST fail `pnpm test` when: (a) a renderOrder SectionId or the `theme` pseudo-section lacks a ComponentDefinition, or (b) a FieldDefinition key path does not exist in `InvitationConfigSchema` (no dead controls). Exemptions MUST be declared explicitly, MUST carry a reason, and MUST NOT grow silently. `gallery` (bespoke panel in v1) permanece como única exención shared. `musicUrl` deja de ser exención "deferred": la sección shared `MusicPlayer` la consume (shared-primitives). Semántica por template (pin dual-layer): un template cuyo `renderOrder` incluye la sección consumidora (editorial-calida-v1 con `music`) MUST definir `musicUrl` — el test de pin MUST afirmar "definición presente iff sección consumidora presente en `renderOrder`"; un template sin la sección (basic, elegante) MUST declarar exención per-template explícita con la razón nueva "not consumed by this template's renderOrder". Un tipo de control sin instancias de campo (`select` en Opción A) MUST NOT violar dead-surface: el guard checa key paths de FIELDS, no tipos sin uso.
(Previously: `musicUrl` era exención shared "deferred — no consuming renderer section"; el guard checaba campos muertos sin distinguir tipos de control.)

#### Scenario: Editable-surface coverage

- GIVEN basic-event-v1, editorial-calida-v1 and elegante-v1
- WHEN the completeness test runs
- THEN every renderOrder section + `theme` has a definition, y editorial define `musicUrl` (sección `music` presente en su `renderOrder`)

#### Scenario: No dead controls

- GIVEN all FieldDefinition key paths
- WHEN resolved against `InvitationConfigSchema`
- THEN every path resolves; un field `musicUrl` resuelve para templates cuya `renderOrder` incluye la sección consumidora; una hoja nueva del schema sin definición y sin exención per-template declarada falla
(Previously: un field musicUrl fallaba a menos que su exención estuviera declarada.)

#### Scenario: MusicPlayer pin test (dual-layer)

- GIVEN `definitions.test.ts` con `musicUrl` definida en editorial y exención per-template ("not consumed by this template's renderOrder") en basic/elegante
- WHEN corre `pnpm test`
- THEN el pin afirma definición presente iff sección consumidora en `renderOrder`; la razón vieja "deferred" sin reemplazo per-template falla como stale (staleExemptions)

#### Scenario: Control type without instances is not dead surface

- GIVEN Opción A entrega `select` sin instancias de campo
- WHEN corre el guard de completitud
- THEN no viola dead-surface (el guard resuelve key paths de fields, no tipos sin uso); cero controles muertos renderizados en el editor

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