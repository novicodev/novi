# Issue #302 — Slugs legibles

La conversión de solicitudes nuevas sugiere una dirección desde el nombre confirmado del evento. El administrador puede editarla o restablecer la sugerencia. La base asigna el valor final con sufijos `-2`, `-3`, etc., protegiendo la concurrencia y las identidades existentes de proyectos, eventos, cuentas de Organizer e invitados. Por ejemplo, `Boda de Miléidy` produce `boda-de-mileidy`.

No se renombran proyectos existentes. No se modifican UUID, referencias de Storage, credenciales emitidas, pagos, permisos comerciales ni publicación. Los nuevos accesos de Organizer continúan utilizando el slug del proyecto, que será legible para los proyectos creados con este flujo.

## Validación local

Stack aislado `/tmp/novi-302-stack`, API `127.0.0.1:55303`, PostgreSQL `127.0.0.1:55305`. Sin credenciales ni escrituras de producción. Los fixtures E2E usan nombres sintéticos y se eliminan al terminar.

- `pnpm lint`: 0 errores; 13 advertencias preexistentes.
- `pnpm typecheck`: correcto.
- `pnpm test`: 180 archivos, 1453 pruebas correctas.
- Integración: `readable-event-slugs`, `order-snapshot`, `request-intake`, `base-addons-activation`, `request-handoff-flow`, `production-onboarding`, `production-settings`, `organizer-accounts-rls`: 47 pruebas correctas. Incluye duplicados concurrentes, repetición idempotente, alternativa manual, límites, rutas reservadas, RPC privado, identidad del intake, conservación del evento existente y aislamiento de listas independientes de Organizer.
- `pnpm test:e2e e2e/readable-event-slugs.spec.ts`: build de producción local y recorridos en Chromium a 390/1440 px; normalización, edición, restablecimiento, errores, sufijo por colisión, proyecto resultante y ausencia de desbordamiento.
- Rollback y reaplicación de la migración probados localmente. Digest completo de las filas de `projects` idéntico antes/después.
- Firma RPC única, `security invoker`, `search_path=''`, ejecución negada a `anon`/`authenticated`, permitida a `service_role`.
- Advisors locales: cinco advertencias heredadas (search path en cuatro triggers históricos y política INSERT de `susana_songs`), ninguna sobre la función modificada.

## Entrega y reversión

La migración es `20261020220212_readable_event_slugs.sql`. Sustituye la firma anterior de `confirm_base_invitation_request` por una única firma con `p_slug` final opcional. Los clientes anteriores pueden omitirlo; la base deriva el slug desde el nombre confirmado. Se preservan el gate de admin, los bloqueos de revisión comercial, snapshots, precios y grants anteriores.

Antes de producción: revisar/aprobar esta migración exacta y aplicarla como un subconjunto aislado (no todas las migraciones pendientes). Verificar firma/ACL y desplegar la aplicación después. Este trabajo NO aplica migraciones ni despliegues de producción.

Reversión: primero restaurar una versión de la aplicación que no envíe `p_slug`; luego ejecutar, previa revisión, `supabase/rollback/302_readable_event_slugs.sql`. Restaura la función anterior para futuras conversiones sin renombrar ningún slug legible ya emitido. Registrar la reconciliación del historial de migraciones de acuerdo con el procedimiento operativo del entorno.

## Capturas

![Identidad en móvil](identity-390.png)

![Identidad en escritorio](identity-1440.png)
