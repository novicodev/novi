# Cobro con Wompi

El cliente paga desde su enlace privado en Novi, pasa un momento por la página de
Wompi y vuelve. Novi registra el pago y le muestra el formulario. Decisión en
[ADR 0036](adr/0036-wompi-checkout.md).

## Recorrido

1. El administrador confirma el pedido y crea el enlace en **Pagos**.
2. El cliente entra a `/start/<token>/pago`, ve su pedido, acepta las condiciones de venta y toca **Pagar**.
3. Novi crea un intento con el valor que debe el pedido, lo firma y lo lleva a Wompi.
4. Wompi avisa a `/api/wompi/events` y devuelve al cliente a la misma página.
5. Por cualquiera de los dos caminos, Novi le pregunta a Wompi por la transacción y
   registra su respuesta con `record_gateway_transaction`.
6. Si el pago cubre lo acordado, el mismo enlace muestra el formulario.

## Qué manda en cada cosa

| Dato | Dueño |
|---|---|
| Valor a pagar | `project_payment_due`: el anticipo acordado y luego el saldo |
| Plata recibida | `project_payments`, con `source='gateway'` y `provider='wompi'` |
| Cada ida a Wompi | `project_payment_attempts` |
| Enlace | `project_payment_links`; solo guarda el hash. El token se deriva del pedido, la versión y `SERVICE_REQUEST_HMAC_SECRET` |

Si cambia `SERVICE_REQUEST_HMAC_SECRET`, los enlaces ya enviados siguen sirviendo,
pero el admin no puede volver a mostrarlos y ofrece generar uno nuevo.

## Variables

Solo del servidor. Nunca con `NEXT_PUBLIC_` ni en GitHub.

| Variable | Uso |
|---|---|
| `WOMPI_ENABLED` | `true` lo enciende. Con cualquier otro valor no se muestra, lee ni llama nada |
| `WOMPI_PUBLIC_KEY` | Identifica el comercio en la página de Wompi |
| `WOMPI_PRIVATE_KEY` | Consulta una transacción |
| `WOMPI_INTEGRITY_SECRET` | Firma valor, moneda, referencia y vencimiento |
| `WOMPI_EVENTS_SECRET` | Comprueba los avisos |

También hacen falta `NEXT_PUBLIC_SITE_URL` y `CRON_SECRET`.

En producción solo sirven las llaves `prod`, y fuera de producción solo las `test`.
Con cualquier mezcla el cobro queda apagado, para que un pago ficticio no entre en las
cuentas reales. `WOMPI_API_URL` existe para las pruebas y solo acepta esta misma máquina.

## Encenderlo en producción

1. Publicar los [textos legales](textos-legales.md): sin ellos nadie puede pagar en línea.
2. Aplicar `20261230080000_wompi_payment_records.sql`, `20261230090000_wompi_opens_onboarding.sql` y `20270101190000_wompi_terms_acceptance.sql`.
3. En Wompi, poner `https://invitanovi.com/api/wompi/events` como URL de eventos de producción.
4. En Vercel, poner las cuatro llaves en Production como sensibles, luego `WOMPI_ENABLED=true`, y volver a desplegar.
5. Hacer una compra real pequeña, verla en **Pagos**, devolverla desde Wompi y marcarla devuelta.

Para apagarlo, `WOMPI_ENABLED=false` y desplegar. Los pagos ya registrados siguen
contando y todavía se pueden marcar devueltos. Un pago que se apruebe mientras está
apagado no se registra solo: al encenderlo se busca por su número en **Pagos**.

## Probar con el ambiente de prueba de Wompi

En local, con Supabase local y las llaves `test` en `.env.local`. Nunca con la base real:
un pago confirmado cuenta como venta y puede llegar a Meta. Los avisos de Wompi no llegan
a una máquina local, pero al volver de Wompi se registra el mismo resultado.

Por comprobar ahí, porque la documentación consultada el 30 de diciembre de 2026 no lo
muestra completo: la dirección `https://checkout.wompi.co/p/`, la de la API de prueba
(`https://sandbox.wompi.co/v1`) y la firma de un aviso real. El ejemplo de firma de
integridad de Wompi sí coincide con el código; el ejemplo del aviso no coincide con su
propia fórmula, así que se siguió la fórmula.

## Casos

| Caso | Resultado |
|---|---|
| Condiciones sin aceptar, o sin publicar | No se crea ningún pago |
| Aviso falso | 401, sin consultar nada |
| Aviso repetido o desordenado | Un solo pago; un aviso viejo no deshace uno nuevo |
| Wompi o la base no responden | 503, y Wompi reintenta a los 30 minutos, 3 horas y 24 horas |
| Ningún aviso | Al volver el cliente, o una vez al día para los pagos por confirmar |
| Valor o moneda distintos | Queda **Por revisar**: no cuenta ni muestra el formulario |
| PSE por confirmar | No deja pagar otra vez durante 30 minutos |
| Pago doble | Se registran los dos y el pedido muestra el sobrepago |
| Pago aprobado de un pedido cancelado | Se registra y el formulario sigue cerrado |
| Anulación de tarjeta | El pago deja de contar |
| Devolución desde el panel de Wompi | No llega aviso: se marca en **Pagos** |
| Pago que nadie avisó y el cliente no volvió | Se busca en **Pagos** con su número de transacción |
