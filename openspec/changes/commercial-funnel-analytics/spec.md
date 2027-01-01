# Contrato decidido

- Los eventos internos SHALL ser ViewCatalog, ViewDesign, StartConfiguration, AddonSelected, SubmitRequest, WhatsAppClick, PaymentConfirmed y OrderConverted. Campos/eventos desconocidos SHALL rechazarse.
- SubmitRequest SHALL derivar de persistencia exitosa y ser único por solicitud. Un clic explícito asociado a solicitud persistida SHALL acreditar únicamente WhatsAppClick.
- PaymentConfirmed SHALL reconocer la primera confirmación de cada pago, conservando importe e identidad. Edición/retry/reconfirmación SHALL NOT crear otra ocurrencia.
- OrderConverted SHALL evaluar agreed-payment-v1 con alcance confirmado, pedido no cancelado, total válido y cobro real positivo suficiente para anticipo/total acordado. SHALL congelar criterio, importes, momento, solicitud e identidad por pedido bajo bloqueo serializado.
- Purchase SHALL ser externo, opcional y derivado solo de la conversión; value SHALL ser conversion_value (amount_paid congelado), currency COP. Su transporte CAPI SHALL ser opcional, consentido y server-only, con cola durable por destino, leases, backoff y el mismo UUID/tiempo/valor original.
- Atribución SHALL conservar el primer contacto disponible, sin fusionar campañas ni alterar retry. Ausencia SHALL conservarse NULL. IDs publicitarios SHALL exigir consentimiento aplicable y ser limitados.
- Entrega de tracking SHALL NOT revertir operaciones comerciales. Evidencia persistida SHALL permitir recuperación idempotente con el mismo ID y valor. No se crea dashboard ni sistema paralelo de estados.
- Correcciones financieras SHALL seguir la fuente canónica; cobros posteriores o volver a cumplir un umbral SHALL NOT reemitir conversión/Purchase.
- Consulta/métricas SHALL diferenciar cotización, precio contractual, cobro, pago individual y valor al convertir; costo/CAC/ROAS SHALL declarar necesidad de gasto externo.

- El clic explícito en «Continuar por WhatsApp» después de persistir la solicitud SHALL conservar el evento interno WhatsAppClick y, con consentimiento publicitario, emitir Contact externo por Pixel y CAPI con el mismo UUID. Contact acredita el clic y no confirma el envío de un mensaje.
- Contact SHALL reutilizar el sink, entrega inmediata y recuperación de CAPI existentes, mantener su identidad en reintentos y excluir clics históricos sin revisión de consentimiento registrada. La autorización de servidor SHALL coincidir con la capacidad y revisión de consentimiento de la solicitud.
- El clic explícito en un botón público de WhatsApp de la portada o del catálogo SHALL emitir Contact externo solo por Pixel y solo con consentimiento publicitario; sin solicitud asociada SHALL NOT crear WhatsAppClick ni entrega CAPI.
- El clic publicitario del primer contacto SHALL completarse en esa misma atribución cuando la persona acepta después de llegar. Antes de la elección SHALL NOT guardarse ni enviarse, y un rechazo SHALL descartarlo.
