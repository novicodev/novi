# Consentimiento publicitario: implementación y verificación

Rama: `fix/consent-panel`, worktree `/home/emflocar/novi/.worktrees/consent-panel`, base `26f605f` de `origin/main`. El checkout principal y sus cambios previos no se modificaron. Sin dependencias nuevas, migración remota ni despliegue. Commit, push y PR autorizados posteriormente por el usuario.

## Cambios

- `src/lib/analytics/AdvertisingConsent.tsx` y `advertisingConsent.module.css`: panel inferior fijo sin desplazamiento de layout, safe areas, ancho máximo de 410 px, transición de 180 ms y reduced motion, acciones iguales con 44 px de altura, foco al abrir preferencias y regreso al enlace del footer. Copia solicitada y enlace a `/privacidad`.
- `src/components/landing/CommercialLanding.tsx`, `commercialLanding.module.css`, `src/app/layout.tsx`: enlaces de privacidad y preferencias en los pies públicos; no se añade footer a admin, onboarding privado ni invitaciones publicadas.
- `src/app/privacidad/page.tsx`, `privacy.module.css`: política editorial, borrador visible, noindex y pendientes explícitos.
- `src/app/api/privacy/route.ts`, `src/lib/analytics/consent-contract.ts`, `server-consent.ts`: cookie propia HttpOnly, estado verificado en servidor, actualización del consentimiento con controles de origen, tamaño, versión y abuso.
- `advertising-choice.ts`, `CommercialAnalytics.tsx`, `browser.ts`, `pixel.ts`: habilitación solo confirmada, persistencia vía servidor, sincronización entre pestañas, vencimiento, reintento de rechazo no guardado, limpieza de cookies/atribución/cola local y revocación inmediata de Pixel. Se descartan respuestas de consulta antiguas y eventos aún en la cola de un Pixel no cargado.
- `src/lib/actions/service-requests.ts`, `src/app/api/analytics/route.ts`: lectura de la fuente de verdad; no se confía en el booleano del cliente; la solicitud comercial conserva sus datos y flujo normal.
- `src/lib/analytics/capi.ts`: autorización por intento y finalización mediante RPC, sin cambiar payloads comerciales ni deduplicación, envío inmediato o cron.
- Pruebas nuevas de preferencias, endpoint, servidor y base; pruebas existentes de Pixel, browser, solicitudes, CAPI y renderizadas adaptadas al nuevo contrato. `e2e/advertising-consent.spec.ts` conserva el flujo de solicitud/Lead existente y añade persistencia, errores y tres tamaños de pantalla.
- [ADR-0029](../../adr/0029-server-owned-advertising-consent.md): decisiones, concurrencia y límites.

## Migración

`supabase/migrations/20261009212707_advertising_consent.sql` añade:

- `advertising_consents`: estado, versión, revisión, actualización y vencimiento; RLS; acceso exclusivamente service_role.
- `service_requests.advertising_consent_id` y `.advertising_consent_revision`, FK e índice parcial. El trigger valida la autorización durante el insert y conserva la asociación en updates.
- `meta_capi_deliveries.sending_at`, para distinguir reserva y despacho.
- RPCs `set_advertising_consent`, `begin_meta_capi_send`, `finish_meta_capi_send`, exclusivamente service_role; claim compartido filtrado por autorización actual. Permiso limitado de UPDATE de `commercial_analytics_events.attribution` para limpieza.
- Ajuste del trigger que protege la revisión comercial frente a cambios de metadata de privacidad.

Se aplicó todo el historial a un stack NUEVO y local (`novi_consent`, API `127.0.0.1:55331`, DB `55332`, config bajo `/tmp/novi-consent-stack`). No se alteró el stack local anterior ni una base hospedada. Las preferencias no se interpretan como permiso de lectura pública.

Revisión humana antes de desplegar. Primero deshabilitar temporalmente entregas externas durante la actualización coordinada de esquema/app. Aplicar solo esta migración tras verificar sus dependencias existentes; desplegar el código compatible; comprobar permisos, rechazo/aceptación/revocación y cron en el entorno destino antes de habilitar medición. Los registros históricos sin asociación no vuelven a autorizarse. Rollback operativo: desactivar `META_CAPI_ENABLED` y retirar `NEXT_PUBLIC_META_PIXEL_ID` (requiere rebuild), detener cron y conservar esquema/evidencia; corregir con migración posterior. No restaurar el consentimiento basado únicamente en el booleano antiguo ni borrar tablas para revertir.

