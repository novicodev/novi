# Demo Novi — Rosa ceremonial · Tul floral

Copia Astro independiente de la fuente aprobada en el issue #229. El proyecto histórico no se modificó ni se copió su historial Git. Los hechos ficticios se copiaron de `docs/portfolio/fixtures/alma-xv-v1.json` (versión 1): Alma, Mis XV, 16 de octubre de 2027, 7:00 p. m., Jardines del Alba · Medellín, Familia Rivera y el aviso `Demostración Novi · datos ficticios`.

## Composición y saneamiento

Se conservan el marco floral con tul translúcido, la luz crema, las flores asimétricas, la portada tipográfica, la bienvenida en dos columnas, la fecha con contador, la secuencia ceremonial, el bloque de lugar, el gesto de sobre y el cierre malva. No se introdujo una plantilla compartida ni Shared Runtime.

- La imagen histórica de portada se sustituyó por `public/assets/tul-floral.svg`, arte vectorial original de Novi creado para esta demo. No contiene fotografía, identidad ni medios de terceros. Su licencia y procedencia son `Novi original`.
- La fuente histórica contiene fecha, nombres, lugar, mapa, teléfono y WhatsApp reales. La copia usa solo el fixture ficticio y no contiene iframe, formulario, contacto real, enlace a mapas ni analítica. El RSVP es una vista local de WhatsApp sin envío.
- El primer momento de la secuencia se convirtió en una llegada narrativa sin hora inventada; el segundo conserva únicamente las 7:00 p. m. aprobadas. El bloque de regalos se convirtió en texto narrativo sin instrucción de obsequio.
- El cierre conserva el RSVP por WhatsApp como muestra local. Debajo quedan separados los enlaces comerciales para elegir el diseño y volver a su familia.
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
