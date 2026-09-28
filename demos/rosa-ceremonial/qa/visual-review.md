# QA visual y de saneamiento — Rosa ceremonial

Comparación local en Chromium del build histórico existente (solo lectura) y del build de la demo a 390 × 900 y 1440 × 900, con movimiento reducido. Las capturas del proyecto histórico se guardaron solo en `/tmp`; no forman parte de esta copia. Evidencia de la demo: [390px.png](390px.png) y [1440px.png](1440px.png).

## Diferencias intencionales frente a la fuente

| Área | Fuente | Demo |
| --- | --- | --- |
| Portada | Imagen histórica decorativa con identidad del cliente | SVG Novi original: tul translúcido y flores asimétricas; nombre ficticio Alma |
| Fecha y secuencia | Dos momentos con horas y lugar reales | Fecha y hora del fixture; primer momento narrativo sin hora inventada |
| Lugar | Mapa embebido y enlace de navegación | Jardines del Alba · Medellín, representación estática |
| Sobre | Instrucción concreta de regalo | Mensaje narrativo sin preferencia de regalo |
| Cierre | WhatsApp y teléfono reales | CTA comercial y enlace de regreso |

El orden de las siete secciones, el ancho editorial, la combinación serif/manuscrita/mono, el ritmo vertical, los tonos crema/rosa/malva y el reveal se conservaron. La nueva ilustración tiene menos detalle fotográfico que el recurso histórico, pero mantiene su marco de tul y florales reconocibles. En escritorio se corrigió el contador heredado que se recortaba al sobresalir del ancho disponible.

## Verificación local

- `pnpm build`: `astro check` con 0 errores, 0 warnings, 0 hints; build estático correcto.
- 390 y 1440 px: sin overflow horizontal y con todas las secciones visibles bajo `prefers-reduced-motion: reduce`.
- Enlaces presentes: ancla de bienvenida, `/request?design=rosa-ceremonial` y `/invitaciones/rosa-ceremonial`. No hay formularios, mapa, teléfono ni confirmación de asistencia.
- Network en ambas medidas: solo GET al HTML, CSS y SVG locales, y a `fonts.googleapis.com`/`fonts.gstatic.com` para tipografías licenciadas. Ningún POST, Supabase, analítica, API, mapa o medio histórico.
- Escaneo de `src/` y `public/`: sin coincidencias para nombres, año, lugar, teléfono/enlaces e imagen histórica identificados en la fuente.
- Teclado: tres pulsaciones `Tab` recorren bienvenida, CTA y regreso en ese orden; cada enlace presenta contorno sólido. No hay formularios ni iframe. Canonical y aviso ficticio aparecen una vez.

## Producción

- `https://invitanovi.com/invitaciones/rosa-ceremonial/demo`: GET 200 (`text/html`).
- `https://invitanovi.com/invitaciones/rosa-ceremonial/demo/assets/tul-floral.svg`: GET 200 (`image/svg+xml`).
- El proyecto independiente `novi-demo-rosa-ceremonial` quedó conectado al repositorio con raíz `demos/rosa-ceremonial`. La variable de origen se configuró en Production y Preview, y el proyecto Novi se reconstruyó para activar el rewrite.
