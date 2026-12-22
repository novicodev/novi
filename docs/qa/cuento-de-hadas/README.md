# Cuento de hadas: propuesta de diseño

Registrada en `templates/registry.ts` y habilitada en el flujo de guardar, revisar y
publicar. **No está en el catálogo**, así que ningún pedido puede elegirla: falta su
ilustración propia en `public/invitation-releases/cuento-de-hadas/v1/castillo.webp`, y
`release.test.tsx` impide venderla sin ese archivo.

- **Idea:** el invitado entra al castillo y la tarde se vuelve noche. Una sola ilustración cuenta toda la historia: portada, lugar y cierre nocturno.
- **Recorrido:** entrada al castillo → página del libro → reloj que avanza hasta la hora confirmada → lugar → detalles ilustrados → el mismo castillo de noche con la confirmación.
- **Detalles:** cada respuesta se dibuja con arte vectorial propio de la plantilla. El vestido y el traje cambian con el código de vestuario, los colores reservados son mariposas de ese color, los regalos cambian según la modalidad (sobres que caen, caja, sobre sellado o mariposas) y el sello lleva la inicial de la quinceañera. El vestido es verde porque ese color no está entre los que el formulario permite reservar.
- **Datos:** los mismos que ya produce el onboarding de XV; no agrega campos.
- **Movimiento:** CSS ligado al scroll dentro de `@supports`. Sin soporte, o con movimiento reducido, la página queda completa y estática.
- **Casos de revisión:** `/dev/cuento-de-hadas` y `?fixture=abundante` (nombre largo, ceremonia, transporte, hora irregular).

`arte-provisional.webp` se hizo para una invitación vendida. Sirve para comparar
calidad, pero **debe reemplazarse por arte propio de la plantilla antes de venderla**.
Al cambiarlo solo se ajustan las coordenadas de `castleArtwork` en `manifest.ts`.

![Recorrido en 390 px](recorrido-390.webp)

## Detalles

![Detalles ilustrados en 390 px](detalles-390.webp)
