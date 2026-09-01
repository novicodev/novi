# commercial-hierarchy

Jerarquía comercial de Novi: `customer → order → project → event`, creada de forma atómica y en `draft` por el flujo público `createProjectDraft`.

## Scope

- `customers` — identidad mínima (name/email/phone), SIN auth (Sprint 1)
- `orders` — snapshot comercial: `total numeric NOT NULL` (precio congelado), `deposit_amount` (Sprint 3), `currency 'COP'`
- `projects` — `status` CHECK (`draft` implementado; resto Sprint 2/3), `slug UNIQUE`, denormalización intencional `package_id`/`template_id`
- `events` (evolucionado) — FK `project_id` + columnas estructuradas de celebración + blob editable `invitation_config`
- `packages.capabilities` — matriz de capacidades (IDs estructurados) que gatea campos del wizard (event-onboarding)
- `create_project_draft` RPC (v2) — `SECURITY INVOKER`, service-role only, transacción única (all-or-nothing), retry de slug en 23505, param aditivo `p_form_answers`, `events.template` = `definition_ref` seleccionado
- RLS private-first — tablas comerciales invisibles para anon; vista `published_invitations` expone solo `published_config`

## Spec

[`spec.md`](./spec.md) — 7 requirements, 17 escenarios.

## Related

- `package-catalog` — origen del paquete/template seleccionados + contrato de matriz de capacidades
- `slug-collision` — generación de `projects.slug` con auto-sufijo
- `event-management` — evolución de `events` (project ownership, `invitation_config`, `form_answers`, template correcto)
- `public-invitation` — ruta `/[slug]` vía `published_invitations`
- `event-onboarding` — wizard guiado + transforms que alimentan el RPC v2
- `project-brief` — brief canónico del proyecto (relación aditiva)
- `project-workspace` — lifecycle independiente del proyecto
- `project-collaboration` — tasks/actividad/assets project-owned privados
- ADR-0007: Commercial data model
- Change: `sprint1-sales-machine` (2026-08-28) · `event-onboarding` (2026-08-28) · `novi-project-brief-collaboration` (2026-09-01)