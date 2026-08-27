# schema-driven-editor Specification

## Purpose
El editor genera todos los tabs y controles de campo desde las definiciones del template (registry-sourced); el field JSX escrito a mano se elimina; el panel bespoke de galería se preserva como slot declarado; los anchors e2e son el contrato vinculante de compatibilidad. Source of truth creado vía `novi-component-definition-layer` (2026-08-27).

## Requirements

### Requirement: Definition-Driven Tabs and Controls
`EditorClientWrapper` MUST derive tabs and field controls from the template's ComponentDefinitions (registry-sourced). Hand-written per-field JSX MUST be removed except the bespoke gallery panel (Storage upload + reorder + limit-12 — not expressible as a simple field; `imageList` documented as future extension). No `musicUrl` control MUST be generated in v1 (dead surface until a renderer section consumes it).

#### Scenario: Generated editor exposes the hidden surface
- GIVEN an editorial-calida-v1 event
- WHEN the editor opens
- THEN tabs/controls derive from definitions; story, guestLabel, photoShare.url/pending and the 8 editorial tokens are editable, and preview updates without request

#### Scenario: No musicUrl control
- GIVEN the editor surface derived from definitions
- WHEN enumerated
- THEN no musicUrl control exists

### Requirement: Field Value Semantics
Generated fields MUST (a) display the `fallbackKey` cross-field default when the target is null (e.g. `countdown.targetDate` ← `event.date`), and (b) coerce empty-string input → `null` when writing nullable fields, so the JSON-deep-equal `isDirty` check stays sound.

#### Scenario: fallbackKey display
- GIVEN `countdown.targetDate=null` and `event.date` set
- WHEN the targetDate field renders
- THEN it shows `event.date`

#### Scenario: Empty-string coercion
- GIVEN a nullable text field cleared by the user
- WHEN `updateSection` fires
- THEN the stored value is `null`, not `""`

#### Scenario: No false dirty on untouched load
- GIVEN config loaded and no edits made
- WHEN the save flow is exercised
- THEN `isDirty=false` and Guardar round-trips without spurious diff

### Requirement: E2E Compatibility Anchor Contract
The generated editor MUST preserve exactly: `data-testid="editor-shell"` and `"toast-message"`; Spanish labels `Fecha` and `Título` (exact); a tab named exactly `Hero`; buttons `Guardar`/`Publicar`; and the Fuente input placeholder `"Georgia, serif"`. Definitions MUST carry these strings so they are unit-assertable; the 4 existing e2e specs MUST pass unchanged (in-slice e2e edits only on documented drift).

#### Scenario: E2E suite green unchanged
- GIVEN the rewritten editor
- WHEN create-edit-publish, characterization, published-isolation and slug-collision specs run
- THEN all pass with zero anchor edits

#### Scenario: Anchor strings pinned in definitions
- GIVEN definitions of both templates
- WHEN asserted
- THEN hero section label === "Hero"; `event.date` label === "Fecha"; `hero.title` label === "Título"; `theme.fontFamily` placeholder === "Georgia, serif"
