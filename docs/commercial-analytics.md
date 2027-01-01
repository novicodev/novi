# Medición comercial de Novi — #236

Contrato aprobado el 2026-10-07: un pedido con alcance confirmado (`confirmed_addons IS NOT NULL`), no cancelado, total válido y cobro real positivo se considera vendido al alcanzar `deposit_amount`, o `total` si no hay anticipo. Es la política `agreed-payment-v1`, aprobada expresamente para venta además de su uso existente en activación. No hay un porcentaje fijo ni una nueva máquina de estados. `payment.mode` describe el acuerdo original; el umbral vigente pertenece al pedido. Activar onboarding, tener un acceso legacy, conceder grants o registrar una excepción no produce una venta sin ese cobro.

## Eventos y fronteras

Único sink: `commercial_analytics_events`, privado, sin acceso anon/authenticated. Las entidades comerciales siguen siendo autoridad. Los UUID de evento son opacos y distintos de los IDs de solicitud/pedido/pago. La identidad de Lead se persiste en `service_requests.analytics_lead_id`; PaymentConfirmed y OrderConverted conservan su UUID en la evidencia del owner. Se usan también como IDs del sink: reconstruir una entrega mantiene identidad y valor. No hay dashboard, replay de sesiones, checkout. CAPI usa una cola externa separada.

| Evento | Trigger / autoridad | Payload cerrado | Scope, repetición y deduplicación |
|---|---|---|---|
| ViewCatalog | Catálogo realmente montado en navegador | `{}` | UUID de ocurrencia, una vez por visita; otra visita admite otro UUID |
| ViewDesign | Página de una familia válida realmente montada | `designId` del catálogo | UUID de ocurrencia; otra visita puede repetirse |
| StartConfiguration | Montaje de una configuración real, no cada render | `designId` del catálogo | UUID de inicio; StrictMode no duplica el mismo montaje |
| AddonSelected | Cambio explícito de checkbox | `designId`, `addonId` canónico, `selected` boolean | UUID por cambio; seleccionar/deseleccionar son cambios distintos |
| SubmitRequest | Commit de solicitud nueva | `quoted_total` nullable, `currency: COP` | UUID opaco persistido de Lead, clave única `request:<id>`; retry/carrera no repite |
| WhatsAppClick | Clic explícito en CTA de solicitud persistida | `{}` en sink; el receptor acepta solo referencia pública para resolver owner | UUID por clic real; retry usa mismo UUID. Relación/atribución proceden de solicitud, no del navegador |
| PaymentConfirmed | Primera transición persistida a confirmed por mecanismos autorizados existentes | `payment_amount`, `currency: COP` | UUID congelado por pago, clave `payment:<id>`; distintos parciales sí; edición/reconfirmación no |
| OrderConverted | Primera satisfacción de agreed-payment-v1, serializada por bloqueo existente del pedido | `criterion`, `threshold`, `quoted_total` nullable, `order_total`, `amount_paid`, `conversion_value`, `currency: COP` | UUID congelado por pedido, clave `order:<id>`; una vez, incluso tras corrección y regularización |
| Purchase (externo) | Derivación autorizada de OrderConverted, mediante CAPI opcional | `event_id` UUID de conversión, `value=conversion_value`, `currency: COP` | Una conversión por pedido/destino; todo retry reutiliza identidad y valor congelados |

El HTTP receptor acepta únicamente los cinco eventos de interacción; Zod rechaza nombres, IDs comerciales y campos desconocidos. El sink SQL también restringe campos de payload. Solicitud/pagos/conversión nunca son afirmaciones del navegador. Las relaciones internas request/order/payment permanecen en columnas privadas del sink, nunca en payloads publicitarios. No se envían nombres, contactos, notas, comprobantes, assets, rutas privadas, tokens ni claves de idempotencia.

`WhatsAppClick` acredita clic, no mensaje enviado. No se exige WhatsApp ni addons para vender. Varios pagos generan varios PaymentConfirmed pero una sola conversión. Una solicitud persistida puede existir sin pedido ni pago.

## Importes, evidencia y recuperación

