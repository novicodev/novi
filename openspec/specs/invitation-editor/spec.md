# invitation-editor Specification

## Purpose
Editor visual `/admin/events/[id]/edit` con Zustand, paneles generados desde las definiciones del template (schema-driven editor) y preview instantáneo vía `InvitationRenderer` puro. Supabase es fuente de verdad. Actualizado vía `event-onboarding` (2026-08-28): corrección admin de PROJECT events (Slice 3) — ver `form_answers` + config derivada, corregir el input (answers + datos estructurados) y re-derivar `invitation_config` vía la transform pura (sync unidireccional determinístico, ADR-0008); el editor jamás edita `invitation_config` a mano (transform-only writer). Actualizado vía `novi-project-brief-collaboration` (2026-09-01): boundary de compatibilidad con el workspace de proyecto — el brief NO reemplaza el editor ni es fuente de configuración; draft_config/assets/corrección answer-driven intactos.

## Requirements

### Requirement: Zustand Hydration and Live Preview
The system MUST cargar `draft_config` desde Supabase → hidratar `editorStore` → renderizar `InvitationRenderer` preview. Cada campo del editor (generated from definitions) MUST sincronizar su edición hacia `updateSection` — whether via RHF `watch` or controlled inputs is an implementation detail — y el preview MUST reflejar el cambio sin request.

#### Scenario: Load and preview on edit
- GIVEN evento con `draft_config` persistido
- WHEN se abre `/admin/events/[id]/edit`
- THEN `editorStore.setDraftConfig(draft_config)` y `InvitationRenderer` muestra estado actual

#### Scenario: Instant preview on field edit
- GIVEN panel Hero con `hero.title="Valentina"`
- WHEN usuario escribe "Valentina XV"
- THEN `updateSection('hero', {...hero, title:"Valentina XV"})` marca `isDirty=true` y preview actualiza en <100ms sin fetch

### Requirement: Explicit Save to draft_config
The system MUST persistir con `updateDraftConfig(eventId, draftConfig)` validado por `InvitationConfigSchema`. Guardar MUST escribir solo `draft_config` + `updated_at`; MUST NOT tocar `published_config`. `isDirty` MUST pasar a false tras éxito.

#### Scenario: Save keeps draft isolated
- GIVEN `isDirty=true`
- WHEN usuario pulsa Guardar
- THEN Server Action `UPDATE draft_config=:config, updated_at=now() WHERE id=:id` y toast éxito; recargar conserva cambios

#### Scenario: Block save on invalid Zod
- GIVEN `gallery` excede 12 imágenes
- WHEN Guardar valida
- THEN retorna error sin UPDATE y mantiene `isDirty=true`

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

### Requirement: Publish Flow Validated and Atomic
The system MUST validar `publishableSchema` (`eventDate` presente ∧ `hero.title` no vacío) antes de copiar. Publish MUST ser `UPDATE SET published_config=draft_config, status='published', published_at=now()` atómico. UI MUST deshabilitar Publicar con tooltip si inválido.

#### Scenario: Publish succeeds atomically
- GIVEN `draft_config` publishable
- WHEN usuario pulsa Publicar
- THEN una sentencia copia draft→published, status published y `published_at` se setea

#### Scenario: Publish disabled when not publishable
- GIVEN `eventDate` nulo
- WHEN usuario ve editor
- THEN botón Publicar disabled + tooltip "Requiere fecha y título"

### Requirement: Gallery Storage via Isolated Paths
The system MUST subir assets a `invitation-assets` con `events/{eventId}/gallery/{uuid}.{ext}` y `events/{eventId}/hero/{uuid}.{ext}` vía `lib/storage/paths.ts`. Editor MUST validar 12 imágenes máx, 5MB, MIME imagen.

