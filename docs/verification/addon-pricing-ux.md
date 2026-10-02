# Precios de addons y UX de solicitud

Trabajo incremental sobre ADR 0024 y `openspec/specs/base-addons-activation/spec.md`, en la rama `feat/addon-pricing-ux` desde `origin/main` (2ac9147).

- `src/lib/commercial/addons.ts` contiene metadata y precios COP de los cuatro addons existentes. Conserva IDs y etiquetas administrativas; `name` y `shortDescription` sirven a las pantallas públicas.
- `addonSelectionTotal` valida los IDs y suma precios canónicos; es reutilizable en servidor. Ningún importe viaja como autoridad en el payload.
- El catálogo actual no contiene precio base: ambas pantallas muestran únicamente extras seleccionados, incluido $0 sin extras.
- La selección sigue pasando por `configurationParams`, `readConfiguration`, `RequestForm.requestedAddons` y `submitServiceRequest`, que valida y persiste `requested_addons`. Se mantienen revisión humana y activación posterior.
- El formulario reduce el gap entre campos de 24 a 20 px; el mensaje sigue siendo opcional.

## Validación local

- `pnpm lint`: PASS, 0 errores y 13 advertencias en archivos no modificados.
- `pnpm typecheck`: PASS.
- `pnpm test`: PASS, 154 suites / 1235 pruebas, incluidos cálculo, resumen, navegación y persistencia por IDs en la acción mockeada.
- `pnpm build`: PASS.
- Chromium a 390 y 1440 px: clic en contenido de card, Space en checkbox, protección al seleccionar texto, total inmediato $39.800 para música y gestión de invitados, sustitución RSVP/WhatsApp, navegación y retorno con selección conservada, sin overflow horizontal.
- Capturas finales sobre build de producción local; middleware configurado únicamente con URL loopback y clave placeholder para revisar navegación sin sesión. No se enviaron solicitudes ni se hicieron operaciones de base de datos.
- Se actualizó el journey `e2e/base-addons-request.spec.ts` para las nuevas etiquetas y resumen. La suite E2E con persistencia real no se ejecutó: requiere preparar el stack Supabase local. Sin cambios de esquema, pagos, onboarding ni administración.

## Capturas

| Pantalla | 390 px | 1440 px |
| --- | --- | --- |
| Configuración | [Captura](addon-pricing-ux/configuration-390.png) | [Captura](addon-pricing-ux/configuration-1440.png) |
| Solicitud | [Captura](addon-pricing-ux/request-390.png) | [Captura](addon-pricing-ux/request-1440.png) |
