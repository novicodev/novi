# Cuento de hadas

Diseño N°10 del catálogo, con demo propia en `/invitaciones/cuento-de-hadas/demo`.
Usa el flujo de guardar, revisar y publicar. En producción requiere la migración
`20261222234500_open_template_recipes.sql` **aplicada antes de desplegar este código**.

- **Idea:** el invitado entra al castillo y la tarde se vuelve noche. Una sola ilustración cuenta toda la historia: portada, lugar y cierre nocturno.
- **Recorrido:** entrada al castillo → página del libro → reloj que avanza hasta la hora confirmada → lugar → detalles ilustrados → el mismo castillo de noche con la confirmación.
- **Detalles:** cada respuesta se dibuja con arte vectorial propio de la plantilla. El vestido y el traje cambian con el código de vestuario, los colores reservados son mariposas de ese color, los regalos cambian según la modalidad (sobres que caen, caja, sobre sellado o mariposas) y el sello lleva la inicial de la quinceañera. El vestido es verde porque ese color no está entre los que el formulario permite reservar.
- **Datos:** los mismos que ya produce el onboarding de XV; no agrega campos.
- **Movimiento:** CSS ligado al scroll dentro de `@supports`. Sin soporte, o con movimiento reducido, la página queda completa y estática.
- **Casos de revisión:** `/dev/cuento-de-hadas` y `?fixture=abundante` (nombre largo, ceremonia, transporte, hora irregular).

La ilustración, `public/invitation-releases/cuento-de-hadas/v1/castillo.webp`, pertenece
a la plantilla (confirmado por Emilio el 22 de diciembre de 2026). Si cambia, se vuelven
a medir las coordenadas de `castleArtwork` en `manifest.ts`.

![Recorrido en 390 px](recorrido-390.webp)

## Detalles

![Detalles ilustrados en 390 px](detalles-390.webp)
