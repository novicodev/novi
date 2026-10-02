# Demo Novi — Vino editorial

Copia Astro independiente de una invitación histórica aprobada; el proyecto original permanece intacto y no se incluye su historial Git. Los hechos de muestra se copian de `docs/portfolio/fixtures/alma-xv-v1.json` (versión 1): Alma, Mis XV, 16 de octubre de 2027, 7:00 p. m., Jardines del Alba · Medellín, Familia Rivera y el aviso `Demostración Novi · datos ficticios`.

## Composición y saneamiento

Se conserva la secuencia reconocible de la fuente: portada de escala tipográfica amplia, bienvenida editorial, revelación de fecha con contador, dos paneles de detalles, gesto de sobre y cierre de invitación. La demo mantiene su independiente Astro y el ritmo de animación/revelado del original, con una dirección vino rosada, contraste marfil y acentos de oro rosa.

- La portada ahora usa `public/assets/vino-editorial-hero.webp`, una conversión local del hero floral de la invitación original `invitacion-maria-isabel-xv/public/images/maria-isabel-floral-hero-v1.png`. La fuente se conserva fuera de este repositorio y la demo no modifica el proyecto histórico.
- Se eliminaron el nombre, la fecha, los anfitriones, la ubicación detallada, el teléfono, enlaces e iframe de mapas, música y audio del proyecto fuente. La demo conserva una confirmación por WhatsApp como vista local ficticia, un mapa ilustrado sin enlace y los enlaces comerciales posteriores; no hay envío ni endpoints.
- Los textos narrativos se adaptaron para la demostración y no añaden datos de evento. El código de vestuario y el regalo se retiraron por no estar incluidos en el fixture.
- El cierre conserva el momento de confirmación y después ofrece el CTA comercial `/request?design=vino-editorial`; el enlace de familia vuelve a `/invitaciones/vino-editorial`.
- La miniatura de portfolio se genera a partir del hero renderizado, conservando la imagen floral original, el nombre y la fecha de la portada.
- Las fuentes DM Mono, DM Sans, Italianno y Playfair Display se cargan desde Google Fonts con respaldos del sistema. Sus familias usan SIL Open Font License 1.1: [DM Fonts](https://github.com/googlefonts/dm-fonts), [DM Mono](https://github.com/googlefonts/dm-mono), [Italianno](https://github.com/googlefonts/italianno) y [Playfair Display](https://github.com/clauseggers/Playfair-Display).

## Ruta y ejecución

- Base Astro: `/invitaciones/vino-editorial/demo`
- Canonical: `https://invitanovi.com/invitaciones/vino-editorial/demo`
- Proyecto Vercel independiente: `novi-demo-vino-editorial`, conectado a `novicodev/novi` con raíz `demos/vino-editorial`, Astro, `pnpm install --ignore-workspace`, `pnpm build` y salida `dist`.
- Deployment verificado: `https://novi-demo-vino-editorial.vercel.app/invitaciones/vino-editorial/demo` (Production, `READY`). La página y el asset hero prefijado respondieron HTTP 200.
- El origin `https://novi-demo-vino-editorial.vercel.app` quedó configurado como `NOVI_DEMO_VINO_EDITORIAL_ORIGIN` en Production y Preview del proyecto Vercel `novi`. La ruta canónica de Novi aún requiere un nuevo deployment de ese proyecto: el deployment de `invitanovi.com` que está activo respondió 404 para esta ruta.
- Instalar: `pnpm install --ignore-workspace`
- Construir: `pnpm build`
- Previsualizar: `pnpm preview --host 127.0.0.1 --port 4330`

La configuración `vercel.json` limita el rewrite al prefijo de esta demo. La revisión visual y de red se registra en [qa/visual-review.md](qa/visual-review.md).
