# ADR 0024: Invitación base, addons y activación privada por pago

- Estado: aceptado por el propietario para #235.
- Fecha: 2026-10-01.
- Actualización de revisión comercial, 2026-10-02: [alcance administrativo y snapshot](../admin-order-scope.md) sustituye la reconstrucción manual de addons/precio por selección inicial editable y cálculo canónico; conserva activación por pago.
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

La configuración pública transmite diseño estable, variante existente y addons validados. `configured=1` sólo controla navegación. `/request` muestra un resumen de lectura y solicita nombre, canal/contacto, tipo de evento, fecha aproximada, notas y consentimiento. No crea intake, proyecto, grants ni token. No hay un precio nuevo fiable: el valor queda pendiente de confirmación.

Confirmar el pedido crea customer/order/project/event, con Shared Runtime, `package_id=NULL` y `template_id=NULL`, sin permisos adicionales ni acceso. Los addons finales son deliberados, no copiados de la solicitud. `orders.confirmed_addons=NULL` significa alcance pendiente y `[]` base confirmada. El umbral es `deposit_amount`, o `total` si el anticipo es NULL.

La activación bloquea el pedido, verifica aceptación, alcance, precio y suma de pagos `confirmed`; una excepción debe tener motivo, actor real y fecha auditados. Genera grants y acceso en una transacción idempotente con revisión optimista. Emisión, rotación y reapertura no eluden el pago. Corregir un pago bloquea operaciones privadas hasta regularizar o exceptuar, sin alterar una invitación publicada.

Los onboardings nuevos mantienen Datos → Celebración → Contenido → Assets → Revisión y finalizan sin brief creativo ni selección visual/comercial. Los briefs y respuestas antiguos permanecen legibles. Los intakes públicos previos esperan confirmación y pago; su promoción transfiere hechos/assets atómicamente sin activar acceso.

## Compatibilidad y despliegue

Los accesos privados que existan al aplicar la migración quedan identificados en actividad como preexistentes, sin pagos inventados. Invitados/cuentas de organizador justifican preservar Novi RSVP y gestión de invitados mediante grants internos. Los cuatro casos auditados son Catalina, Sara, Mary y Kelly; Martha y dos proyectos de prueba conservan datos/accesos sin addons no acreditados. `maria-jose` mantiene su organizador independiente.

La identidad y equivalencia reales se deben contrastar con un snapshot de producción antes de desplegar, incluyendo las migraciones anteriores pendientes que alteran capabilities. Véase [runbook](../base-addons-activation.md). No se aplican migraciones de producción en esta implementación.
