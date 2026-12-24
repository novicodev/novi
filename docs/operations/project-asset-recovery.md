# Recuperación del ciclo de assets — #337 / U02

Base: `7a321dd`, posterior al PR #339 / U01. Alcance: assets creativos
administrativos y tokenizados; no recibos, publicación ni invitaciones Astro.

## Decisión y contrato

BD y Storage no comparten transacción. Cada carga recibe un `operationId` UUID
estable, que también identifica el asset y su ruta inmutable. Antes de enviar
bytes se reserva `project_asset_operations`, accesible únicamente mediante el
cliente de servicio después de los gates de cada action. No se conceden permisos
al navegador, ni siquiera al rol autenticado de administrador.

El registro conserva metadata, fingerprint de bytes/entrada, ruta y estado.
El fingerprint normaliza la fecha de consentimiento a su presencia: cada reintento
revalida el consentimiento, pero conserva la fecha original de la reserva.
Cambiar bytes, proyecto o metadata con la misma operación se rechaza.

Se reemplaza expresamente el antiguo upload → insert → compensación por
reserva → upload → finalización SQL. Un insert final fallido **conserva** el objeto
referenciado; no intenta un remove que podría fallar o borrar el resultado de
otro envío concurrente. La finalización inserta metadata y cambia `pending` a
`ready` en una sola transacción SQL. Un fallo de esa transacción deja `pending`.
No se afirma atomicidad con Storage.

Los registros pendientes se muestran para recuperación, pero no se insertan en
`project_assets`: no son fuentes del runtime ni opciones de producción. El
borrado adopta también assets legacy, preservando ambos prefijos autorizados.
Antes de Storage registra `deleting`; solo después del remove elimina metadata
y marca `deleted`. La ruta se conserva en el tombstone para respuestas perdidas
y cargas tardías. Un objeto ya ausente no impide repetir el borrado.

El formulario del cliente (`/start`, producción por catálogo) no muestra estas
operaciones: descarta la carga que falla y, antes de cada carga nueva, las que
llevan más de diez minutos pendientes o quedaron en `deleting`. Usa el mismo
borrado con tombstone. En el admin siguen visibles para decidir a mano.

## Estados, resultado y recuperación

| Operación/fallo | Estado persistido y objeto | Resultado visible | Siguiente paso |
| --- | --- | --- | --- |
| Reserva SQL falla antes de confirmar | Sin bytes enviados; reserva ausente o confirmada si se perdió respuesta | Error; nunca éxito | Reenviar la misma operación; reserva idempotente |
| Upload falla y no se confirman bytes | `pending`, ruta/metadata conservadas; objeto ausente o incierto | Error de Storage; carga pendiente | Reintentar mismo archivo o eliminar la operación pendiente |
| Respuesta del upload perdida / objeto duplicado | `pending`, posible objeto existente | Solo se continúa si download confirma exactamente los bytes | Finalizar metadata sin crear otra ruta |
| Insert final falla (incluido conflicto de hero/galería) | `pending`, objeto y referencia conservados | Error de registro; sin éxito total | Resolver conflicto y repetir la misma carga, o eliminar pendiente |
| Respuesta de finalización perdida | `pending` o `ready`; nunca se pierde ruta | Error recuperable si no se confirma | Reenviar UUID: `ready` devuelve el mismo asset sin otro upload |
| Doble envío de carga | Misma reserva, ruta e ID | Éxito confirmado o error recuperable | Repetir; PK y bloqueo de fila evitan duplicar metadata |
| Preparar delete falla | Metadata/registro anterior conservados; Storage intacto | Error SQL | Repetir Eliminar |
| Remove falla, incluso sobre carga cancelada | `deleting`; metadata y ruta conservadas | Error de Storage; fila sigue visible | Repetir Eliminar con autorización vigente |
| SQL falla después del remove | `deleting`; metadata conservada aunque ya no haya bytes | Borrado pendiente de registro | Repetir Eliminar: remove idempotente y terminar SQL |
| Respuesta de delete perdida / doble envío | `deleting` o `deleted`; tombstone conserva la ruta | Error recuperable o éxito confirmado | Repetir Eliminar; no resucita el asset |
| Upload tardío compite con delete | `deleting`/`deleted` impide finalización | Cancelación o error de cleanup | Se intenta limpiar esa ruta exacta; si falla, `deleting` queda visible para retry |
| Proceso muere tras upload tardío | Tombstone conserva ruta; puede haber objeto tardío | No hay confirmación del proceso muerto | Reintentar la operación original o el delete exacto, autorizado; nunca barrer el bucket |
| Token revocado/rotado o tipo/proyecto ajeno | Ninguna nueva mutación de recuperación | Enlace/archivo no disponible | Acceso vigente emitido por el flujo autorizado o intervención admin |

Cada solicitud reejecuta el gate admin o token activo, pertenencia, clasificación,
namespace y, en onboarding, servicios contratados. No se permite usar esta
recuperación para pagos. El límite tokenizado de cinco incluye reservas pendientes
sin contar dos veces assets ya finalizados; la reserva lo serializa por proyecto.
Los límites de MIME/tamaño/nombre, intención y consentimiento siguen en las actions.

## Operación en la UI

Tras un error, conservar la selección y pulsar de nuevo Subir reutiliza el UUID.
La identidad de intento se conserva también entre recargas usando únicamente un
hash de la entrada y un UUID en localStorage: no se almacenan tokens, nombres ni
respuestas. Si el navegador bloquea ese almacenamiento, el intento se conserva
en memoria; tras una recarga hay que resolver la entrada pendiente visible antes
de iniciar otra carga. Cambiar archivo/metadata inicia una operación diferente.
En galería, si cambió el orden propuesto tras recargar, cancelar la entrada
pendiente antes de volver a subir evita confundir dos posiciones diferentes.

