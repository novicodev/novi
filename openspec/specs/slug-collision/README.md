# slug-collision

Generación determinística de slugs con auto-sufijo + UNIQUE constraint de DB como fuente de verdad (nunca un SELECT previo).

## Scope

- `generateUniqueProjectSlug(base, existsFn?)` — loop `base`, `base-2`, `base-3`, …; `existsFn` es short-circuit, NO autoritativo
- `idx_projects_slug_unique` — UNIQUE index en `projects.slug`; el RPC retry en `unique_violation` (23505) dentro de la transacción
- Dual-resolution — `events.slug` legacy sigue resolviendo vía UNION ALL en `published_invitations`; `projects.slug` es el espacio primario
- Supersede: `createEvent` retornaba `SLUG_TAKEN` sin sufijo

## Spec

[`spec.md`](./spec.md) — 3 requirements, 5 escenarios.

## Related

- `commercial-hierarchy` — el RPC `create_project_draft` implementa el retry
- `public-invitation` — `/[slug]` resuelve `projects.slug`
- Change: `sprint1-sales-machine` (2026-08-28)