#### Scenario: Upload gallery image
- GIVEN `eventId` y archivo 2MB jpg
- WHEN `uploadGalleryImage` genera `events/{id}/gallery/{uuid}.jpg`
- THEN sube a bucket público, retorna URL y la añade a `draftConfig.gallery`; preview muestra imagen

#### Scenario: Reject oversized gallery
- GIVEN 12 imágenes ya en `gallery`
- WHEN se intenta subir la 13ª o archivo 6MB
- THEN cliente rechaza con `GALLERY_FULL` o `FILE_TOO_LARGE` sin subir

### Requirement: Admin Correction of Project Events (Slice 3)

The admin editor MUST support reviewing and correcting PROJECT events (created by the commercial wizard) from the INPUT side: view the original `form_answers`, correct structured data, and recalculate `invitation_config` via the pure transform — a unidirectional, deterministic sync `form_answers → transform → invitation_config` (ADR-0008 invariant 3). The admin MUST NEVER edit both blobs manually: the editor edits the INPUT (`form_answers` + structured columns), and the system re-derives the OUTPUT (`invitation_config`) through the transform; hand-editing `invitation_config` as a second source of truth is forbidden (a second editor). Template resolution for project events MUST use the join `projects.template_id → templates.definition_ref` (not the `basic-event-v1` default), so definitions/Preview use the correct template. Pre-onboarding drafts without `form_answers` MUST degrade gracefully (see event-management delta).

#### Scenario: Admin corrects an answer and the projection re-derives

- GIVEN a project event with `form_answers` (e.g. guestCount 50) and derived `invitation_config`
- WHEN the admin corrects guestCount to 120 and saves
- THEN `form_answers` updates and the transform recalculates `invitation_config` deterministically; both stay consistent

#### Scenario: Project event resolves the correct template

- GIVEN a project event created with `editorial-calida-v1`
- WHEN the admin opens the editor
- THEN definitions/Preview derive from `editorial-calida-v1` via the `projects.template_id → templates.definition_ref` join, not the hardcoded default

#### Scenario: No manual double-write of blobs

- GIVEN the correction surface showing both `form_answers` and `invitation_config`
- WHEN the admin saves
- THEN only the input side is written; `invitation_config` is re-derived by the transform, never hand-edited alongside

#### Scenario: Draft without answers degrades gracefully

- GIVEN a pre-onboarding project event with `form_answers='{}'`
- WHEN the admin opens the correction surface
- THEN the derived `invitation_config` is shown with an empty-answers state; the flow does not error

### Requirement: Editor Writes Answers Never Config

The editor's correction flow MUST respect the form ≠ editor boundary (ADR-0008 invariant 6): the public wizard writes ANSWERS only; the pure transform is the sole writer of `invitation_config`; the visual editor remains the "exactly how it looks" surface. Slice 3 MUST NOT evolve the editor into a second onboarding input — the correction surface edits answers/structured data, and the transform re-derives the projection.

#### Scenario: Correction surface stays input-side

- GIVEN an admin correcting a project event
- WHEN the correction surface saves
- THEN it writes `form_answers`/structured columns; `invitation_config` changes only as the transform's deterministic output

### Requirement: Invitation Editor Compatibility Boundary

The project workspace MUST NOT replace the invitation editor or make `project_briefs.content` an editor configuration source. Legacy `draft_config`, `invitation_config`, published snapshots, invitation assets, and the existing project-event correction flow MUST remain available to authorized admins. Brief edits MUST NOT bridge into invitation data. Event/invitation publication owns published state independently from project approval.

#### Scenario: Brief edit leaves legacy draft intact

- GIVEN a project event with an editable legacy draft
- WHEN an admin edits only the project brief
- THEN `draft_config`, invitation assets, and the editor's template resolution remain unchanged

#### Scenario: Invitation correction remains answer-driven

- GIVEN an admin corrects project-event onboarding data in the invitation editor
- WHEN the correction is saved
- THEN the existing answer-to-projection flow applies and the project brief is not silently rewritten