## Escenarios

| Escenario | Evidencia |
| --- | --- |
| Nuevo / desconocido / cookie antigua | Unitarias y E2E: no carga de Pixel; CAPI no autoriza claims sin asociación válida |
| Aceptar | Confirmación de persistencia, Pixel PageView y solicitud Lead con mismo ID del evento guardado |
| Rechazar | Botón equivalente; solicitud operativa permitida; no Pixel/CAPI |
| Aceptar y revocar | Pixel revoke, cookies y colas locales limpias; atribución de servidor eliminada |
| Pendiente revocado | RPC de inicio false; fila skipped; cron no envía ese evento |
| Envío en curso revocado | Respuesta real aceptada se registra sent; fallo queda skipped y sin reintento |
| Reaceptar | Habilita actividad futura, nunca recupera eventos de la revisión anterior |
| Recarga / rutas / pestañas | Estado recuperado del servidor; panel no reaparece en navegaciones; sync por storage/focus |
| Persistencia fallida | No grant local; aviso recuperable; rechazo pendiente se reintenta tras recarga |
| Cron / workers concurrentes | Lease único, un único inicio por lease, revocación/expiración comprobadas antes del envío |

Las llamadas de Meta se simularon/interceptaron. No se enviaron eventos reales a Meta. Los tests de base usaron Supabase local con datos sintéticos.

## Pendientes legales antes de producción

Confirmar identificación y dirección del responsable Santiago Rendón, con domicilio en Montería; persona/área responsable y funcionamiento de los canales confirmados (privacidad@invitanovi.com y 324 4196436) para consultas y reclamos; fechas de vigencia; periodos y procedimientos de conservación/supresión por categoría y backups; entidades, países, roles y contratos de proveedores/Meta y tratamiento internacional; autorizaciones y procedimiento para datos/imágenes de menores; revisión/aprobación final. El plazo técnico de 180 días de preferencia no es una política legal de conservación aprobada.

