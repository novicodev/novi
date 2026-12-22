# Cuento de hadas: propuesta de diseño

Solo diseño. La plantilla no está en `templates/registry.ts` ni en el catálogo, y su
única ruta (`/dev/cuento-de-hadas`) responde 404 fuera de desarrollo.

- **Idea:** el invitado entra al castillo y la tarde se vuelve noche. Una sola ilustración cuenta toda la historia: portada, ventanas interiores y cierre nocturno.
- **Recorrido:** entrada al castillo → página del libro → reloj que avanza hasta la hora confirmada → lugar → detalles en ventanas → el mismo castillo de noche con la confirmación.
- **Datos:** los mismos que ya produce el onboarding de XV; no agrega campos.
- **Movimiento:** CSS ligado al scroll dentro de `@supports`. Sin soporte, o con movimiento reducido, la página queda completa y estática.
- **Casos de revisión:** `/dev/cuento-de-hadas` y `?fixture=abundante` (nombre largo, ceremonia, transporte, hora irregular).

`arte-provisional.webp` se hizo para una invitación vendida. Sirve para comparar
calidad, pero **debe reemplazarse por arte propio de la plantilla antes de venderla**.
Al cambiarlo solo se ajustan las coordenadas de `StoryArtwork`.

![Recorrido en 390 px](recorrido-390.webp)
