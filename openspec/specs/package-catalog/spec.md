# package-catalog Specification

## Purpose
Catálogo comercial de Novi: `packages` (tier comercial) y `templates` (identidad visual) como entidades INDEPENDIENTES unidas por el junction `package_templates` (disponibilidad por paquete). `templates.definition_ref` mapea al registry `TemplateId` (validación app-side, no FK). Superficie pública: lectura anónima del catálogo para el formulario de selección; escritura solo admin. Creado vía `sprint1-sales-machine` (2026-08-28). Actualizado vía `event-onboarding` (2026-08-28): `packages.capabilities jsonb` (IDs estructurados) como fuente de gate del wizard (`filterFormDefinition`), con contrato validado app-side contra un vocabulario conocido; `features` sigue siendo copy display y jamás gatea.

## Requirements

### Requirement: Package and Template Catalog Tables

The system MUST persist a commercial catalog in two independent tables. `packages` MUST store `id, name, slug UNIQUE, description, features jsonb, price numeric (nullable), timestamps`; `templates` MUST store `id, name, slug UNIQUE, description, definition_ref text NOT NULL, timestamps`. `templates.definition_ref` MUST be the registry `TemplateId` key (e.g. `editorial-calida-v1`) and MUST be validated app-side against `src/templates/registry.ts` keys (`isValidTemplateId`) in the Server Action before insert — it MUST NOT be a FK to any registry table. Package and template are INDEPENDENT: a package MAY expose many templates and a template MAY belong to many packages only through the junction.

#### Scenario: Catalog rows created with UNIQUE slugs

- GIVEN migration `20260828000002_create_packages.sql` and `20260828000003_create_templates.sql` applied
- WHEN a package and a template are inserted
- THEN rows persist with `slug` UNIQUE enforced; inserting a duplicate slug raises 23505

#### Scenario: definition_ref required and app-validated

- GIVEN a template row with `definition_ref`
- WHEN `createProjectDraft` validates it against `templateRegistry` keys
- THEN an unknown key is rejected (`INVALID_TEMPLATE`) before DB insert; the DB column itself has no FK

#### Scenario: Anon can read catalog

- GIVEN an anon client
- WHEN it `select`s from `packages` or `templates`
- THEN rows are returned (catalog read for the selection UI)

### Requirement: Package–Template Availability Mapping

The system MUST map package to its available templates through `package_templates`, a junction with composite PK `(package_id, template_id)` and `ON DELETE CASCADE` to both parents. The public selection UI MUST limit the template choices to the rows present in this junction for the selected package. Anon MUST be able to `SELECT` the junction for availability lookup; writes MUST be admin-only.

#### Scenario: Template list limited to package

- GIVEN package `básico` mapped only to `basic-event-v1`
- WHEN the public form loads templates for that package
- THEN only the junction rows for the package are offered; other templates are not selectable

#### Scenario: Junction cascade delete

- GIVEN a junction row `(package_id, template_id)`
- WHEN either parent is deleted
- THEN the junction row is removed by CASCADE (no orphans)

### Requirement: Catalog Access Control

`packages`/`templates`/`package_templates` MUST be anon-SELECTable (catalog read) and writeable ONLY by an authenticated admin (`app_metadata.role='admin'`). Anon INSERT/UPDATE/DELETE MUST be denied with 42501. This is the private-first catalog posture: read-only public surface, admin-only mutation.

#### Scenario: Anon read, admin write

- GIVEN anon and admin clients
- WHEN anon attempts `INSERT` on `packages`
- THEN denied (42501); admin performs full CRUD; anon `SELECT` still returns rows

### Requirement: Seeded Catalog

The seed migration `20260828000010_seed_catalog.sql` MUST create the Básico and Premium packages, the Basic Event and Editorial templates, and their junction mapping, idempotently (re-apply MUST NOT duplicate rows). Seeded `definition_ref` values MUST be valid registry `TemplateId` keys.

#### Scenario: Seed rows visible and idempotent

- GIVEN seed migration applied twice
- WHEN anon queries the catalog
- THEN 2 packages + 2 templates + junction rows exist exactly once; `package_templates` links resolve

### Requirement: Capability Matrix Contract

The catalog MUST define a capability matrix: `packages.capabilities jsonb` (structured capability IDs) is the gate source for the public wizard — `filterFormDefinition(def, capabilities)` (event-onboarding) MUST determine visible fields, and the capability contract MUST be validated app-side against a known capability vocabulary (unknown IDs MUST be rejected or ignored consistently — never crash the form). `features` remains copy display and MUST NOT act as a gate. Básico/Pro/Premium MUST share the SAME form definition — packages differ only in enabled capabilities, never in the questions asked.

#### Scenario: Capability IDs validated against vocabulary

- GIVEN a package row with a capability ID outside the known vocabulary
- WHEN the wizard resolves visible fields
- THEN the unknown ID is handled deterministically (rejected at validation or ignored) and the form still renders

#### Scenario: Matrix contract consistent across packages

- GIVEN Básico, Pro and Premium with `packages.capabilities` populated
- WHEN the capability matrix is queried for the wizard
- THEN each package resolves a deterministic capability set that filters the shared form without altering the questions

#### Scenario: features never gates

- GIVEN a `features` array containing a display string like "Hasta 50 invitados"
- WHEN field visibility is computed
- THEN `features` has zero effect; only `capabilities` IDs gate visibility