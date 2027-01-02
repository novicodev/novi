# Textos legales

`/privacidad` y `/condiciones` muestran quién vende, porque la ley lo pide. Esos datos son
personales y el repositorio es público: viven solo en las variables del despliegue.
**Nunca** van en el código, las pruebas, un PR o un comentario.

| Variable | Qué lleva |
|---|---|
| `NOVI_LEGAL_NAME` | Nombre completo o razón social |
| `NOVI_LEGAL_NIT` | NIT con su dígito de verificación, separado por un guion |
| `NOVI_LEGAL_ADDRESS` | Dirección para notificaciones |
| `NOVI_LEGAL_CITY` | Ciudad |
| `NOVI_LEGAL_IVA` | `si` o `no`: si es responsable de IVA |
| `NOVI_LEGAL_EFFECTIVE_DATE` | Día desde el que rigen, como `2027-01-31` |

El teléfono sale de `NEXT_PUBLIC_WHATSAPP_NUMBER`. El correo está en `src/lib/legal/seller.ts`.

## Todo o nada

Si falta un dato, parece de relleno o el NIT no cuadra con su dígito, el sitio sigue como antes:
la política anterior, sin línea de datos al final y sin `/condiciones`. Tampoco se puede pagar en
línea. El resumen del admin dice qué variable falta, sin mostrar su valor. Con todo correcto, y
después de volver a desplegar, se publican juntos.

Para retirarlos, borrar `NOVI_LEGAL_EFFECTIVE_DATE` y volver a desplegar.

## Cambiar los textos

Están en `src/components/legal/`. Si cambia el sentido de las condiciones, subir `TERMS_REVISION`
en `seller.ts` y poner una fecha nueva. Cada pago guarda la versión aceptada en
`project_payment_attempts.terms_version`; el texto de cada versión queda en el historial de Git.

## Lo que se hace a mano

- Confirmar cada pedido y pago a más tardar al día siguiente, y dar un número de radicado a cada reclamo.
- Borrar solicitudes, fotos e invitados en los plazos de la política.
- Retirar el enlace de la invitación 6 meses después del evento.
- Devolver el dinero dentro de los 15 días calendario.
