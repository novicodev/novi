# Thumbnails de demos existentes (#233)

Este pase cubre las cuatro demos publicadas y marcadas `ready` en el catálogo. Cada imagen procede de la portada de la demo Astro saneada, capturada en Chromium a 800 × 1000 px con movimiento reducido. El recorte se centró en la portada y se exportó a WebP, calidad 82. No se usaron fotos ni proyectos históricos de clientes como fuente directa.

| Diseño | Archivo | Foco | Tamaño |
| --- | --- | --- | ---: |
| Jardín verde | `public/portfolio/jardin-encantado.webp` | Figura ficticia de espaldas, letras XV y jardín iluminado | 58 650 B |
| Moño rosa | `public/portfolio/vino-editorial.webp` | Moño de satén, rosas en acuarela y nombre central | 99 190 B |
| Azul lavanda | `public/portfolio/cielo-de-ensueno.webp` | Luna superior y letras centrales | 14 054 B |
| Rosa floral | `public/portfolio/rosa-ceremonial.webp` | Nombre central y flores en las esquinas | 14 508 B |

Todos miden 800 × 1000 px (4:5) y quedan bajo el límite adoptado para este pase de 100 KB por archivo. El catálogo usa el mismo asset en la familia y su variante principal. Los textos alternativos específicos están en `src/lib/portfolio/catalog.ts`.

La composición se revisó en la [hoja visual de cuatro diseños](qa/thumbnails-contact-sheet.webp) a ancho de tarjeta de 400 px. También se revisó el catálogo local renderizado a 390 y 1440 px: las cuatro imágenes cargaron después de entrar en viewport, no hubo recortes del foco y la primera fila contrastó claramente entre verde y vino. El contenedor de Next conserva `aspect-[4/5]` con `object-cover` tanto en móvil como en escritorio. Para regenerar una imagen, abrir `https://invitanovi.com/invitaciones/<slug>/demo` en Chromium con viewport 800 × 1000 y `prefers-reduced-motion: reduce`, esperar `document.fonts.ready`, capturar la primera sección de `main`, aplicar recorte centrado a 800 × 1000 y exportar WebP a calidad 82. Revisar el resultado visual y el peso antes de reemplazarlo.

Tierra editorial aún no tiene demo. Ritual dorado tiene una copia local, pero su revisión humana de propiedad intelectual y su ruta pública siguen pendientes. Las cinco variantes secundarias son acabados del catálogo, no demos independientes. Sus SVG provisionales permanecen hasta un trabajo posterior con fuentes aprobadas.

## Portadas de las N°12 a N°15

Hilo azul, Vitral, Jardín de papel y Dalia coral salen de su demo en Chrome a 800 × 1000 px, sin la barra de la demo, el botón «Quiero esta» ni el botón de música, y a WebP por debajo de 100 KB. En Dalia coral la portada se redujo al 84 % sobre su mismo fondo liso, porque el arco del catálogo cortaba el nombre.

## Vista en movimiento de las N°12 a N°15

El catálogo muestra estas cuatro con la portada completa y un recorrido de su demo. `public/portfolio/movimiento/<slug>.webp` es la portada a 960 × 1200 px y `<slug>.mp4` dura cinco segundos: H.264, 600 × 750 px, 24 cuadros por segundo, sin sonido, entre 200 y 700 KB. Salen de la demo en Chrome, con datos ficticios y sin la barra de la demo ni los botones. El video se descarga solo cuando la tarjeta está a la vista, y nunca si la persona pidió menos movimiento o ahorro de datos. Si cambia la portada de una de estas plantillas, hay que volver a grabar los dos archivos.

## Olivo (N°16)

La portada y el recorrido salen de su demo de la misma forma que los de las N°12 a N°15.

## Noche encantada (N°17)

La portada y el recorrido salen de su demo en Chrome a 480 × 690 px, y se recortan a 4:5 para que la fecha no quede sobre la torre del castillo. El video va de la calabaza a la carroza y al vestido azul.

## Azahar (N°18)

La portada y el recorrido salen de su demo en Chrome, a 480 × 600 px. El video va de los nombres a las figuras de su historia.

## Portada del sitio

El carrusel de `/` usa sus propios archivos en `public/portfolio/portada`, en la proporción del arco (3:5), para que no corte los nombres. `<slug>.webp` es la portada a 780 × 1300 px, por debajo de 200 KB. `<slug>.mp4` empieza en esa misma portada, recorre la demo durante seis segundos y no tiene sonido: H.264, 468 × 780 px, 24 cuadros por segundo, por debajo de 400 KB. Salen de la demo en Chrome a 390 × 650 px, sin la barra, los botones ni la música. En Dalia coral el nombre se redujo al 80 %, porque el arco lo cortaba. Qué diseños aparecen y en qué orden está en `src/lib/portfolio/landingDesigns.ts`. Si cambia la portada de uno, hay que volver a grabar los dos archivos.
