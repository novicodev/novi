# Azahar

Segunda plantilla de bodas de Novi. Emilio pidió explorar otro diseño del estilo de Olivo, sobrio, y después más personalidad. De tres ideas eligió mezclar dos: la historia de la pareja tallada en la pared y dos ramas que se encuentran. Vio el prototipo completo y pidió pasarlo a Novi el 1 de enero de 2027.

- **Idea:** dos vidas que se van acercando. Una rama de azahar y una de jazmín bajan por la misma pared, una por cada uno, rodean lo que han vivido juntos y solo se cruzan cuando alguien dice que va.
- **Recorrido:** nombres tallados con la luz de la mañana → mensaje con la foto o las iniciales en un medallón → historia → sus figuras → fotos en marcos → el día → ceremonia en un nicho → recepción con luces que se prenden → vestuario y colores → regalos → para tener en cuenta → de noche, la confirmación: el nombre del invitado queda tallado y las ramas florecen.
- **Continuidad:** es una sola pared. La hora, las sombras y las ramas siguen de una sección a la otra (`wall/wall.ts`), y ninguna sección tapa a la anterior.
- **Datos:** los del formulario de bodas. Lo que no se respondió no aparece, y las ramas se acomodan a lo que queda.
  - Hora: se tallan las cifras y debajo va «p. m.». Si es otro día, lo dice: «p. m. del 12 de noviembre».
  - Confirmación: con WhatsApp la escena se ve primero y luego se abre el chat; al volver quedan «Enviar en WhatsApp» y «Cambiar mi respuesta». Con RSVP Novi va el formulario de siempre. Sin confirmación, las ramas florecen al llegar al final.
- **Movimiento:** el motor del kit (`kit/scenes`) y WebGL2, sin librerías. Un solo pintor talla cada sección en un mapa de relieve y la vuelve a alumbrar cuando cambia la hora o crece una rama. Si el celular no da, baja el detalle de la luz. Sin WebGL2 no se monta la escena y queda la página que se lee; si el sistema quita la tarjeta gráfica, se pide otra vez y se vuelve a tallar.

## Las figuras

- **Formulario:** dos preguntas opcionales después de «Su historia»: «¿Qué figuras cuentan su historia?», hasta tres de dieciséis y en su orden, y «Una frase sobre…» por cada una, de hasta 46 letras. Sin figuras, esa sección no aparece; sin frase, se ve solo la figura.
- **Solo las pide un diseño que las talla:** `STORY_FIGURE_DESIGN_IDS`. El formulario de Olivo no cambia.
- **Otra figura:** una línea en `src/lib/onboarding/storyFigures.ts`, su relieve `figure-<id>.webp` y su dibujo `formulario/<id>.webp`. Una prueba avisa si falta alguno.
- **Piezas nuevas del formulario:** el control `picture-choice`, con imágenes y un máximo, y la condición `includes`, para preguntar según una de varias opciones.

## Revisión

`/dev/azahar`, con `?caso=completo`, `?caso=minimo` y `?caso=largo`, y `&respuesta=novi` o `&respuesta=ninguna`. Abre en local y en la vista previa de un PR, nunca en producción. El formulario con sus figuras, solo en local: `/dev/azahar/formulario`.

Recorrido del caso completo en Chrome, a 390 px:

![Recorrido en 390 px](recorrido-390.webp)

Las figuras en el formulario:

![Escoger las figuras](formulario.webp)

## A la venta

- **Catálogo:** N°18, en «Invitaciones en movimiento» de Bodas, a $79.900. Emilio lo pidió el 1 de enero de 2027: «Véndela a $79.900».
- **Demo:** `/invitaciones/azahar/demo`, con `weddingDemo` (Elena y Tomás, ficticios), la misma boda de la demo de Olivo.
- **Pedidos:** está en `SIMPLE_PRODUCTION_DESIGN_IDS`. El recorrido de un pedido, con las figuras, está en `e2e/wedding-order.spec.ts`.

![Azahar en el catálogo, en computador y celular](catalogo.webp)

## Pendiente

- Verla en un celular real, sobre todo en un Android sencillo, y en Safari.
