# ADR 0036: Cobro con Wompi por checkout web

- Estado: propuesto, 2026-12-30. Apagado hasta que el propietario ponga sus llaves.
- Amplía [ADR 0024](0024-base-addons-paid-private-onboarding.md): la activación deja de ser
  solo administrativa cuando un pago de Wompi cubre lo acordado.

## Contexto

Cada pago se registra a mano con comprobante y después se habilita el formulario.
`project_payments` ya distinguía pagos manuales y de pasarela, sin ninguna conectada.
El propietario eligió Wompi y opera solo.

## Decisión

- **Checkout web.** Novi firma y redirige; Wompi recibe tarjetas y claves. Se descartan la
  API directa, por el código y la responsabilidad que agrega, y el widget, porque ejecuta
  código ajeno en la página privada.
- **Wompi responde, no el aviso.** Un aviso o el regreso del navegador solo dicen qué
  transacción consultar. El estado y el valor se leen de su API con la llave privada.
- **El valor sale del pedido.** Se fija en la base al crear el intento. Si lo cobrado
  difiere, no cuenta como pago y espera a una persona.
- **Un solo enlace.** El token que paga es el que después da acceso al formulario. Reutiliza
  `activate_paid_onboarding`, así que el umbral, los extras y los permisos no cambian.
- **Activación automática acotada.** Solo con un pago de Wompi confirmado que cubra el
  umbral. Transferencias, excepciones y accesos anteriores siguen siendo del administrador.
- **Un ambiente, un juego de llaves.** Producción acepta solo llaves reales; lo demás, solo
  de prueba.

## Consecuencias

- El cliente puede pagar y llenar sus datos sin esperar al administrador.
- El token privado viaja a Wompi en la dirección de regreso. Se acepta porque ya procesa el
  pago; quien lo tenga puede ver el pedido y, después de pagado, el formulario.
- Las devoluciones hechas en Wompi se marcan a mano: no generan aviso.
- Los pagos de pasarela no se editan. Un error se corrige en Wompi y se refleja aquí.
