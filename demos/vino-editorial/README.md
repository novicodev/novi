# Demo Novi — Vino editorial

Copia Astro independiente de una invitación histórica aprobada; el proyecto original permanece intacto y no se incluye su historial Git. Los hechos de muestra se copian de `docs/portfolio/fixtures/alma-xv-v1.json` (versión 1): Alma, Mis XV, 16 de octubre de 2027, 7:00 p. m., Jardines del Alba · Medellín, Familia Rivera y el aviso `Demostración Novi · datos ficticios`.

## Composición y saneamiento

Se conserva la secuencia reconocible de la fuente: portada de escala tipográfica amplia, bienvenida editorial, revelación de fecha con contador, dos paneles de detalles, gesto de sobre y cierre de invitación. La demo mantiene su independiente Astro y el ritmo de animación/revelado del original, con fondos vino profundos, contraste marfil y acentos de oro rosa.

- La imagen floral histórica se retiró porque la fuente no incluye evidencia de autoría o licencia. La portada ahora usa `public/assets/vino-editorial-hero.svg`, un marco geométrico vectorial original de Novi para esta demo. Procedencia y licencia: `Novi original`.
- Se eliminaron el nombre, la fecha, los anfitriones, la ubicación detallada, el teléfono, WhatsApp, enlaces e iframe de mapas, contactos de RSVP, música y audio del proyecto fuente. La confirmación por WhatsApp es una vista local sin envío; no hay mapas ni endpoints.
- Los textos narrativos se adaptaron para la demostración y no añaden datos de evento. El código de vestuario y el regalo se retiraron por no estar incluidos en el fixture.
- El cierre conserva el RSVP por WhatsApp y deja los enlaces comerciales para elegir el diseño y volver a su familia en una franja aparte.
- Las fuentes DM Mono, DM Sans, Italianno y Playfair Display se cargan desde Google Fonts con respaldos del sistema. Sus familias usan SIL Open Font License 1.1: [DM Fonts](https://github.com/googlefonts/dm-fonts), [DM Mono](https://github.com/googlefonts/dm-mono), [Italianno](https://github.com/googlefonts/italianno) y [Playfair Display](https://github.com/clauseggers/Playfair-Display).

## Ruta y ejecución

- Base Astro: `/invitaciones/vino-editorial/demo`
- Canonical: `https://invitanovi.com/invitaciones/vino-editorial/demo`
- Proyecto Vercel independiente: `novi-demo-vino-editorial`, conectado a `novicodev/novi` con raíz `demos/vino-editorial`, Astro, `pnpm install --ignore-workspace`, `pnpm build` y salida `dist`.
- Deployment verificado: `https://novi-demo-vino-editorial.vercel.app/invitaciones/vino-editorial/demo` (Production, `READY`). La página y el SVG prefijado respondieron HTTP 200.
- El origin `https://novi-demo-vino-editorial.vercel.app` quedó configurado como `NOVI_DEMO_VINO_EDITORIAL_ORIGIN` en Production y Preview del proyecto Vercel `novi`. La ruta canónica de Novi aún requiere un nuevo deployment de ese proyecto: el deployment de `invitanovi.com` que está activo respondió 404 para esta ruta.
- Instalar: `pnpm install --ignore-workspace`
- Construir: `pnpm build`
- Previsualizar: `pnpm preview --host 127.0.0.1 --port 4330`

La configuración `vercel.json` limita el rewrite al prefijo de esta demo. La revisión visual y de red se registra en [qa/visual-review.md](qa/visual-review.md).
