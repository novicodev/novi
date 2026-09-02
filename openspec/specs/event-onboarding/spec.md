# event-onboarding Specification

## Purpose
Sistema canónico, declarativo y guiado de captura de información de evento: registro `EventFormDefinition` (base + delta `boda`), filtro por capacidades del paquete, answers canónicas en `events.form_answers` y transform pura → `invitation_config`. Creado vía `event-onboarding` (2026-08-28). Actualizado vía `novi-project-brief-collaboration` (2026-09-01): `ProjectBriefDefinition`/`project_briefs.content` como contrato separado (brief y answers de evento NUNCA se espejan), empty `form_answers` legacy degrada sin backfill.

## Requirements

### Requirement: Declarative EventFormDefinition Registry

The system MUST model event-info capture declaratively: `EventFormDefinition` types (sections + fields, each field with stable `id`, Spanish `label`, `control`, optional `options`/`required`/`placeholder`/`help`/`maxLength`, optional `capability` gate and `mapsTo` config path) plus a central registry composed of a shared base definition and per-type deltas. `getEventFormDefinition(eventType)` MUST resolve the merged definition for a valid `EventType` (`boda|xv|cumpleanos|otro`, reusing the schema enum). Groups A (essentials: type, celebrant, date, time, location, address, guestCount, additional info) and B (invitation content: hosts/protagonists, message, welcome, celebration info, dressCode, gifts, contact/RSVP) MUST be in scope; groups C (resources) and D (visual preferences) MUST NOT appear in this change's definitions (deferred, Slice 4).

#### Scenario: Boda definition merges base plus delta

- GIVEN `eventType="boda"` and a registered delta for `boda`
- WHEN `getEventFormDefinition("boda")` resolves
- THEN the merged definition contains base sections plus `boda`-specific fields, with stable field ids

#### Scenario: Unknown event type resolves to base

- GIVEN `eventType` without a registered delta
- WHEN `getEventFormDefinition` resolves
- THEN the base definition is returned unchanged; new types require schema + RPC + CHECKs updates (out of scope)

### Requirement: Capability-Filtered Definition Resolution

The system MUST filter a definition against package capabilities with `filterFormDefinition(def, capabilities)`: gated fields whose capability is present in `packages.capabilities` stay visible, gated fields whose capability is absent MUST disappear, ungated fields MUST remain visible. All packages (Básico/Pro/Premium) MUST share the SAME form definition — capabilities only hide/show fields, never change the questions.

#### Scenario: Field hidden for package without capability

- GIVEN a package whose `capabilities` lacks `photos`
- WHEN `filterFormDefinition(def, capabilities)` runs
- THEN the `photos`-gated field is absent; ungated fields remain

#### Scenario: Same form across tiers

- GIVEN Básico, Pro and Premium with different capability sets
- WHEN each package's visible definition is derived
- THEN all derive from the same base definition; only the filtered views differ

### Requirement: form_answers as Canonical Answers

`events.form_answers` MUST be the CANONICAL representation of what the client responded — NOT a cache of `invitation_config` (ADR-0008). It is private: never anon-readable (CHAR-002 pattern), written only through the server-side RPC path, single source of truth for onboarding answers. Pre-onboarding drafts MUST degrade gracefully: rows without `form_answers` read as default `'{}'` (no data migration).

#### Scenario: Answers persisted as canonical blob

- GIVEN a project draft created through the guided wizard
- WHEN the RPC v2 inserts the event
- THEN `events.form_answers` holds the raw answers tree the client responded

#### Scenario: form_answers never anon-readable

- GIVEN an anon client and a project event with `form_answers`
- WHEN anon selects `form_answers` directly
- THEN denied (42501); no onboarding answer leaks

### Requirement: Pure Answer Transforms

The system MUST derive the structured `events` columns and the render projection from answers through PURE transforms: `answersToEventColumns(answers)` and `answersToInvitationConfig(answers, templateDefaultConfig)` (merge with `updateSection` semantics). `invitation_config` MUST be a DERIVED projection for the renderer/editor — NOT the primary source of onboarding answers (ADR-0008). The transform is the ONLY writer of `invitation_config` from answers; the client MUST never assemble config.

#### Scenario: Answers map to structured columns and projection

- GIVEN an answers tree with date/time/location/guestCount/hosts/message
- WHEN both transforms run server-side
- THEN structured columns hold date/time/location and `invitation_config` holds the derived projection merged over the template default

#### Scenario: Transform is hermetic

- GIVEN the same answers and template default
- WHEN the transform runs twice
- THEN the output is byte-identical (pure, deterministic — unit-testable without DOM)

