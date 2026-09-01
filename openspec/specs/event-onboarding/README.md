# event-onboarding

Sistema canónico, declarativo y guiado de captura de información de evento: registro `EventFormDefinition` (base + delta `boda`), filtro por capacidades del paquete, answers canónicas en `events.form_answers` y transform pura → `invitation_config`.

## Scope

- `EventFormDefinition` — tipos declarativos (sections + fields con `id` estable, `label`, `control`, `capability`, `mapsTo`), registro central, `getEventFormDefinition(eventType)`, `filterFormDefinition(def, capabilities)`
- `EventFormAnswersSchema` — zod derivado del registro; grupos A (esenciales) + B (contenido) en scope; C (recursos) + D (visuales) diferidos (Slice 4)
- `events.form_answers` — blob CANONICAL de respuestas (privado, nunca anon-readable); `invitation_config` = proyección DERIVADA vía transform pura (merge `updateSection` sobre template default)
- `createProjectDraft` v2 — valida answers, guards intactos, transform server-side, `InvitationConfigSchema` strict boundary, RPC v2 (`p_form_answers`)
- Data ownership ADR-0008 — un solo hogar canónico por campo (A. Event columnas / B. form_answers / C. invitation_config / D. Project)
- Sync admin unidireccional determinístico: `form_answers → transform → invitation_config`

## Spec

[`spec.md`](./spec.md) — 9 requirements, 16 escenarios.

## Related

- `public-event-onboarding` — wizard guiado multi-step que consume el registro
- `event-management` — columna `form_answers` + template correcto para project events
- `commercial-hierarchy` — `packages.capabilities` + RPC v2 `create_project_draft`
- `package-catalog` — contrato de matriz de capacidades
- `invitation-editor` — corrección admin (Slice 3) con sync answers→config
- `project-brief` — brief canónico separado de `form_answers` (sin espejo)
- ADR-0008: Canonical Event-Info Capture
- Change: `event-onboarding` (2026-08-28) · `novi-project-brief-collaboration` (2026-09-01)