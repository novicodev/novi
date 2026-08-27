# Delta for invitation-editor

## MODIFIED Requirements

### Requirement: Zustand Hydration and Live Preview

The system MUST cargar `draft_config` desde Supabase → hidratar `editorStore` → renderizar `InvitationRenderer` preview. Cada campo del editor (generated from definitions) MUST sincronizar su edición hacia `updateSection` — whether via RHF `watch` or controlled inputs is an implementation detail — y el preview MUST reflejar el cambio sin request.
(Previously: every panel was required to be RHF with `watch → updateSection`.)

#### Scenario: Load and preview on edit

- GIVEN evento con `draft_config` persistido
- WHEN se abre `/admin/events/[id]/edit`
- THEN `editorStore.setDraftConfig(draft_config)` y `InvitationRenderer` muestra el estado actual

#### Scenario: Instant preview on field edit

- GIVEN panel Hero con `hero.title="Valentina"`
- WHEN usuario escribe "Valentina XV"
- THEN `updateSection('hero', {...hero, title:"Valentina XV"})` marca `isDirty=true` y el preview actualiza en <100ms sin fetch

## ADDED Requirements

### Requirement: Multi-Issue Save Error Surfacing

On editor save, a validation failure MUST surface ALL issues with their field paths (never only `issues[0].message`), MUST NOT write `draft_config`, and MUST keep `isDirty=true`. This strictness exists ONLY at the editor save boundary (see config-migration).

#### Scenario: All issues returned by the action

- GIVEN a draft with two invalid fields
- WHEN `updateDraftConfig` validates
- THEN it returns both issues with paths and performs no UPDATE

#### Scenario: All issues shown in UI

- GIVEN a failed save
- WHEN the toast/panel renders
- THEN every issue is listed with its field path; `isDirty` remains true
