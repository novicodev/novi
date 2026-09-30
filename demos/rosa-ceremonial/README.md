# Demo Novi — Rosa ceremonial · Tul floral

Copia Astro independiente de la fuente aprobada en el issue #229. El proyecto histórico no se modificó ni se copió su historial Git. Los hechos ficticios se copiaron de `docs/portfolio/fixtures/alma-xv-v1.json` (versión 1): Alma, Mis XV, 16 de octubre de 2027, 7:00 p. m., Jardines del Alba · Medellín, Familia Rivera y el aviso `Demostración Novi · datos ficticios`.

## Composición y saneamiento

Se conservan el marco floral con tul translúcido, la luz crema, las flores asimétricas, la portada tipográfica, la bienvenida en dos columnas, la fecha con contador, la secuencia ceremonial, el bloque de lugar, el gesto de sobre y el cierre malva. No se introdujo una plantilla compartida ni Shared Runtime.

- La portada conserva la imagen de fondo ya utilizada en producción: `public/assets/rosa-hero.webp`. La thumbnail comercial se deriva de ese mismo hero para mantener continuidad visual.
- La fuente histórica contiene fecha, nombres, lugar, mapa, teléfono y WhatsApp reales. La copia usa solo el fixture ficticio, muestra un mapa ilustrado sin ubicación real y no contiene iframe, formulario, contacto real, enlace a mapas ni analítica. La confirmación permanece como una vista local de muestra sin envío.
- La secuencia conserva dos momentos ficticios y explícitos: ceremonia a las 6:00 p. m. y celebración de los XV a las 7:00 p. m. El bloque de regalos se convirtió en texto narrativo sin instrucción de obsequio.
- El cierre conserva el componente de confirmación para que pueda consultarse en la demo. Debajo quedan los botones `Elegir este diseño` y `Volver a invitaciones` hacia `/invitaciones`; el pie queda como cierre informativo, sin enlace de regreso.
- La thumbnail comercial se toma del hero vertical de esta demo, como en Cielo floral, para que la tarjeta muestre la composición real de la invitación.
- Las fuentes DM Mono, DM Sans, Italianno y Playfair Display se cargan desde Google Fonts con fuentes del sistema como respaldo. Sus familias tienen licencia SIL Open Font License 1.1: [DM Fonts](https://github.com/googlefonts/dm-fonts), [DM Mono](https://github.com/googlefonts/dm-mono), [Italianno](https://github.com/googlefonts/italianno) y [Playfair Display](https://github.com/clauseggers/Playfair-Display).

## Ruta y ejecución

- Base Astro: `/invitaciones/rosa-ceremonial/demo`
- Canonical: `https://invitanovi.com/invitaciones/rosa-ceremonial/demo`
- Demo en producción: `https://invitanovi.com/invitaciones/rosa-ceremonial/demo`
- Proyecto Vercel independiente: `novi-demo-rosa-ceremonial`, conectado al repositorio con raíz `demos/rosa-ceremonial`.
- Novi enruta la familia mediante la variable `NOVI_DEMO_ROSA_CEREMONIAL_ORIGIN`, configurada como origen público en Production y Preview.
- Instalar: `pnpm install --ignore-workspace`
- Construir: `pnpm build`
- Previsualizar: `pnpm preview --host 127.0.0.1 --port 4329`

`vercel.json` limita el rewrite al prefijo de esta demo. El proyecto Astro se despliega independientemente y Novi conserva la URL familiar mediante su origen operativo. La revisión visual y de red está en [qa/visual-review.md](qa/visual-review.md).
