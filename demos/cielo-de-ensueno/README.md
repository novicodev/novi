# Demo Novi — Cielo de ensueño · Luna violeta

Copia Astro independiente basada en la composición aprobada de la invitación histórica. No se modificó el proyecto fuente ni se copió su historial Git.

## Dirección conservada

Mantiene el orden y ritmo de la fuente: umbral nocturno de pantalla completa, luna creciente, estrellas animadas, título tipográfico, relato editorial, fecha con cuenta regresiva y cierre oscuro. La dirección completa es **Luna violeta**. Noche estrellada y Azul etéreo son variantes secundarias del catálogo, no se mezclan en esta demo.

## Saneamiento y diferencias intencionales

- Los datos visibles se copiaron localmente de `docs/portfolio/fixtures/alma-xv-v1.json`: Alma, Mis XV, 16 de octubre de 2027, 7:00 p. m., Jardines del Alba · Medellín, Familia Rivera y el aviso de muestra.
- Se retiraron los nombres, la familia, la fecha y los enlaces reales; la música asociada a una franquicia; el control de reproducción y los contactos reales de confirmación de asistencia.
- Se retiró el fondo heredado porque su procedencia comercial no estaba documentada. En el mismo lugar compositivo se usa `public/assets/cielo-hero.svg`, una adaptación del arte vectorial original de Novi `public/portfolio/cielo-de-ensueno.svg`: conserva estrellas, neblina y líneas de luz, y deja una sola luna creciente CSS en la portada (Novi original; sin contenido de cliente ni licencia de terceros).
- El cierre muestra la confirmación por WhatsApp como vista local sin envío. Después de la invitación aparecen, separados, los botones `Elegir este diseño` y `Volver a invitaciones`; el pie queda como cierre informativo, sin enlace adicional.
- La fuente conserva la carga tipográfica de Cormorant Garamond, DM Mono, DM Sans e Italianno desde Google Fonts; las familias del sistema siguen como respaldo.

## Ruta y desarrollo

Astro genera la página y recursos debajo de `/invitaciones/cielo-de-ensueno/demo/`.

- Instalar: `pnpm install --ignore-workspace`
- Revisar y construir: `pnpm build`
- Previsualizar: `pnpm preview --host 127.0.0.1 --port 4321`
- Canonical: `https://invitanovi.com/invitaciones/cielo-de-ensueno/demo`
- Volver a invitaciones: `/invitaciones`
- Elegir el diseño: `/request?design=cielo-de-ensueno`

No hay envío de confirmaciones de asistencia, música, mapas interactivos, analítica, endpoints, credenciales ni integraciones con servicios. La carpeta es un proyecto Astro independiente; `vercel.json` limita el rewrite al prefijo de esta demo.

### Procedencia de tipografías

Las cuatro familias conservadas se publican bajo SIL Open Font License 1.1 en sus repositorios de origen: [Cormorant](https://github.com/CatharsisFonts/Cormorant), [DM Fonts](https://github.com/googlefonts/dm-fonts), [DM Mono](https://github.com/googlefonts/dm-mono) e [Italianno](https://github.com/googlefonts/italianno). Se cargan desde Google Fonts para conservar el diseño de la fuente.
