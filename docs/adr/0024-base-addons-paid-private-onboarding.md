# ADR 0024: Invitación base, addons y activación privada por pago

- Estado: aceptado por el propietario para #235.
- Fecha: 2026-10-01.
- Actualización de revisión comercial, 2026-10-02: [alcance administrativo y snapshot](../admin-order-scope.md) sustituye la reconstrucción manual de addons/precio por selección inicial editable y cálculo canónico; conserva activación por pago.
- Actualización #285, 2026-10-07: base aprobada de 59.900 COP más precios del catálogo canónico de addons; la solicitud conserva la cotización revisada antes del envío.
- Sustituye las decisiones comerciales de #269 y ADR 0023, y la autoridad de paquetes de ADR 0018/0019. Conserva los contratos de ejecución del runtime de ADR 0019.

## Decisión

El recorrido es catálogo → configuración → solicitud mínima → revisión humana → alcance y precio acordados → pago/anticipo confirmado → activación administrativa → onboarding privado → producción.

La base contiene `hosts`, `dress_code`, `gifts`, `photos`, `logo`, `whatsappRsvp`. `photos` autoriza la foto principal. Countdown y otros comportamientos estructurales mantienen sus contratos; no son addons.

La autorización se resuelve desde el servidor como base más grants explícitos persistidos. Los paquetes y `requested_addons` no otorgan permisos. El grant `noviRsvp` sustituye WhatsApp de base; grants explícitos de ambos canales se rechazan. `guestManagement` exige `noviRsvp`.

| Producto aprobado | Grants |
|---|---|
| Música | `music` |
| Galería de fotos | `gallery` |
| Sobre animado | `envelopeMotion` |
| RSVP Novi | `noviRsvp`, `guestManagement` |

`giftRegistry` y los grants internos siguen administrables con motivo y auditoría, sin publicarse como productos. Un grant no acredita soporte del renderer: compilación y ejecución siguen omitiendo lo que sus contratos no soportan.

La configuración pública transmite diseño estable, variante existente y addons validados. `configured=1` sólo controla navegación. `/request` solicita nombre, canal/contacto, tipo de evento, fecha aproximada, notas y consentimiento. Inmediatamente antes del envío muestra diseño/variante, base, cada addon, moneda, total y tipo/fecha actuales. Volver a configurar conserva los datos en memoria y reutiliza el configurador; no guarda contacto en almacenamiento del navegador.

`service_requests.commercial_snapshot` conserva evidencia comercial versión 1: identidad/nombre de diseño y variante, base con ID/nombre/precio/moneda, líneas de addons con ID/nombre/precio/moneda, moneda y total. `pricing.ts` comparte las piezas de precios con el snapshot del pedido, sin convertir `OrderScopeSchema` en intake. El servidor calcula los importes y compara toda la evidencia revisada; una diferencia devuelve `QUOTE_REVIEW_REQUIRED`, muestra el desglose vigente y exige aceptar explícitamente el nuevo total antes de reintentar. Los importes del cliente nunca determinan los precios.

La evidencia se inserta con la solicitud y es inmutable. Tanto el retry previo como una carrera de inserción recuperan referencia y evidencia de la fila por la misma clave de idempotencia; otro conflicto único no acredita éxito. Solicitudes históricas o intake legacy sin selección mantienen `commercial_snapshot=NULL` (Por confirmar), sin backfill ni reconstrucción a precios actuales. Los enlaces anteriores siguen resolviendo configuración y variante. La solicitud no crea intake, proyecto, assets, grants ni token y no habilita onboarding; la cotización pública sigue sujeta a revisión humana para acordar el pedido.

Un addon puede declarar una referencia pública `demoUrl`; sólo entonces se ofrece «Ver demo». El enlace abre aparte de la selección, sin cambiar el checkbox, y no acredita soporte productivo.

Confirmar el pedido crea customer/order/project/event, con Shared Runtime, `package_id=NULL` y `template_id=NULL`, sin permisos adicionales ni acceso. El cierre precarga una única configuración desde el snapshot de solicitud; los addons finales sólo quedan acordados tras revisión y confirmación administrativa, con correcciones explícitas. `orders.confirmed_addons=NULL` significa alcance pendiente y `[]` base confirmada. El umbral es `deposit_amount`, o `total` si el anticipo es NULL.

La activación bloquea el pedido, verifica aceptación, alcance, precio y suma de pagos `confirmed`; una excepción debe tener motivo, actor real y fecha auditados. Genera grants y acceso en una transacción idempotente con revisión optimista. Emisión, rotación y reapertura no eluden el pago. Corregir un pago bloquea operaciones privadas hasta regularizar o exceptuar, sin alterar una invitación publicada.

Los onboardings nuevos mantienen Datos → Celebración → Contenido → Assets → Revisión y finalizan sin brief creativo ni selección visual/comercial. Los briefs y respuestas antiguos permanecen legibles. Los intakes públicos previos esperan confirmación y pago; su promoción transfiere hechos/assets atómicamente sin activar acceso.

## Compatibilidad y despliegue

Los accesos privados que existan al aplicar la migración quedan identificados en actividad como preexistentes, sin pagos inventados. Invitados/cuentas de organizador justifican preservar Novi RSVP y gestión de invitados mediante grants internos. Los cuatro casos auditados son Catalina, Sara, Mary y Kelly; Martha y dos proyectos de prueba conservan datos/accesos sin addons no acreditados. `maria-jose` mantiene su organizador independiente.

La identidad y equivalencia reales se deben contrastar con un snapshot de producción antes de desplegar, incluyendo las migraciones anteriores pendientes que alteran capabilities. Véase [runbook](../base-addons-activation.md). No se aplican migraciones de producción en esta implementación.

## Medición de venta (#236, decisión 2026-10-07)

El propietario aprobó expresamente usar el umbral acordado del pedido también para reconocer una venta: alcance confirmado, pedido no cancelado y suma de pagos reales `confirmed` positiva que alcance `deposit_amount`, o `total` si no existe anticipo. Se documenta como `agreed-payment-v1`, sin inferirlo de acceso/activación ni cambiar estados comerciales. Excepciones administrativas y cobro cero no convierten. `OrderConverted` conserva una sola evidencia por pedido y congela el cobro acumulado; `Purchase` es externo/opcional y usa ese valor, separado de precio contractual. Véase [contrato de analytics](../commercial-analytics.md).