- `quoted_total`: snapshot comercial inmutable de #285, total visto por cliente; NULL para históricos sin evidencia.
- `order_total`: `orders.total`, precio acordado, incluso si difiere de cotización.
- `amount_paid`: suma canónica de `project_payments.amount` con estado confirmed, a través de projects.order_id. Rejected/refunded/pending no suman.
- `payment_amount`: importe del pago individual en su primera confirmación.
- `conversion_value`: amount_paid congelado al convertir. Un pedido de 59.900 con anticipo acordado 29.950 y 30.000 cobrados convierte por 30.000; cobros posteriores no cambian Purchase.

`analytics_confirmation` y `analytics_conversion` se escriben con sus owners. La conversión guarda criterio versionado, umbral, importes, momento, UUID y solicitud original cuando existe. Las escrituras de pagos ya bloquean el pedido, incluidas correcciones, por lo que pagos concurrentes no pueden crear dos conversiones. Los triggers de captura ignoran intentos de reemplazar evidencia existente. Una escritura exclusivamente analítica no cambia la revisión comercial usada por activación.

La entrega al sink es una subtransacción con excepción aislada y timeout de bloqueo de 100 ms, restaurado después de la entrega. Si el sink falla, la operación comercial y su evidencia persisten; no se revierte el pago o submit. Después, ejecutar con service-role (operación privada):

```sql
select public.reconcile_commercial_analytics(null, null);
-- También se puede limitar a un pedido o solicitud:
select public.reconcile_commercial_analytics('ORDER_UUID'::uuid, null);
select public.reconcile_commercial_analytics(null, 'REQUEST_UUID'::uuid);
```

El `ON CONFLICT` sobre dedupe_key protege reintentos y carreras. La reconciliación de un pago usa su primera evidencia aunque haya sido corregido después; la financiera actual sigue mostrando la corrección. No se inventan conversiones históricas durante la migración: pedidos/pagos existentes se observan desde futuras escrituras autorizadas. No se reconstruye una venta pasada con importes actuales. Las interacciones usan cola local de hasta 100 ocurrencias, TTL 24 horas, y conservan UUID al reintentar en otra interacción/navegación pública. Es entrega best effort, no un sistema de sesiones garantizado.

## Atribución y consentimiento

Allowlist: utm_source, utm_medium, utm_campaign, utm_content, utm_term. Máximo 100 caracteres por etiqueta, letras/números/espacios/guion/punto/underscore. No se guarda URL, query completa, referrer, identidad personal ni parámetros arbitrarios. El primer contacto disponible se conserva en sessionStorage por hasta 24 horas y después en la solicitud. Una segunda campaña no reemplaza ni completa parcialmente la primera. El clic del anuncio (`fbclid`) de ese primer contacto se guarda solo en memoria hasta que la persona elige: al aceptar completa la misma atribución, y al rechazar se descarta. Mientras una página nueva confirma la elección con el servidor, los IDs ya autorizados se conservan en sessionStorage y no se devuelven ni se envían. Un acceso directo sin etiquetas/IDs válidos guarda NULL. Retry recupera la fila original.

fbclid/_fbc/_fbp admiten máximo 256 caracteres y solo formato limitado; las cookies exigen prefijo fb, timestamp y sufijo válido. Si hay fbclid y _fbc, deben corresponder al mismo clic. Se capturan únicamente con `novi_ads_consent=granted`, consentimiento publicitario separado del consentimiento de contacto del formulario. El servidor vuelve a comprobar esa cookie y elimina IDs publicitarios sin ella. Las rutas públicas ofrecen una elección explícita entre Solo necesarias y Permitir medición, y permiten revisarla en Preferencias de privacidad. Enviar la solicitud no concede consentimiento publicitario. No se instala ni se envía Pixel sin configuración y consentimiento. La revocación elimina IDs de nuevas entregas del navegador; la evidencia de consentimiento aplicable al momento del submit no se retargetea.

Por decisión de alcance, las demos Astro quedan fuera de este cambio. La atribución se captura en las páginas de Novi; una entrada directa a una demo no transmite sus etiquetas a Novi automáticamente. El handoff desde demos queda pendiente y no se considera validado por #236.