Referencias oficiales: [Ley 1581 de 2012](https://cancilleria.gov.co/normograma/compilacion/docs/ley_1581_2012.htm) y [Decreto 1377 de 2013](https://cancilleria.gov.co/normograma/compilacion/docs/decreto_1377_2013.htm), compilado en Decreto 1074 de 2015. Se redactó un borrador sustentado en el comportamiento inspeccionado; no se afirma conformidad jurídica completa.

## Límites relevantes

La autorización de un despacho y el HTTP a Meta no forman una sola transacción: un envío autorizado antes de revocar puede llegar después. No se deshacen eventos ya recibidos. Un rechazo que no alcanzó a persistirse se informa como tal; el navegador se detiene pero el servidor requiere completar el reintento. Al borrar cookies o cambiar de dispositivo se pierde la asociación; el canal de derechos deberá permitir gestionar solicitudes anteriores.

## Validaciones ejecutadas

| Comando | Resultado final |
| --- | --- |
| `pnpm lint` | 0 errores; 13 advertencias previas en archivos ajenos a este cambio |
| `pnpm typecheck` | Pasa |
| `pnpm test` | 177 archivos, 1.415 pruebas pasan |
| `pnpm build` | Pasa; también reconstruido por el harness E2E con variables locales |
| `pnpm test:integration --fileParallelism=false` | Suite completa: 34 archivos, 190 pruebas pasan |
| `pnpm test:integration tests/integration/advertising-consent.test.ts tests/integration/meta-capi.test.ts tests/integration/request-commercial-snapshot.test.ts tests/integration/request-handoff-flow.test.ts` | 16 pruebas pasan, incluyendo concurrencia real mediante Promise.all y respuesta HTTP retenida |
| `NEXT_PUBLIC_META_PIXEL_ID=12345 pnpm test:e2e e2e/advertising-consent.spec.ts` | 8 pruebas pasan; Pixel interceptado, no medición real |
| `supabase db advisors --workdir /tmp/novi-consent-stack --local --type security --level warn` | Sin hallazgos sobre las nuevas entidades; cinco avisos heredados sobre search_path y susana_songs |
| `git diff --check` | Pasa |

Para la suite completa, la configuración de CLI del worktree apuntó temporalmente al stack `novi_consent` (mismo archivo que `/tmp/novi-consent-stack/supabase/config.toml`) y se restauró después. Esto permite que los tests que invocan `supabase status` comprueben la misma API local que `.env.test.local`. La ejecución completa fue serial para evitar interferencias entre fixtures compartidos; una primera ejecución paralela había fallado por la discrepancia de CLI, fixtures anteriores al nuevo contrato y un recibo con FK a un proyecto eliminado. Los tests nuevos de concurrencia sí ejecutan workers simultáneos dentro de la suite. No se afirma validación de CI ni de producción.

Capturas revisadas: `panel-320.png`, `panel-390.png`, `panel-1440.png`; política en `privacy-320.png`, `privacy-390.png`, `privacy-1440.png`. La prueba visual limita el panel inicial a menos del 55% de la altura de 320×568; verifica márgenes, botones de al menos 44 px, ausencia de desbordamiento horizontal y animación desactivada con reduced motion. No aparecen errores de página/hidratación en el flujo completo.

## Resiliencia adicional y canales confirmados

El titular confirmó el correo `privacidad@invitanovi.com` y teléfono `324 4196436`; la política incluye enlaces mailto y tel. El usuario confirmó posteriormente a Santiago Rendón como responsable y Montería como domicilio; la política incorpora ambos datos. Su identificación y dirección siguen pendientes. No se ha comprobado la entrega de correo ni la atención del teléfono.

Una negativa que falla al guardarse mantiene el bloqueo local y se reintenta tras recargar. Si vuelve a fallar, muestra el error y permite reintentar. Un fallo tardío de una consulta anterior no sobrescribe una elección más reciente. Las restricciones de escritura de cookies publicitarias no impiden intentar guardar la negativa en el servidor.

La función SQL de expiración de atribución existe, pero no se encontró ejecución periódica en el cron actual. Los 180 días son un parámetro técnico; no constituyen una garantía de eliminación ni sustituyen los plazos de conservación pendientes de aprobación.

## Atención de consultas y reclamos

Guía operativa pendiente de asignar a una persona/área, sin crear un sistema adicional:

1. Recibir por los canales confirmados, registrar fecha, tipo de petición y medio de respuesta en un registro de acceso restringido. Verificar identidad o representación de forma proporcional; no solicitar contraseñas ni el identificador de la cookie.
2. Consultas: responder en diez días hábiles desde la recepción. Si no es posible, informar antes del vencimiento la causa y nueva fecha, con máximo cinco días hábiles adicionales.
3. Reclamos: si están incompletos, pedir subsanación dentro de cinco días de recepción; transcurridos dos meses sin subsanar se entiende desistimiento. Si no corresponde atenderlos, trasladar a quien corresponda en máximo dos días hábiles e informar al titular. Una vez completo, registrar “reclamo en trámite” y su motivo en la base afectada dentro de dos días hábiles hasta resolverlo.
4. Resolver reclamos en quince días hábiles contados desde el día siguiente a la recepción; informar antes del vencimiento una extensión motivada de máximo ocho días hábiles.
5. Documentar la respuesta y las acciones realizadas. Separar revocación publicitaria de supresión de datos comerciales sujetos a conservación legal/contractual. No prometer retirar eventos que Meta ya recibió. No activar publicidad para verificar una solicitud.

Plazos y procedimiento basados en los artículos 14–16 de la Ley 1581 enlazada arriba. Este registro y la operación de atención aún requieren asignación y aprobación; los enlaces de contacto por sí solos no acreditan su funcionamiento.

Revalidación tras incorporar los canales: lint (0 errores, 13 advertencias previas), typecheck y 1.415 unitarias pasan. La primera ejecución E2E agotó el tiempo de arranque de 180 segundos; se repitió sin cambios del harness. La suite de integración de 190 pruebas corresponde a la validación previa del mismo esquema y lógica de servidor; estos ajustes posteriores afectaron cliente, texto y documentación.

## Ocultación temporal de bloques

Por solicitud expresa del usuario, el aviso inicial de borrador y el apartado “Quién responde por tus datos” quedan comentados en JSX. El contenido se conserva en el código y no se renderiza. Esto no resuelve los pendientes legales documentados ni constituye aprobación legal. La página mantiene noindex.
