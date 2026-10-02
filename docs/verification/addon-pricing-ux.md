# Precios de addons y UX de solicitud

Trabajo incremental sobre ADR 0024 y `openspec/specs/base-addons-activation/spec.md`, en la rama `feat/addon-pricing-ux` desde `origin/main` (2ac9147).

- `src/lib/commercial/addons.ts` contiene metadata y precios COP de los cuatro addons existentes. Conserva IDs y etiquetas administrativas; `name` y `shortDescription` sirven a las pantallas públicas.
- `addonSelectionTotal` valida los IDs y suma precios canónicos; es reutilizable en servidor. Ningún importe viaja como autoridad en el payload.
- Precio base confirmado por el propietario: $59.900 COP, definido en `src/lib/commercial/pricing.ts`. `invitationSelectionPrice` suma base + extras desde metadata canónica; `InvitationPriceSummary` presenta el mismo desglose en ambas pantallas. Sin extras, total $59.900; con música y gestión, extras $39.800 y total $99.700. No modifica precios acordados de órdenes históricas.
- La selección sigue pasando por `configurationParams`, `readConfiguration`, `RequestForm.requestedAddons` y `submitServiceRequest`, que valida y persiste `requested_addons`. Se mantienen revisión humana y activación posterior.
- El formulario reduce el gap entre campos de 24 a 20 px; el mensaje sigue siendo opcional.

## Validación local

- `pnpm lint`: PASS, 0 errores y 13 advertencias en archivos no modificados.
- `pnpm typecheck`: PASS.
- `pnpm test`: PASS, 155 suites / 1237 pruebas, incluidos cálculo, resumen, navegación y persistencia por IDs en la acción mockeada.
- `pnpm build`: PASS.
- Chromium a 390 y 1440 px: clic en contenido de card, Space en checkbox, protección al seleccionar texto, extras inmediatos $39.800 y total $99.700 para música y gestión de invitados, sustitución RSVP/WhatsApp, navegación y retorno con selección conservada, sin overflow horizontal.
- Capturas finales sobre build de producción local; middleware configurado únicamente con URL loopback y clave placeholder para revisar navegación sin sesión. No se enviaron solicitudes ni se hicieron operaciones de base de datos.
- `NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi-migration-review/rehearsal pnpm test:e2e e2e/base-addons-request.spec.ts --workers=1 --retries=0`: PASS; 2 tests a 390/1440 px con persistencia real de IDs en stack local aislado y desglose de base + extras. Sin cambios de esquema en el PR, pagos, onboarding ni administración.

## Capturas

| Pantalla | 390 px | 1440 px |
| --- | --- | --- |
| Configuración | [Captura](addon-pricing-ux/configuration-390.png) | [Captura](addon-pricing-ux/configuration-1440.png) |
| Solicitud | [Captura](addon-pricing-ux/request-390.png) | [Captura](addon-pricing-ux/request-1440.png) |

## Diagnóstico del envío en producción — 2026-10-01 (Bogotá)

Inspección de sólo lectura solicitada al crear el PR #273. Los logs de Vercel para `invitanovi.com`, `POST /request`, registran `PERSISTENCE_ERROR` a las 00:55:49 y 00:55:58 UTC del 2 de octubre (19:55 del 1 de octubre en Bogotá). El log de aplicación no expone el error SQL subyacente.

La consulta remota al esquema de `service_requests` confirma que faltan `catalog_design_id`, `requested_package_id` y `requested_addons`; el insert actual requiere las tres columnas. El RPC de rate limit existe. Esto confirma una incompatibilidad de esquema capaz de impedir todos los envíos, incluso sin extras; los logs genéricos no permiten atribuir cada intento a una sentencia concreta.

- `20260930210138_standardized_production_onboarding.sql` añade `catalog_design_id`.
- `20261001040336_unified_request_intake.sql` añade `requested_package_id` y `requested_addons`.
- `20261001231457_base_addons_admin_activation.sql` alinea administración y activación con el contrato actual; también está pendiente.

`supabase migration list --linked` desde esta rama confirma diez migraciones pendientes, con última versión aplicada `20260911232126`, y dos versiones históricas remotas ausentes del repo (`20260903000001`, `20260903000002`):

- `20260915130000_xv_confirmation_packages.sql`
- `20260918015559_runtime_public_assets.sql`
- `20260924204609_shared_runtime_project_mode.sql`
- `20260924220609_semantic_asset_intent.sql`
- `20260924221425_harden_semantic_asset_intent.sql`
- `20260925043554_invitation_config_lifecycle.sql`
- `20260925184324_canonical_shared_runtime_public_route.sql`
- `20260930210138_standardized_production_onboarding.sql`
- `20261001040336_unified_request_intake.sql`
- `20261001231457_base_addons_admin_activation.sql`

No se aplicaron migraciones ni se modificaron datos. El PR de UX no corrige este desfase de producción por sí mismo. La secuencia de despliegue requiere revisar dependencias, reconciliar el historial, obtener snapshot y verificar el backfill conforme al runbook `docs/base-addons-activation.md`; no ejecutar un push indiscriminado de las diez migraciones.

## Precio base y preparación de migraciones

El propietario confirmó base $59.900 COP. Las capturas reflejan ese importe y el nuevo total. El [plan revisable de nueve migraciones](base-addons-production-migration-plan.md) documenta preflight remoto, exclusión de la reescritura de paquetes, dry-run, ensayo local, 21 tests de integración y 2 E2E. No se aplicaron migraciones en producción; respaldo restaurable y autorización final siguen pendientes.
