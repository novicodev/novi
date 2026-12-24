# Novi Cinematic U2 · Invitación XV completa

Una única experiencia, desde apertura hasta RSVP/cierre. Composición local en `src/invitations/templates/xv-cinematic/v1`; harness de revisión en `/dev/xv-cinematic-full`. Implementa U2 de [#356](https://github.com/novicodev/novi/issues/356), a partir del [estudio #353](https://github.com/novicodev/novi/pull/353) y el [plan #355](https://github.com/novicodev/novi/pull/355). No registra todavía una release ejecutable/comercial: integración de fuentes, grants y lifecycle corresponde a U3/U4.

## Abrir y recorrer

```bash
cd /home/emflocar/Data/worktrees/novi-cinematic-u2
pnpm install --frozen-lockfile
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-development-placeholder pnpm dev --port 3119
```

Abrir http://localhost:3119/dev/xv-cinematic-full. Scroll nativo en ambas direcciones; enlaces de navegación y salto directo a RSVP. «Pausar movimiento» pasa a composición estática. La ruta devuelve 404 fuera de desarrollo; no hay selección comercial ni bypass del runtime. El servidor antiguo en 3117 se conserva por petición previa.

Los datos de `fixtures.ts` son **ficticios**: Alma, fecha, familia, ceremonia/recepción, vestimenta y regalos. Las fotografías son una selección editorial de muestra; la modelo **no representa una clienta ni identifica a una quinceañera real**. No hay destinos de mapa, teléfono, token de invitado, submit ni confirmación exitosa. Las opciones RSVP se pueden seleccionar para revisar el diseño; no se envían ni guardan.

## Dirección de arte y partitura

Tesis: **Un capítulo que florece**. Retrato y naturaleza dialogan con una tipografía de gran escala, vino profundo, rosa apagado y papel cálido. El tono es íntimo, editorial y expectante; los datos prácticos descansan entre transformaciones. Se conserva el arco del estudio, pero se desarrolla una composición completa en lugar de importar la ruta experimental.

| Momento | Inicio → transformación → reposo | Móvil / estático |
| --- | --- | --- |
| 1 · Retrato entre pétalos | Arco, nombre revelado por máscara breve y luz tenue → el retrato cambia de encuadre mientras aparece el papel → frase de cierre de apertura | La fotografía ocupa una franja superior; la frase queda debajo. Sin JS/motion se conserva el encuadre y el nombre en una portada completa |
| Presentación | Pausa editorial asimétrica, mismo retrato en otra escala y mensaje de muestra | Lectura primero, retrato después; sin entrada fade-in |
| 2 · Fecha como cambio de plano | Iris detrás de la gran fecha → la ventana se desplaza y cierra como un obturador, mientras la tipografía cambia de posición → fecha sobre papel | La fecha textual nunca depende de la máscara. Countdown fuera del pasaje sticky, con cálculo del Kit |
| Encuentro | Dos momentos conectados por una línea que se dibuja según el recorrido | Secuencia vertical; horarios y lugares siempre legibles; mapas explícitamente pendientes |
| Detalles | Reposo: ilustración floral, texto y pequeñas muestras de color | Arte breve seguido de vestimenta y regalos; sin movimiento detrás de la lectura |
| 3 · Álbum desplegado | Fotografías superpuestas e inclinadas → se separan y alinean progresivamente → secuencia editorial abierta | Álbum vertical; las fotografías se enderezan durante el recorrido. Enlaces a originales sin JS; diálogo nativo al mejorar la interacción |
| RSVP / cierre | Tipografía expresiva y retorno de la flor → elección visual sin envío → firma y cierre | Objetivos estables, sin parallax detrás de opciones o mensajes |

La luz y los pétalos son secundarios, con ciclos lentos (12/9 s). Se detienen al salir del viewport, ocultar la pestaña, activar reduced motion o pausar. La revelación inicial del nombre dura 1,2 s y nunca bloquea la navegación. Después, el visitante controla el avance/reversión; no hay scroll secuestrado, suavizado, snap ni desplazamiento horizontal obligatorio.

Los tres momentos usan operaciones diferentes: expansión/reencuadre, obturador fotográfico y despliegue de álbum. La continuidad procede de compartir materiales y motivos; no de repetir el mismo efecto en cada bloque. Los componentes de lectura no se convierten en secuencias animadas.

## Tecnología y límites

CSS Modules, SVG floral propio, un hook local para tres escenas y la línea de celebración, con IntersectionObserver y un único requestAnimationFrame por evento; lecturas antes de escrituras, sin setState por scroll y con teardown de listeners/observer/frames. No hay engine, DSL o parámetros de escenas. GSAP/ScrollTrigger se evaluó para coordinar esos pasajes; aquí cada uno necesita un progreso acotado y propiedades locales. No aporta una reducción clara de estado/ramificaciones frente a esta implementación y añadiría una dependencia. No se instala GSAP ni Motion. Esta conclusión aplica a U2, no fija una decisión universal para Novi.

Se reutiliza `useCountdown` del Kit; el contador conserva una fecha textual y no anuncia cada minuto. Hero y Gallery del Kit no imponen la composición: el primero no corresponde a esta apertura, y el segundo no cubre completamente el foco modal. La galería local usa `dialog.showModal`, Escape, foco inicial, ciclo Tab y devolución al enlace. Ningún cambio al Kit ni a sus consumidores.

Base estática antes de hidratación. Reduced motion, control de pausa y alturas hasta 650 px usan flujo normal; paisaje estrecho reserva altura suficiente para la portada. Fotografías con dimensiones, carga prioritaria solo del retrato, imágenes posteriores lazy y fuente local OFL con preload. Tres WebP suman aproximadamente 604 KiB; presupuesto de esta muestra: ≤650 KiB de fotografía, sin JavaScript de animación añadido como dependencia. No se promete compatibilidad de release, RSVP real, mapas o publicación por tener esta vista.

## Recursos y permisos

Descargas del 19-11-2026 bajo [licencia Unsplash](https://unsplash.com/license), que permite descargar, modificar y usar las fotografías. Se sirven localmente; no hay hotlinks en el recorrido. La licencia de fotografía no convierte a la modelo en clienta ni implica respaldo comercial. No se utilizan fotografías de clientes o invitaciones históricas.

| Archivo | Fuente | Uso / tratamiento |
| --- | --- | --- |
| `portrait.webp` | [Fotografía de retrato](https://images.unsplash.com/photo-1524504388940-b1c1722653e1) | 1200×1800, calidad 82, WebP; apertura, presentación y álbum; saturación moderada, foco facial revisado |
| `iris.webp` | [Iris rosado](https://images.unsplash.com/photo-1525310072745-f49212b5ac6d) | 1600×2000, WebP; mismo recurso autorizado del estudio #353; fecha y álbum |
| `botanical.webp` | [Helechos](https://images.unsplash.com/photo-1497250681960-ef046c08a56e) | 800×1200, calidad 68, WebP; plano botánico del álbum; tratamiento sepia/desaturado |
| `Bloom.tsx` | SVG original para U2 | Iris de líneas propio, decorativo y excluido de accesibilidad; no requiere librerías ni assets externos |
| Cormorant Garamond | Archivo local existente y OFL en `public/invitation-releases/rosa-ceremonial/v1/fonts/` | Se referencia sin modificar ni copiar la fuente; Georgia como respaldo |

## Evidencia visual

Cada columna enlaza capturas de viewport real; los estados medios/finales permiten inspeccionar cambios de plano. Las fotografías más abajo en el álbum móvil aparecen en los estados medio y final. Los archivos del navegador no contienen respuestas ni datos de invitados.

| Sección | Móvil 390×900 | Escritorio 1440×900 |
| --- | --- | --- |
| Apertura | [Inicio](captures/390-opening.png) · [Medio](captures/390-opening-middle.png) · [Final](captures/390-opening-end.png) | [Inicio](captures/1440-opening.png) · [Medio](captures/1440-opening-middle.png) · [Final](captures/1440-opening-end.png) |
| Presentación | [Texto](captures/390-presentation.png) · [Retrato](captures/390-presentation-end.png) | [Composición](captures/1440-presentation.png) |
| Fecha | [Inicio](captures/390-date.png) · [Medio](captures/390-date-middle.png) · [Final](captures/390-date-end.png) | [Inicio](captures/1440-date.png) · [Medio](captures/1440-date-middle.png) · [Final](captures/1440-date-end.png) |
| Countdown | [Contador](captures/390-countdown.png) | [Contador](captures/1440-countdown.png) |
| Ceremonia y recepción | [Ceremonia](captures/390-celebration.png) · [Recepción](captures/390-celebration-end.png) | [Dos momentos](captures/1440-celebration.png) |
| Vestimenta y regalos | [Arte](captures/390-details.png) · [Detalles](captures/390-details-end.png) | [Composición](captures/1440-details.png) |
| Galería | [Inicio](captures/390-gallery.png) · [Medio](captures/390-gallery-middle.png) · [Final](captures/390-gallery-end.png) | [Inicio](captures/1440-gallery.png) · [Medio](captures/1440-gallery-middle.png) · [Final](captures/1440-gallery-end.png) |
| RSVP | [Respuesta visual](captures/390-rsvp.png) · [Selección sin envío](captures/390-rsvp-selected.png) | [Composición](captures/1440-rsvp.png) · [Selección sin envío](captures/1440-rsvp-selected.png) |
| Cierre | [Firma y pie](captures/390-closing.png) | [Firma y pie](captures/1440-closing.png) |

[Galería ampliada móvil](captures/390-gallery-dialog.png) · [Galería ampliada escritorio](captures/1440-gallery-dialog.png).

[Vídeo móvil del recorrido](mobile-tour.webm) · [Traza de escritorio](desktop-trace.zip) · [Resultados del navegador](browser-results.json) · [Sin fotos, modo estático y nombre largo](captures/390-static-media-failure-long-name.png).

Para abrir la traza localmente: `pnpm exec playwright show-trace docs/qa/cinematic-u2/desktop-trace.zip`. El vídeo muestra la navegación real automatizada por scroll nativo, incluyendo inversión del recorrido y comprobación del diálogo; no es una animación de producto reproducida automáticamente.

## Refinamientos de la revisión

- El título RSVP excedía el ancho del móvil: se redujo su escala conservando la jerarquía y el texto completo.
- El final de apertura tenía un corte brusco: ahora el papel aparece dentro de la misma composición antes de la presentación.
- La franja final cortaba la barbilla y un XV invadía el pie del retrato: se ampliaron el encuadre final y la separación del pie.
- Con un único botón, Tab podía salir del diálogo hacia la UI del navegador: se añadió un ciclo local y se verifica Escape/devolución de foco.
- La primera medición detectó un salto de imagen al hidratar: las cajas estática/animada tenían tamaños diferentes aunque la máscara pareciera igual. Se unificaron las cajas y se precargó la fuente; se volvió a medir sobre esa versión.

## Reproducir y alcance de la validación

```bash
pnpm lint
pnpm typecheck
pnpm test --maxWorkers=2
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55321 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-development-placeholder pnpm build
# Con el servidor dev en 3119:
node scripts/check-cinematic-u2.mjs
```

El script verifica 320/390/768/1440×900, scroll reversible, todas las secciones, estados intermedios, overflow, galería con teclado/foco/Escape, selección RSVP sin POST ni éxito ficticio, pausa, reduced motion y ausencia de errores JS. Incluye 320×568 y 844×390 en estático y galería sin sticky a 768/1440×700, lectura sin JS y estrés con fotos bloqueadas/nombre largo. SSR tiene regresiones de integridad del recorrido y de una fixture reducida.

Las métricas registran Chromium/Linux, localhost Next dev, sin throttling y con trazado activo en escritorio; incluyen coste de instrumentación. Intervalos rAF no equivalen a FPS pintados ni a fluidez de un móvil de gama media. No hay medición CWV en producción, Safari/iOS físico ni aprobación humana. WebKit conserva el bloqueo de bibliotecas del sistema detectado en el estudio anterior; no se declara validado. Se necesita revisión en dispositivos reales antes de esa afirmación.

Esta U2 no toca DB, RPC, grants, loaders, aprobación/publicación, onboarding o catálogo comercial. No aplica integración de Supabase ni E2E comerciales. Los servidores iniciados para verificaciones de build se detienen; el harness local puede mantenerse para revisión y se informa en el handoff. No se ejecutan migraciones ni se hace merge.

Rollback: retirar únicamente `xv-cinematic/v1`, la ruta `dev/xv-cinematic-full`, `public/experiments/xv-cinematic-v1`, el script y esta evidencia. No se revierte ningún template anterior ni el estudio de dos escenas.


Resultados locales: lint pasa con 13 advertencias previas fuera del cambio; typecheck pasa; suite completa `pnpm test --maxWorkers=2` pasa (215 archivos / 1.763 pruebas), incluyendo once regresiones SSR/formato de U2. Comprobaciones focalizadas SSR y navegador se repitieron tras los refinamientos.

En la medición final del navegador, CLS acumulado registrado es 0 en las cuatro anchuras. El intervalo rAF P95 fue ~16,7 ms a 320/390/768 y ~33,3 ms a 1440 con traza. Una comprobación adicional sin traza también alcanzó ~33,3 ms en escritorio, por lo que no se atribuye todo al trazado. Una comparación de apertura con promoción de máscara y sin blend no mejoró el P95; se descartó esa modificación y no se acumuló will-change innecesario. No se declara 60fps en escritorio ni fluidez acreditada en hardware móvil real; el coste de la máscara grande permanece como límite de rendimiento para evaluar con el vídeo y los perfiles de la siguiente fase.

Build de producción local: pasa. La comprobación HTTP de `/dev/xv-cinematic-full` en `next start --port 3120` devuelve 404, de acuerdo con el alcance del harness de U2. No hay despliegue de producción realizado por esta unidad.


## Correcciones de la revisión antes de U3

- **P1:** la portada es `cover`, independiente de `gallery`. Con `cover` ausente se renderiza una composición floral, no una fotografía elegida por posición. Se prueban 0/1/3 fotos, orden cambiado y portada null/undefined. Una galería vacía se omite junto con su enlace; el hook admite su ausencia.
- **P2:** `startsAt` + `timeZone` generan día/mes/año, fecha completa, hora y firma. Cada momento tiene su propio `startsAt`, incluida su fecha visible. Se retiraron `date` y los horarios parciales de la fixture. Una prueba usa un timestamp UTC que cae en el día anterior en Colombia, con ceremonia y recepción en días distintos. Se normalizan espacios de Intl para evitar diferencias de hidratación entre Node y Chrome.
- **P3:** IntersectionObserver mantiene los pasajes activos. Solo se miden los visibles y los que necesitan una última actualización al salir; no se reescriben valores idénticos. Inicio, cambios de tamaño/fuentes/visibilidad y navegación por anclas fuerzan una sincronización puntual. Se prueban saltos y regreso sin extremos obsoletos.

Comprobación reproducible: `node scripts/check-cinematic-review.mjs`. [Perfil DevTools y contadores](review-profile.json): en diez movimientos dentro del RSVP se pasó de 40 lecturas / 40 escrituras a 0 / 0. En la apertura se registran 10 lecturas y 10 escrituras, todas de ese pasaje. Las sumas Paint/Layout/UpdateLayoutTree de tres segundos por pasaje permiten comparar las escenas; no miden rasterización GPU, FPS físicos ni atribuyen todo el coste a una sola propiedad. La galería por transformaciones tiene mucho menos trabajo de pintura que las escenas de máscaras. No se añadió una biblioteca.

| Caso del harness (solo desarrollo) | Móvil | Escritorio |
| --- | --- | --- |
| `?fixture=no-cover` · sin portada ni galería | [Portada floral](captures/390-review-no-cover.png) | [Portada floral](captures/1440-review-no-cover.png) |
| `?fixture=single-photo` · portada independiente, una foto en galería | [Portada](captures/390-review-single-photo.png) | [Portada](captures/1440-review-single-photo.png) |
| `?fixture=alternate-date` · febrero 2028 | [Fecha](captures/390-review-alternate-date.png) | [Fecha](captures/1440-review-alternate-date.png) |

Son tres fixtures nombradas para revisión, sin ajustes persistidos ni entradas arbitrarias de evento. Se inspeccionaron ambas resoluciones. Los números grandes usan cifras alineadas para que un día como 19 no invada el mes; los meses largos ajustan su escala en móvil. Se regeneraron capturas, vídeo y traza de la composición completa después de los cambios.
