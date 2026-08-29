# public-event-onboarding

Wizard público guiado multi-step de captura de evento en `/request`: cards visuales de tipo de evento, navegación conceptual sin numeración, campos filtrados por definición/capacidades, y creación del project draft completo.

## Scope

- Pantalla visual de tipo de evento (Boda / Cumpleaños / XV / Bautizo / Otro) — única pantalla single-choice
- Navegación conceptual: **Tipo de evento → Tu evento → Información → Revisar → Crear proyecto**; sin "Paso 1/2/4" visible
- Back-nav sin pérdida de datos (store zustand + RHF por-step, `safeParse` manual, sin deps nuevas)
- Campos no aplicables desaparecen por definición/capacidades (`filterFormDefinition`)
- Wizard state ≠ persisted truth: estado → validación final → RPC → `form_answers` → project/event; validación final re-corre antes de crear
- Reemplaza los campos de evento del `ProjectForm`; `RequestForm` (asesoría) congelado
- Anchors e2e actualizados in-slice (`create-project-draft.spec.ts`)

## Spec

[`spec.md`](./spec.md) — 6 requirements, 11 escenarios.

## Related

- `event-onboarding` — registro declarativo y transforms que el wizard consume
- `commercial-hierarchy` — `createProjectDraft` v2 + RPC v2
- `package-catalog` — capacidades que filtran campos
- `event-management` — `events.form_answers` como verdad persistida
- ADR-0008: Canonical Event-Info Capture
- Change: `event-onboarding` (2026-08-28)