# #313 — Compatibilidad y migración (trabajo en curso)

La migración `20261103190116_first_communion_event_type.sql` amplía únicamente el CHECK de service_requests. No reescribe solicitudes ni cambia grants/RLS. Aplicar después de las migraciones existentes y antes de aceptar solicitudes con first-communion. Rollback: desplegar primero la aplicación anterior; comprobar que no quedan solicitudes first-communion y restaurar el CHECK anterior. No convertir filas silenciosamente a otro.

Consulta alojada de solo lectura ejecutada el 2026-11-03: cero events.runtime_draft y cero events.published_runtime con release.implementationKey=luz-de-gracia. La lectura de documentos other permanece admitida. Los compilados nuevos usan first-communion; es una ampliación aditiva del vocabulario aceptado en v1, sin alterar la forma de documentos existentes.

La conexión operacional ahora incluye productionSettings, RPC de settings, panel de administración y selección de compiler en runtime/actions. El wizard privado omite assets para Primera Comunión. La validación y evidencia local están en `docs/qa/issue-313/README.md`.

La migración `20261103191822_luz_production_onboarding.sql` extiende los cinco cuerpos vigentes de producción para aceptar solamente Luz v1 / Arco eucarístico / marfil-oro / Cormorant-DM Sans, con heroAssetId null y foco center. Conserva SECURITY INVOKER, search_path vacío, permisos service-only, comprobación administrativa, alcance confirmado, pago y CAS. Brief/assets que Luz no consume no invalidan su draft; los cambios de hechos/settings y grants conservan las reglas existentes de invalidación y publicación.

Orden: migración de identidad, luego receta Luz, luego aplicación. Verificadas al crear un stack local nuevo; requieren revisión humana antes de producción. Rollback: desplegar primero la aplicación anterior y restaurar las cinco funciones de la migración de XV romántico, previa revisión de proyectos fijados a Luz. Conservar settings, respuestas y snapshots; no eliminar ni convertir datos como rollback. Si existen solicitudes first-communion, no restaurar el CHECK anterior hasta decidir cómo mantenerlas.