### Requirement: Guided Submission Pipeline

`createProjectDraft` v2 y el pipeline privado (`save_project_onboarding_checkpoint` + `complete_project_onboarding`) MUST validar el answers tree contra `EventFormAnswersSchema`, preservar safeguards (honeypot/idempotency/rate-limit donde apliquen), correr transforms puros server-side (`buildCorrectedEventState` → `invitation_config` derivado), re-validar contra `InvitationConfigSchema`, y persistir `form_answers`. Para el flujo privado, la creación del proyecto es previa (conversión admin); el wizard privado completa `form_answers`/`invitation_config`/`brief`/`assets` con checkpoints y finaliza `draft→ready`. Final validation MUST re-run before persist (wizard state ≠ persisted truth).

#### Scenario: Valid answers create the draft (direct)
- GIVEN un answers tree válido vía `createProjectDraft` v2
- WHEN ejecuta
- THEN crea customer→order→project→event con `form_answers`

#### Scenario: Private checkpoint completes the draft
- GIVEN un proyecto `draft` creado por conversión admin y un token `active`
- WHEN el cliente guarda secciones y finaliza con `completeProjectOnboarding`
- THEN checkpoints reanudables persisten `form_answers`/`invitation_config`/`brief` y la finalización `draft→ready` es atómica

#### Scenario: Invalid answers rejected before RPC
- GIVEN un answers tree inválido
- WHEN valida
- THEN retorna error y nunca persiste

### Requirement: One Canonical Home per Field

The system MUST follow the ADR-0008 data-ownership rule — one canonical home per field, no duplicated data with no winner:

| Destination | Role | Fields |
|---|---|---|
| A. Event (structured `events` cols) | Operational, indexable | `type, date, time, location, celebrant` |
| B. `form_answers` | Flexible onboarding answers | `guestCount, hosts, message, dressCode…` |
| C. `invitation_config` | Render projection ONLY (derived copies) | `hero, story, event section, dressCode…` |
| D. Project (`projects` row) | Commercial unit — NOT an answer destination | `package_id, template_id, slug, status` |

A field MUST live in exactly ONE canonical home (A or B); C holds only derived copies.

#### Scenario: A field has one canonical home

- GIVEN `guestCount` (no indexable column) and `eventDate` (structured column)
- WHEN the pipeline persists
- THEN `guestCount` lives only in `form_answers`; `eventDate` lives only in `events.date`; neither is duplicated into another blob as a second source

### Requirement: Unidirectional Deterministic Admin Sync

Slice 3 admin sync MUST be unidirectional and deterministic: `form_answers → transform → invitation_config` (ADR-0008). The admin edits the INPUT (view original answers, correct structured data, update `form_answers`) and the system re-derives the OUTPUT (`invitation_config`) via the pure transform. The admin MUST NEVER edit both blobs manually — that recreates two sources of truth / a second editor.

#### Scenario: Admin correction re-derives the projection

- GIVEN an admin corrects `form_answers` (e.g. guestCount) on a project event
- WHEN the correction is saved
- THEN the transform recalculates `invitation_config` deterministically and both blobs stay consistent

#### Scenario: Both-blobs manual edit is forbidden

- GIVEN an admin surface offering answers and config editing
- WHEN a save is attempted
- THEN only the answers/structured input is accepted; `invitation_config` is never hand-edited from the admin (transform-only writer)

### Requirement: Brief and Event Answer Separation

`EventFormDefinition`, `events.form_answers`, and the `form_answers -> invitation_config` transform MUST remain authoritative for event onboarding. `ProjectBriefDefinition` and `project_briefs.content` MUST be separate contracts. The single create-project flow MUST collect event intake before the brief, then review both; the backend MUST store `Event.form_answers` and `ProjectBrief.content` separately. A brief save MUST NOT write event answers or invitation configuration.

#### Scenario: Wizard answers remain canonical

- GIVEN a project event created through the guided wizard
- WHEN the project brief is created or edited
- THEN `events.form_answers` remains the raw canonical answer tree and its existing transform remains authoritative

#### Scenario: No implicit mirror

- GIVEN a brief containing similarly named date or host fields
- WHEN it is saved
- THEN no matching key is copied into `form_answers` or `invitation_config`

### Requirement: Legacy Empty Compatibility

Rows with missing or empty `form_answers` MUST continue to degrade to the existing empty state. Adding project briefs MUST NOT require backfilling answers or changing the wizard definition registry.

#### Scenario: Pre-onboarding event remains usable

- GIVEN a project event whose `form_answers` is `{}`
- WHEN an admin opens onboarding-related data
- THEN the existing empty-answer behavior appears and the brief is shown separately