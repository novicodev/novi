# Revisión visual — Cielo de ensueño

Comparación temporal de la invitación fuente y la demo en viewports de 390 × 844 y 1440 × 900. La fuente se compiló desde una copia desechable en `/tmp`; no se reconstruyó ni escribió en el checkout histórico. Las capturas de la fuente no se incluyen porque contienen identidad y recursos de cliente.

## Resultado

- La demo conserva el orden y composición reconocibles: umbral a pantalla completa, luna y cielo profundo, apertura tipográfica, relato en dos columnas que colapsa en móvil, fecha/cuenta regresiva, cierre oscuro y pie editorial.
- El estilo mantiene el cielo violeta, el contraste noche/luz, los brillos y el ritmo tipográfico de la fuente.
- No hay desbordamiento horizontal a 390 ni a 1440 px; 4 secciones principales y 3 secciones reveladas quedan visibles tras recorrer la página.
- Con `prefers-reduced-motion: reduce`, el reveal se muestra completo y las animaciones quedan desactivadas.
- Assets locales cargados: `assets/cielo-hero.svg` bajo el prefijo de demo. La página y el SVG respondieron HTTP 200.
- Hosts de red observados: host local de la demo, `fonts.googleapis.com` y `fonts.gstatic.com` para las familias tipográficas documentadas. No se observaron otros hosts ni errores de página.
- El CTA apunta a `https://invitanovi.com/request?design=cielo-de-ensueno`; el segundo botón apunta a `https://invitanovi.com/invitaciones`.
- La sección de confirmación conserva una vista local de WhatsApp con mensaje ficticio y aviso explícito de que no se envía ningún mensaje.
- La ubicación se representa con un mapa ilustrado local; no hay iframe, enlace de mapas ni ubicación real.

## Diferencias intencionales

- Se reemplazó la ilustración de fondo de la fuente —con silueta de castillo no adecuada para esta demo— por una adaptación del vector original de Novi. Se conservan estrellas, neblina y líneas luminosas; la luna creciente CSS queda como foco único.
- Se aplicaron los datos ficticios de `alma-xv-v1` a portada, relato, fecha, ubicación, familia, metadata y pie.
- Se retiraron la ilustración de castillo, la música y su reproductor y el contacto real. La confirmación se conserva como momento local de muestra; el cierre mantiene los botones comerciales y el pie informativo sin enlace de regreso.

Las capturas de la demo en los dos viewports están junto a este informe. No se conservaron imágenes de la fuente.
