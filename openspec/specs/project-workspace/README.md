# project-workspace

Workspace admin-only del proyecto con lifecycles independientes `project → event → invitation`: el estado del proyecto y la publicación del evento/invitación no se acoplan.

## Scope

- Lifecycle independiente — `projects.status` ∈ `draft|ready|in_progress|review|approved` (sin `published`); transiciones server-validated y actor-attributed; `approved` con invitación no publicada y `in_progress` con invitación publicada son combinaciones válidas
- Creación guiada — un solo UX create-project: intake de evento, brief consecutivo, review; rutas/acciones autentican antes de leer y exigen `app_metadata.role = 'admin'`; non-admin fail-closed
- `project_invitation_implementations` — metadata descriptiva Astro-neutral (`kind` `astro|novi`, refs opcionales); NO es adapter, handoff, grant de autorización ni trigger de publicación
- RLS — fail-closed para projects, briefs, tasks, activity, assets e implementation metadata; anon/non-admin sin filas ni writes; service role solo en server actions de confianza; Storage con contención de proyecto

## Spec

[`spec.md`](./spec.md) — 4 requirements, 4 escenarios.

## Related

- `project-brief` — brief canónico del proyecto
- `project-collaboration` — tasks, actividad y assets
- `event-management` — publicación del evento/invitación (event-owned, ADR-0009)
- `commercial-hierarchy` — estado comercial del proyecto
- ADR-0009: Project Brief and Internal Collaboration
- Change: `novi-project-brief-collaboration` (2026-09-01)