# #313 — Compatibilidad y migración (trabajo en curso)

La migración `20261103190116_first_communion_event_type.sql` amplía únicamente el CHECK de service_requests. No reescribe solicitudes ni cambia grants/RLS. Aplicar después de las migraciones existentes y antes de aceptar solicitudes con first-communion. Rollback: desplegar primero la aplicación anterior; comprobar que no quedan solicitudes first-communion y restaurar el CHECK anterior. No convertir filas silenciosamente a otro.

Consulta alojada de solo lectura ejecutada el 2026-11-03: cero events.runtime_draft y cero events.published_runtime con release.implementationKey=luz-de-gracia. La lectura de documentos other permanece admitida. Los compilados nuevos usan first-communion; es una ampliación aditiva del vocabulario aceptado en v1, sin alterar la forma de documentos existentes.

La conexión operacional de la receta sigue pendiente: productionSettings, RPC de settings, panel de administración y selección de compiler en runtime/actions. El proyector answers.ts se prueba con compileLuz, pero todavía no lo invoca el flujo de generación. Luz permanece con requestEnabled=false. No hay evidencia E2E de la vertical ni migración aplicada en producción.
