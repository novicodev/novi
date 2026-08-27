# invitation-editor Specification

## Purpose
Editor visual `/admin/events/[id]/edit` con Zustand, paneles generados desde las definiciones del template (schema-driven editor) y preview instantáneo vía `InvitationRenderer` puro. Supabase es fuente de verdad.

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