Retención: contexto/cola browser 24 horas; etiquetas/IDs persistidos 180 días. Ejecutar periódicamente `select public.expire_commercial_attribution();` como service-role. Elimina interacciones antiguas y pone atribución en NULL sin reemplazarla por otra campaña. No crea cron automáticamente. La evidencia de pagos/conversión conserva la retención del dominio financiero. El admin muestra solo etiquetas UTM, nunca IDs publicitarios.

## Meta: configuración y límites actuales

`NEXT_PUBLIC_META_PIXEL_ID` es opcional. Con ID numérico y consentimiento, el browser reutiliza fbq existente o instala una sola copia del script. Tras aceptar, envía PageView en las rutas públicas del catálogo y solicitud. Tras respuesta de solicitud persistida envía Lead con analytics_lead_id como eventID. Si Pixel genera _fbp después de aceptar, se incorpora al contexto antes del submit sin reemplazar la primera campaña ni agregar un clic posterior. Rechazar revoca Pixel y elimina las cookies publicitarias del navegador. El proveedor es opcional y sus fallos no afectan la confirmación pública. La prueba usa fbq mock, sin envíos publicitarios reales.

CAPI envía Lead, Contact y Purchase desde servidor. Lead y Contact comparten `event_id` con Pixel. Contact deriva exclusivamente del clic explícito en «Continuar por WhatsApp» después de guardar la solicitud; acredita intención de contacto, no envío ni recepción de un mensaje. Cada clic tiene un UUID nuevo y los reintentos conservan ese UUID. Purchase deriva únicamente de la conversión congelada y conserva UUID, importe COP y timestamp originales; no se envía desde navegador admin ni desde éxito público. Su `action_source=chat` indica que el pedido se acuerda en una conversación con el cliente; Meta reserva `system_generated` para cobros automáticos y `website` para un checkout web. Si se enciende el cobro con Wompi, revisar si esas ventas deben ir como `website`. Lead utiliza `website`, el user-agent original consentido y la URL canónica `/request` configurada, sin query ni datos de contacto. Solo se comparten fbc/fbp consentidos; no se envían nombres, teléfono, correo ni IP. Si solo existe fbclid, fbc se deriva con el timestamp original de la solicitud. Sin IDs/consentimiento, o sin user-agent para Lead, se omite la entrega. Esto limita el matching; no se inventan identificadores.

Configuración server-only: `META_CAPI_ENABLED=true`, `META_CAPI_DATASET_ID`, `META_CAPI_ACCESS_TOKEN`, `META_CAPI_GRAPH_VERSION` (versión soportada explícita), `META_CAPI_LEAD_SOURCE_URL` HTTPS canónica sin query/hash y `CRON_SECRET` de al menos 32 caracteres. El dataset debe coincidir con `NEXT_PUBLIC_META_PIXEL_ID` si Pixel está configurado. Configuración ausente/inválida desactiva el worker. `META_CAPI_TEST_EVENT_CODE` habilita Test Events; su destino se registra separadamente de live. No usar un token con prefijo NEXT_PUBLIC ni guardarlo en Git.

El deployment confirmado es `https://invitanovi.com` con Vercel Hobby. `vercel.json` prepara una ejecución diaria de `/api/cron/meta-capi` a las 09:00 UTC (04:00 Colombia), con la precisión horaria de Hobby; no promete esa hora exacta. Vercel adjunta `Authorization: Bearer <CRON_SECRET>` cuando se configura ese secreto. La función usa 120 s, por lo que debe estar habilitado Fluid Compute: Hobby admite hasta 300 s con Fluid y solo 60 s sin Fluid. No se modificó la configuración del proyecto remoto.

El endpoint trabaja como máximo 20 eventos por invocación y timeout HTTP de 5 s/evento. La vía primaria intenta Lead después de guardar una solicitud, Contact después de persistir su WhatsAppClick y Purchase después de registrar o corregir un pago que haya congelado la conversión. Next.js `after()` ejecuta el intento tras responder, con timeout HTTP de 5 s. Cada intento reclama únicamente ese UUID, sin esperar al backlog. El cron diario es respaldo: recupera hasta 20 eventos por ejecución, incluidos fallos, callbacks interrumpidos e inserciones ajenas a estas acciones. Los reintentos pueden esperar un día pese al backoff más corto. Vigilar la cola: un exceso sostenido acumula atrasos y los eventos vencen a los 7 días. Para mayor volumen o menor latencia, configurar un scheduler externo autorizado o un plan que admita mayor frecuencia antes de activar campañas. No se envía nada dentro de la transacción comercial. La evidencia duradera permite al cron recuperar incluso un callback que no llegue a ejecutarse. Los claims inmediatos y del cron comparten lease, backoff y acuse; no se reenvían eventos confirmados.

