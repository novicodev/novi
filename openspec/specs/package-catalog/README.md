# package-catalog

Catálogo comercial de Novi: `packages` (tier) y `templates` (identidad visual) independientes, unidos por `package_templates`.

## Scope

- `packages` — tier comercial (`name`, `slug UNIQUE`, `features jsonb`, `price numeric` nullable, `capabilities jsonb` — IDs estructurados que gatean campos del wizard)
- `templates` — identidad visual (`slug UNIQUE`, `definition_ref` = registry `TemplateId`, validado app-side, NOT FK)
- `package_templates` — junction M:N `(package_id, template_id)` con CASCADE: disponibilidad de templates por paquete
- Contrato de matriz de capacidades — `filterFormDefinition` (event-onboarding) usa `capabilities`; IDs desconocidos se manejan determinísticamente; `features` jamás gatea
- Acceso: anon SELECT (UI de selección) · admin write · seed idempotente (Básico/Premium × Basic Event/Editorial)

## Spec

[`spec.md`](./spec.md) — 5 requirements, 10 escenarios.

## Related

- `commercial-hierarchy` — el formulario público consume este catálogo y el RPC v2 persiste `form_answers`
- `slug-collision` — `definition_ref` alimenta `template_key` de la vista pública
- `event-onboarding` — consume `capabilities` para filtrar el registro declarativo
- Change: `sprint1-sales-machine` (2026-08-28) · `event-onboarding` (2026-08-28)