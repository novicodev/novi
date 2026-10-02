# ADR 0023: Solicitud comercial e intake público continuo

> Decisiones comerciales sustituidas por [ADR 0024](0024-base-addons-paid-private-onboarding.md) / #235. Se conserva este documento como historial de #269.

- Estado: aceptado para #269, con las aclaraciones comerciales del propietario.
- Fecha: 2026-10-01.
- Complementa ADR 0018 de onboarding de catálogo y sustituye el requisito de
  conversión administrativa entre adquisición e intake de ADR 0011.

## Decisión

`service_requests` conserva el contacto, el diseño comercial estable y la intención:
`requested_package_id` y `requested_addons`. Los productos adicionales se definen
mediante una allowlist independiente de las capabilities internas: Música,
Galería de fotos, Sobre animado y RSVP Novi / gestión de invitados.

Solicitar un producto no confirma su contratación, no escribe grants ni habilita
capabilities. El intake público reutiliza el formulario de producción para hechos
base y foto principal. Los datos de configuración de addons se completan cuando
hayan sido contratados. El privado obtiene su acceso exclusivamente mediante
`loadProjectCommercialAccess`: paquete confirmado más grants explícitos.

Antes de confirmar, `request_intakes` es el owner exclusivo de las respuestas y
`request_intake_assets` el de los uploads. No existe customer/order/project/event.
Se reserva un UUID futuro para los paths privados del bucket existente; el UUID no
crea un proyecto ni concede permiso de Storage.

La confirmación administrativa transaccional crea la jerarquía Shared Runtime con
`template_id=NULL`, transfiere hechos y assets a sus owners canónicos, aplica los
transforms existentes y fija sólo los grants confirmados. La revisión optimista
impide confirmar una versión distinta de la revisada. Se vacían las respuestas de
staging y se eliminan sus metadatos de assets dentro de esa misma transacción. Los
blobs permanecen en el mismo path; no hay copy/move parcial entre buckets.

El hash de acceso se transfiere a `project_onboarding_access`, emitido por el admin
real. El mismo enlace público redirige al privado, que abre la revisión conservando
hechos y archivos. Puede requerir completar sólo la configuración recién contratada.
Finalizar no compila ni publica una invitación. Producción puede continuar en Astro.

## Precio y compatibilidad

La selección pública es una solicitud de cotización. No muestra total, estimación
ni precio definitivo. El precio del catálogo sigue siendo una referencia separada;
la confirmación escribe en `orders.total` sólo el precio explícitamente acordado,
o NULL si está pendiente. Las rutas, solicitudes y enlaces legacy conservan su flujo.
Los grants explícitos internos siguen disponibles; no amplían el catálogo vendible.
RSVP Novi y WhatsApp permanecen incompatibles: el addon no sustituye en silencio
un entitlement del paquete. El servidor exige una selección compatible.

## Acceso y operación

Tokens de alta entropía, hash persistido, revisión optimista, respuestas opacas,
noindex/no-referrer, RLS y RPCs exclusivamente service-role. El browser sólo llama
Server Actions. Emisión e idempotencia usan el secreto HMAC ya requerido.
Caducidad pública: 30 días desde creación, 90 días desde envío. Revocación por admin.
La promoción pasa al contrato privado existente de revocación/rotación/reanudación.

La limpieza diaria revoca antes de retirar blobs y vacía respuestas sólo tras
eliminar sus archivos; errores se reintentan. No procesa owners promovidos. Se
mantiene el registro comercial mínimo, con acceso administrativo existente.
Ver [límites, despliegue, rollback y evidencia](../unified-production-intake.md).