Referencias: [límites de cron Hobby](https://vercel.com/docs/cron-jobs/usage-and-pricing), [duración de funciones](https://vercel.com/docs/functions/configuring-functions/duration), [autorización de cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs), [trabajo tras la respuesta con after](https://nextjs.org/docs/app/api-reference/functions/after).

`meta_capi_deliveries` y `claim_meta_capi` son privados, service-role-only. La cola se materializa desde el sink recuperable para Lead/Contact/Purchase de hasta 7 días; un UUID por destino/dataset/modo. Claims atómicos con SKIP LOCKED y lease de 5 minutos evitan workers simultáneos; la confirmación verifica el token de lease. Un crash/timeout puede repetir el HTTP, siempre con el mismo UUID y tiempo para deduplicación en Meta. Solo `events_received=1` sin error marca sent; es aceptación de API, no garantía de atribución/optimización. Errores de red, 429, 5xx y errores transitorios aplican backoff hasta una hora. Rechazos permanentes quedan failed para revisión; expiración/consentimiento ausente/contrato inválido quedan skipped. No se guardan tokens, payloads externos ni errores crudos del proveedor en la cola. Las filas expiran con la retención de 180 días.

Operación: revisar `select status, last_error, count(*) from public.meta_capi_deliveries group by status,last_error;`. Después de corregir una configuración/rechazo, un operador privado puede reponer filas failed a pending y `next_attempt_at=now()`, sin cambiar event_id/target; nunca reactivar evidencia sin consentimiento. Si falló el sink interno, ejecutar primero su RPC de reconciliación. Deshabilitar CAPI pausa entregas y conserva evidencia. Revisar en Meta Test Events antes de activar live; no se ha enviado tráfico publicitario real durante la validación local.

## Consulta operativa autorizada

Ejecutar solo en el dominio privado. Una fila por solicitud/pedido relacionado; no sumar dinero de este resultado sin deduplicar pedidos (los históricos pueden tener relaciones múltiples).

```sql
with money as (
  select p.order_id,
    coalesce(sum(pp.amount) filter (where pp.status='confirmed'),0) as amount_paid
  from public.projects p left join public.project_payments pp on pp.project_id=p.id
  group by p.order_id
), clicks as (
  select request_id,count(*) as whatsapp_clicks
  from public.commercial_analytics_events where name='WhatsAppClick' group by request_id
)
select r.attribution->>'utm_source' as source,
  r.attribution->>'utm_campaign' as campaign, r.public_ref,
  (r.commercial_snapshot->>'total')::numeric as quoted_total,
  o.id as order_id,o.total as order_total,m.amount_paid,
  coalesce(c.whatsapp_clicks,0) as whatsapp_clicks,
  e.id as conversion_id,e.occurred_at as converted_at,
  (e.payload->>'conversion_value')::numeric as conversion_value
from public.service_requests r
left join public.projects p on p.id=r.project_id
left join public.orders o on o.id=p.order_id
left join money m on m.order_id=o.id
left join clicks c on c.request_id=r.id
left join public.commercial_analytics_events e
  on e.order_id=o.id and e.name='OrderConverted';
```

Para atribuir una venta/cobro por campaña, usar la solicitud referenciada por la evidencia de OrderConverted (e.request_id), con una fila por o.id; conservar NULL cuando no existe. Los pedidos sin conversión aún sirven para diagnóstico de pagos parciales, no cuentan como ventas. Para detalle de cobros unir project_payments por sus IDs una sola vez. Una reversión cambia amount_paid actual, no la evidencia inicial.

Métricas posteriores (mismo cohort/rango, deduplicación de entidades y gasto externo necesario):

| Métrica | Definición |
|---|---|
| Costo por solicitud | Gasto / COUNT(DISTINCT request.id) |
| Solicitud → WhatsApp | Solicitudes distintas con >=1 clic / solicitudes distintas; clics totales se muestran aparte |
| Solicitud → venta | Solicitudes distintas referenciadas por OrderConverted / solicitudes distintas |
| CAC | Gasto / pedidos distintos con OrderConverted |
| Ingresos atribuidos | Pagos confirmed actuales sumados una vez por pago, vinculados a la campaña de conversión |
| Ticket contractual promedio | AVG(order.total) sobre pedidos convertidos distintos |
| ROAS de cobro actual | Ingresos atribuidos / gasto |
| ROAS de Purchase | Suma de conversion_value una vez por conversión / gasto; no incluye cobros posteriores |

Sin gasto publicitario externo no hay costo/CAC/ROAS completos. NULL no significa campaña directa acreditada. No sumar order_total, quoted_total y pagos como ingresos. La retención limita análisis de campañas antiguas.

## Migración, revisión y rollback

Migración append-only `20261007211900_commercial_analytics.sql`: columnas de evidencia/atribución, UUID Lead, sink privado, índices, validación, captura/entrega y RPC service-only. No cambia condiciones de activación, grants de producto ni estados comerciales. Requiere revisión humana antes de aplicar; no se aplicó en producción.

Rollback: conservar columnas y evidencia, exportar el sink/evidencia con acceso privado y preparar una migración correctiva revisada para retirar triggers/RPC de entrega si fuese necesario. Deshabilitar Pixel quitando su variable. No borrar ventas/pagos ni restaurar una versión que ignore el gate comercial. Ningún rollback o despliegue se ejecuta automáticamente.

Verificación y límites: [reporte local](verification/236-commercial-analytics.md).

## Configuración del Pixel proporcionado por el propietario

ID confirmado por el snippet: `1572283087447490`. En Events Manager, verificar que el dataset seleccionado tiene ese mismo ID antes de configurar CAPI.

```dotenv
NEXT_PUBLIC_META_PIXEL_ID=1572283087447490
META_CAPI_ENABLED=false
META_CAPI_DATASET_ID=1572283087447490
META_CAPI_ACCESS_TOKEN=<guardar como secreto de servidor>
META_CAPI_GRAPH_VERSION=v26.0
META_CAPI_LEAD_SOURCE_URL=https://invitanovi.com/request
META_CAPI_TEST_EVENT_CODE=<codigo de Test Events>
CRON_SECRET=<secreto aleatorio de al menos 32 caracteres>
```

Esta plantilla se prepara en el entorno privado del deployment; los placeholders no son valores válidos. El snippet proporcionado incluye PageView y un beacon noscript incondicionales. El adaptador instala Pixel con consentimiento, envía PageView y Lead, y omite el beacon noscript incondicional. La interfaz pública conecta la elección explícita a `novi_ads_consent`. El checkbox de contacto no concede ese consentimiento.

Secuencia de activación: desplegar las migraciones y el código revisado; guardar las variables como secretos/configuración del hosting; conectar consentimiento; habilitar CAPI primero con Test Events y scheduler autorizado; verificar Lead browser+server con el mismo ID y Purchase de un fixture controlado; retirar el código de prueba para live. Las variables y CRON_SECRET se configuraron en Vercel Production. Tras el merge de #289, se desplegaron las dos migraciones revisadas y se verificó aceptación de un Lead de servidor en modo TEST23065; esto no confirma recepción en la interfaz de Meta. El seguimiento de consentimiento y PageView requiere su propio despliegue revisado.

Versión `v26.0` verificada contra el [SDK oficial de Meta](https://github.com/facebook/facebook-nodejs-business-sdk/blob/main/src/api.js).

## Variables guardadas en Vercel — 2026-10-08

Proyecto `novi15/novi`, exclusivamente Production. Se agregaron y verificaron por inventario: NEXT_PUBLIC_META_PIXEL_ID y META_CAPI_DATASET_ID = 1572283087447490; META_CAPI_GRAPH_VERSION = v26.0; META_CAPI_LEAD_SOURCE_URL = https://invitanovi.com/request; META_CAPI_ENABLED = false; CRON_SECRET generado aleatoriamente y guardado como Secret. Ningún secreto se escribió en Git ni se mostró en salida. No se reemplazaron variables existentes ni se hizo redeploy.

META_CAPI_ACCESS_TOKEN y META_CAPI_TEST_EVENT_CODE no se agregaron porque sus valores aún no fueron proporcionados/configurados en Meta. No se guardaron placeholders. Las nuevas variables se aplicarán a un deployment posterior; esta operación no activa CAPI ni instala el cron por sí sola.


## Seguimiento de prueba sin eventos

La solicitud `sol-3b546e6f8863` quedó persistida con Lead interno, pero sin consentimiento publicitario ni identificadores Meta: no era elegible para CAPI. No se modifica retroactivamente esa evidencia. Después de desplegar la interfaz de consentimiento, la prueba requiere aceptar la medición y enviar una solicitud nueva. Pixel debe emitir PageView y Lead; Con el seguimiento de envío inmediato desplegado, CAPI intentará el nuevo Lead tras confirmar la solicitud; el cron diario de Hobby queda como recuperación.

La prueba E2E local usa un SDK simulado y Supabase local: verifica elección, PageView, captura posterior de _fbp, Lead con UUID persistido y revocación. No acredita recepción del SDK real ni deduplicación en Meta.


Despliegue de envío inmediato: aplicar únicamente `20261009071550_meta_capi_immediate.sql` antes de desplegar este código. Agrega claims privados por evento y mantiene la firma existente del cron; no cambia consentimiento ni eventos históricos. Mientras falte la RPC nueva, el callback deja la recuperación al cron anterior. No es un webhook general de la base de datos: escrituras externas a las acciones de Novi siguen recuperándose por cron.

Rollback: revertir los hooks de las acciones al código anterior conserva el cron y la cola. Las RPC nuevas pueden quedar sin uso; no se borra evidencia ni se altera el ledger. Validar localmente con pruebas de claims simultáneos, recuperación, ACL y acuse antes de aplicar la migración revisada.


## Contact por WhatsApp

El handler de `RequestSuccess` genera un UUID por clic y lo comparte entre `fbq("track", "Contact", {}, { eventID })` y el `occurrenceId` de `WhatsAppClick`. `/api/analytics` usa ese UUID como ID del registro, resuelve la solicitud y su atribución en el servidor y conserva la deduplicación por `interaction:<UUID>`. El CTA funciona aunque Pixel o el transporte de analítica fallen.

Los botones públicos de WhatsApp de la portada y del catálogo (`WhatsAppContactLink`: menú, cierre y diseños que se piden por chat) también envían Contact, solo por Pixel y con consentimiento. No hay una solicitud a la cual asociarlos, así que no se guardan en el sink ni pasan por CAPI. Una persona puede sumar dos Contact si escribe desde el catálogo y también después de enviar una solicitud.

Contact requiere consentimiento publicitario. El endpoint registra `commercial_analytics_events.advertising_consent_revision` solo cuando la cookie de consentimiento vigente coincide con el ID y la revisión asociados a la solicitud; un clic sin esa coincidencia se conserva solo internamente y sin identificadores publicitarios. La cola verifica otra vez la revisión, la atribución consentida y la autorización vigente antes de enviar. El worker usa `Contact`, `website`, la URL canónica configurada de `/request` y los mismos identificadores consentidos del flujo existente, sin importe ni datos de contacto. Los clics anteriores a esta implementación tienen revisión NULL y no se convierten retroactivamente en Contact.

Despliegue: revisar y aplicar `20261016000950_meta_whatsapp_contact.sql` antes de desplegar el código. No añade tablas ni amplía los permisos públicos; mantiene RLS y el claim privado service-role-only. En Meta seleccionar Contact además de Lead/Purchase y comprobar el mismo event ID de navegador/servidor en Test Events. Las pruebas locales usan Pixel y HTTP de Meta simulados; no prueban recepción ni deduplicación real en Meta.

Rollback: desactivar `META_CAPI_ENABLED` para pausar entregas; revertir el código de Contact a la versión anterior si se requiere detener también Pixel Contact. Conservar la columna nullable y la evidencia, y restaurar el claim anterior mediante una migración posterior revisada. No borrar eventos ni reautorizar clics históricos.
