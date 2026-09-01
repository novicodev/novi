# project-brief

Almacenamiento canónico del brief de proyecto (`project_briefs`) separado del onboarding de evento (`events.form_answers`) y de la proyección de invitación (`invitation_config`). El MVP es admin-only y no reemplaza el editor de invitaciones ni el flujo de creación pública.

## Scope

- `project_briefs` — una fila current por proyecto (`project_id` como PK/FK), columnas tipadas estables (title/summary) + `content jsonb` acotado validado por `ProjectBriefDefinition`
- `definition_id` / `definition_version` — identidad del esquema; `revision` — contador de concurrencia optimista (OCC), conflicto rechazado sin sobreescribir
- `ProjectBriefDefinition` — registro declarativo separado de `EventFormDefinition`; writes server-side validados, fail-closed si la definición no está disponible
- Flujo de creación única — intake de evento, luego brief, luego review; transacción backend crea `Project` + `Event(form_answers)` + `ProjectBrief(content)` + actividad de creación separados
- Compatibilidad — brief edits NUNCA escriben `form_answers`, `invitation_config`, `draft_config` ni snapshots publicados; empty answers, drafts legacy y `project_id IS NULL` siguen válidos

## Spec

[`spec.md`](./spec.md) — 3 requirements, 4 escenarios.

## Related

- `project-workspace` — lifecycle independiente y boundary admin del workspace
- `project-collaboration` — tasks, actividad append-only y assets del proyecto
- `event-onboarding` — `form_answers` canónico del evento; el brief es un contrato separado
- `commercial-hierarchy` — `projects` como unidad comercial; brief es relación aditiva
- ADR-0009: Project Brief and Internal Collaboration
- Change: `novi-project-brief-collaboration` (2026-09-01)