Una respuesta de transporte perdida muestra un mensaje recuperable sin descartar
el archivo. Un fallo de delete conserva la fila y el botón Eliminar. Si ya no se
conserva el archivo original, eliminar la entrada pendiente es la recuperación
segura; no se inventan bytes. La eliminación de una operación terminada conserva
su tombstone, y sus reintentos no vuelven a subir bytes.

## Despliegue y reversión

Migración append-only: `20261105232146_project_asset_recovery.sql`. Aplicar y
revisar primero la migración, luego el código dependiente. No se ha autorizado
aplicación en producción. Tabla con RLS habilitado, sin policies ni grants para
anon/authenticated; funciones `SECURITY INVOKER`, search_path vacío, EXECUTE solo
service_role. Se inspeccionaron esquema, constraints, índices de intención y
RLS/grants existentes antes de crearla.

Para revertir: suspender nuevas mutaciones de assets y conservar la tabla con
sus registros. No reinstalar los borrados/compensaciones inseguros. Los lectores
anteriores de `project_assets` siguen siendo compatibles. No eliminar el journal
ni sus tombstones con operaciones o uploads en vuelo. Resolver cada referencia
del proyecto mediante el flujo autorizado y corregir hacia adelante. No se añade
worker, barrido global ni política automática de retención. El borrado del
proyecto completo y la reparación histórica masiva quedan fuera de este issue.

## Validación local

Stack aislado: `/tmp/novi337-local`, project_id `novi337`, API
`http://127.0.0.1:55321`, Postgres `55322`; `.env.test.local` generado desde ese
stack y `pnpm seed:admin`. Nunca se leyó `.env.local`.

- Unitarias de fases/fallos, bytes distintos, referencia previa, respuesta
  perdida, doble envío, cleanup tardío, tombstones y almacenamiento del intento.
- Integración usa Auth/BD/Storage reales. Solo intercepta una frontera HTTP
  expresamente indicada para simular fallo previo o pérdida de respuesta después
  de ejecutar el servidor; además provoca un fallo SQL real por unicidad de hero.
  Comprueba filas, journal y objetos antes/después, concurrencia, grants y límites.
- Las regresiones de onboarding comprueban que un token revocado no puede
  reintentar ni cancelar una operación pendiente.
- E2E crea constraints/triggers SQL temporales limitados al nombre/ID sintético
  del fixture y los retira en `finally`. Comprueba error de insert después de
  upload, respuesta perdida, reintento sin duplicado y fallo SQL después de remove
  en admin/onboarding. No hay interruptor de fallos en código de producción.
- `supabase --workdir /tmp/novi337-local db lint --local --level warning`:
  sin avisos en funciones nuevas; dos avisos existentes en funciones ajenas.

Comandos del gate (resultados exactos en el handoff):

```sh
pnpm lint
pnpm typecheck
pnpm test --maxWorkers=2
NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi337-local pnpm test:integration --maxWorkers=2
NOVI_TEST_SUPABASE_WORKDIR=/tmp/novi337-local pnpm test:e2e e2e/project-asset-recovery.spec.ts e2e/production-onboarding.spec.ts --workers=1
```

Playwright ejecuta `pnpm build && pnpm start` con variables exclusivamente
locales antes de probar el build de producción. Las capturas se guardan en
`test-results/` junto a las evidencias de error, respuesta perdida y convergencia.
CI remota, despliegue y producción no forman parte de esta evidencia local.

Resultado final local (2026-11-05): lint pasa con 0 errores y 13 warnings
preexistentes; typecheck pasa; 1.619 unitarias pasan (202 archivos); 230 pruebas
de integración pasan (40 archivos); cuatro recorridos E2E pasan, incluyendo
onboarding a 390/1440 px, y recuperación admin/onboarding con respuesta perdida.
El build de producción ejecutado por Playwright pasa. `git diff --check` pasa.
La regresión de objeto tardío tuvo RED comprobado (`OPERATION_DELETED` ocultaba
cleanup pendiente), se corrigió y pasó GREEN junto al resto de la suite.

Capturas locales de recuperación:

- `test-results/project-asset-recovery-adm-294f5-main-retryable-and-converge-chromium/admin-upload-error.png`
- `test-results/project-asset-recovery-adm-294f5-main-retryable-and-converge-chromium/admin-lost-reply.png`
- `test-results/project-asset-recovery-adm-294f5-main-retryable-and-converge-chromium/admin-delete-error.png`
- `test-results/project-asset-recovery-onb-08a2b-main-retryable-and-converge-chromium/onboarding-upload-error.png`
- `test-results/project-asset-recovery-onb-08a2b-main-retryable-and-converge-chromium/onboarding-lost-reply.png`
- `test-results/project-asset-recovery-onb-08a2b-main-retryable-and-converge-chromium/onboarding-delete-error.png`

Límites: Chromium local, no Safari/iOS físico ni validación remota. Los registros
pendientes pueden requerir cancelación explícita cuando ya no se conserva la
selección original. No hay recuperación automática en background: una muerte del
proceso requiere reintentar la operación o intervenir sobre su referencia exacta.

Limpieza final: stack `novi337` detenido con backup de datos; el stack `novi`
que se había iniciado al explorar el backup también quedó detenido con datos
conservados. Playwright cerró el servidor :3100 (sin listener al finalizar).
`docker ps` dejó únicamente los servicios preexistentes `hardcore_visvesvaraya`
y `enqntra_postgres`, preservados para otras sesiones.
