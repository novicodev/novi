# Auditoría de consolidación de invitaciones — 2026-10-18

Base: `origin/main` 9a3f2bf y PR #297 4e02687. Rama aislada
`codex/296-template-consolidation`; el checkout principal se conserva. La entrega
para revisión se incorpora al PR #297 existente mediante fast-forward, sin merge.

## Evidencia persistida

Consultas **solo de lectura** al entorno alojado configurado en `.env.local`:
HEAD con `Prefer: count=exact`, filtros y selección de metadatos del catálogo.
No se descargan nombres, contactos, contenido de invitaciones ni tokens. No se
escriben datos, migraciones o configuración alojada.

| Consulta | Resultado |
| --- | ---: |
| projects.project_mode = legacy-template | 299 |
| projects.template_id IS NOT NULL | 299 |
| events.template IS NOT NULL | 137 |
| events.published_config IS NOT NULL | 40 |
| events.template = elegante-v1 | 0 |
| templates.definition_ref | basic-event-v1, editorial-calida-v1 |
| proyectos vinculados al catálogo Basic / Editorial | 299 / 0 |

Los recuentos son un snapshot, no una clasificación de clientes activos: no se
infiere que sean pedidos reales o QA, ni que los 40 snapshots tengan una URL
actualmente operativa. Sí impiden demostrar que retirar todo legacy sea seguro.
No confundir ausencia de una entrada de catálogo con ausencia de eventos sueltos.

Dos consultas exploratorias de campos supuestos (`templates.is_active` y campos
de template en service_requests) respondieron 400; no aportan evidencia de ausencia.
La conclusión sobre Elegante usa events.template y el catálogo real, enlazado a
projects.template_id; no esos errores. Antes de un despliegue, repetir este
inventario porque las referencias pueden cambiar.

## Consumidores y decisiones

| Superficie | Consumidor comprobado / decisión |
| --- | --- |
| Basic / Editorial, registry, definitions, compose, themeVars | Editor admin de eventos existentes, events actions, onboarding/correction y /[slug]. Aislar en `invitations/legacy`, conservar contratos y pruebas. |
| CreateEventButton / createEvent / validation/event.ts | /admin/events ya redirige a /admin/projects; ningún consumidor de UI. Retirar botón, acción, enum/schema duplicados y E2E de creación obsoleto; cubrir edición/publicación de eventos existentes. |
| Elegante | Sin eventos ni entrada persistida de catálogo; composición duplicada de Basic. Eliminar código, selección y controles. |
| InvitationConfigSchema y migrador de config | Consumidos por corrección/onboarding/editor/publicación legacy; conservar. |
| Shared canónico y transicional | Compiler, snapshots, preview, loader, metadata y publicación vigentes; conservar semántica. |
| RuntimeFacts, capabilities, fingerprint/lifecycle, publication assets | Reutilizados por Rosa y Shared; conservar. |
| Countdown / Reveal bajo shared/ | Solo reexports al Kit; actualizar imports y eliminar alias. |
| guest sanitize | Utilizado por RSVP runtime y Editorial; mover una sola implementación al Kit. |
| Vistas/fonts/WhatsApp de shared/ | Solo Editorial; mover dentro de ese template, preservando su API y presentación. |
| MusicPlayer legacy / Kit Music | Compartir useMusicPlayback; preservar presentación de Editorial. |
| InviteBlock, DetailsCards y parsers | Sin consumidores de producción; eliminar componentes, helpers, pruebas e inventario obsoleto. |
| runtime/noviAssets/NoviDecorations y CSS | Solo su prueba; Shared usa una vista local distinta. Eliminar duplicado sin consumidores; preservar catálogo y tests de validación. |
| Bundle checker | /i/[slug] ahora es un redirect; comprobar la ruta canónica y el preview real, sin afirmar aislamiento público por chunks compartidos. |
| Demos Astro, catálogo comercial y assets versionados | Se conservan íntegros. No implican por sí solos compatibilidad productiva. |

No se extraen nuevas vistas universales ni se crean carpetas vacías para cumplir
un esquema ideal. El inventario importable apunta al Kit; las composiciones
históricas solo se anuncian como material de estudio.

## Limpieza de base de datos separada

No se edita ni elimina ninguna migración existente. Revisar por separado:

- `20260820000001_create_events.sql`, `20260820000002_editorial_calida.sql`,
  `20260827000001_elegante_template_check.sql` y
  `20260902023336_add_noche_estrellada_template.sql`: events.template y CHECK
  histórico, draft_config/published_config. Que SQL acepte una clave histórica
  no implica que la aplicación ofrezca ese template.
- `20260828000003_create_templates.sql`, `20260828000008_catalog_rls.sql`,
  `20260828000010_seed_catalog.sql`, `20260828000013_create_projects.sql`:
  templates, package_templates, projects.template_id, FK, grants y RLS.
- RPC create_project_draft, create_client_project y
  convert_service_request_to_project, incluyendo overloads posteriores: verificar
  quién los utiliza antes de retirarlos. No borrar packages, pedidos o grants de
  capacidades por compartir historia con un catálogo legacy.
- `20260902000003_event_owned_publication.sql`,
  `20260905051441_invitation_runtime_slice.sql`,
  `20260924204609_shared_runtime_project_mode.sql`:
  vista publicada security-invoker, project_mode, snapshot y publicación. Preservar
  permisos, invitados y la URL canónica en cualquier migración futura.
- `20260930210138_standardized_production_onboarding.sql`:
  trigger check_event_template_owner, template nullable solo en runtime y
  onboarding_flow. No confundir catalog_design_id con template_id legacy.

Orden antes de retirar Basic/Editorial: repetir inventario, clasificar filas y
usuarios/rutas, acordar destino o archivo de cada referencia, comprobar RPC y
vista/grants, diseñar migración append-only con rollback, verificar stack local,
obtener revisión humana y autorización separada para producción. No se genera ni
ejecuta esa migración en esta refactorización.

## Coordinación

#296 conserva la implementación reusable y su aceptación visual; #278 conserva
la operación de settings/selección comercial/piloto. #133 pasa a plataforma de
templates versionados. #181 debe validar diversidad entre diseños y reutilización
del mismo diseño con datos distintos, sin exigir un shell compositivo universal.
#198 mantiene procedencia y diff del operador; brief es opcional por template.
#179 permanece diferido, sin crear un framework multirelease.

Validación exacta, capturas y límites: [registro QA](../qa/template-consolidation/README.md).
