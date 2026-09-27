# Demo Novi — Jardín encantado · Bosque luminoso

Proyecto Astro independiente para `/invitaciones/jardin-encantado/demo`. La composición conserva el bosque verde y la luz cálida de la dirección aprobada sin reutilizar retratos, música, formularios ni datos del proyecto histórico `XV`.

## Dirección creativa

- **Tesis:** entrar a la celebración como quien cruza un arco de follaje hacia una luz cálida; la ilustración botánica abre la invitación y la tipografía deja que Alma y la fecha ocupen el primer plano.
- **Tono:** acogedor, natural y sereno, con una expectativa ceremonial discreta.
- **Ritmo:** umbral ilustrado de gran escala → carta familiar abierta → fecha aislada como pausa visual → datos prácticos reunidos sin mapa → cierre con regreso y elección del diseño.
- **Momentos firma:** arco de jardín en el hero; “16” como revelación tipográfica; filete botánico fino que enlaza la carta y los datos.
- **Evitar:** retrato, corona, hada, cuento de franquicia, mosaico de tarjetas repetidas, audio automático, interacción que prometa capacidades reales.

## Hechos de muestra

Los valores visibles se copiaron localmente desde `docs/portfolio/fixtures/alma-xv-v1.json`: Alma, Mis XV, 16 de octubre de 2027, 7:00 p. m., Jardines del Alba · Medellín y Familia Rivera. La narrativa es demostrativa; no añade datos biográficos ni ubicación navegable. El aviso **Demostración Novi · datos ficticios** queda visible.

## Assets y procedencia

- `public/assets/jardin-hero.svg` es una copia del arte vectorial original de Novi `public/portfolio/jardin-encantado.svg`, creado para el catálogo del portfolio en el cambio #218. No proviene del proyecto histórico ni representa a una persona.
- No se cargan fotos, video, audio, fuentes remotas, mapas, analytics, formularios, endpoints ni servicios externos.

## Rutas y desarrollo

Astro genera assets bajo `/invitaciones/jardin-encantado/demo/`. En un deployment independiente, `vercel.json` mapea ese prefijo a la salida estática y conserva la caché inmutable solo para assets con hash.

```bash
pnpm install
pnpm build
pnpm preview --host 127.0.0.1 --port 4321
```

En este repositorio, pnpm toma la política de scripts aprobada en la raíz. El deployment de Astro conserva esta carpeta como su Root Directory independiente.

- Canonical: `https://novi.com.co/invitaciones/jardin-encantado/demo`
- Volver al diseño: `/invitaciones/jardin-encantado`
- Elegir este diseño: `/request?design=jardin-encantado`

El proyecto original del cliente permanece fuera de esta copia y sin cambios.
