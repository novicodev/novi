# project-collaboration

Colaboración interna ligera admin-only: tasks con assignee informacional, actividad append-only, assets del proyecto con metadatos seguros, y UI admin separada del editor de invitaciones.

## Scope

- Tasks — bounded title/description, status, timestamps, `assignee_user_id` opcional (informacional, MAY reasignarse, NO autoriza; usuarios borrados/no disponibles renderizan sin asignar)
- Actividad — `project_activity` append-only mínimo (`project_id`, `actor_user_id`, `event_type`, `metadata`, `occurred_at`); sin event sourcing; clientes NO actualizan/borran; metadata acotada sin secrets/PII
- Assets — metadatos seguros (path contenido en prefijo del proyecto, filename, MIME, size, timestamps); MIME/size server-side; rutas `events/{eventId}/...` de invitación intactas
- UI admin — secciones brief/tasks/activity/assets separadas del editor de invitación; loading/error/empty states; sin ruta pública de colaboración; estado de proyecto mostrado separado de publicación de evento

## Spec

[`spec.md`](./spec.md) — 4 requirements, 6 escenarios.

## Related

- `project-workspace` — workspace y lifecycle del proyecto
- `project-brief` — brief canónico
- `invitation-editor` — editor legacy de invitación (boundary de compatibilidad)
- `commercial-hierarchy` — relaciones project-owned privadas
- ADR-0009: Project Brief and Internal Collaboration
- Change: `novi-project-brief-collaboration` (2026-09-01)