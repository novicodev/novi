# Olivo

Primera plantilla de bodas de Novi. Emilio pidió pasarla el 28 de diciembre de 2026, después de ver el prototipo completo. Quería empezar por una boda sobria, con la invitación de boda que ya existía como referencia y un poco de dinamismo.

- **Idea:** pasas las hojas de la papelería de la boda a la luz de una ventana. El papel está quieto; lo que se mueve es la luz.
- **Recorrido:** nombres en tinta y ramas de olivo → mensaje con la foto o las iniciales en una corona → historia con una banca grabada → el día en oro y la cuenta regresiva → ceremonia (capilla si es religiosa, arco si es civil) → recepción → fotos sobre la mesa → vestuario y una cinta de seda por color reservado → regalos → para tener en cuenta → la confirmación, que se guarda en su sobre y se sella.
- **Datos:** los del formulario de bodas (PR 436). Lo que no se respondió no aparece y la hoja siguiente toma su lugar.
  - Nombres: `couple()` separa «Elena y Tomás». Si no está claro dónde termina uno, se escribe todo junto y no se adivina.
  - Regalos: sobres que caen para «Lluvia de sobres»; paquetes para las demás opciones. Con lista de regalos aparece el botón «Ver la lista».
  - Niños: «Los niños también están invitados» o «Esta vez celebramos sin niños». Sin respuesta no dice nada.
  - Confirmación: abre WhatsApp y el sobre recuerda que falta enviar el mensaje. «Cambiar mi respuesta» vuelve atrás. Con RSVP Novi va el formulario de siempre en la tarjeta.
- **Textos largos:** una respuesta que no cabe en la pantalla se lee mientras su hoja sigue subiendo. Esas hojas llevan `data-long` y `revisar.mjs` solo pide que se vea el final.
- **Foto:** opcional, en la hoja del mensaje. **Galería (extra):** de 1 a 8 fotos impresas; tocar una la muestra completa. **Canción (extra):** un sello que gira mientras suena.
- **Movimiento:** el motor del kit (`src/invitations/kit/scenes/`), con canvas 2D y sin librerías. Cada hoja sube sobre la anterior. Lo que está sobre el papel se dibuja solo mientras cambia, y la luz es otro lienzo pequeño encima. Con movimiento reducido son hojas quietas, una debajo de otra.
- **Para otra boda:** `templates/weddingRecipe` (compilar y validar), `kit/scenes/wedding.ts` (datos, orden y enlaces) y `kit/scenes/weddingSamples.ts` (casos) sirven para el próximo diseño.
- **Casos de revisión:** `/dev/olivo`, `?caso=completo`, `?caso=minimo` y `?caso=largo`. Abren en local y en la vista previa del PR, nunca en producción.

## A la venta

- **Catálogo:** N°16, en «Invitaciones en movimiento» de Bodas. Emilio pidió añadirla el 28 de diciembre de 2026.
- **Demo:** `/invitaciones/olivo/demo`, con `weddingDemo` (Elena y Tomás, ficticios) y fotos de muestra hechas en Blender.
- **Pedidos:** está en `SIMPLE_PRODUCTION_DESIGN_IDS`: al terminar el formulario se arma el borrador, y se publica desde el pedido.

![Olivo en el catálogo, en computador y celular](catalogo.webp)

## Pendiente

- Verla en un celular real, sobre todo en un Android sencillo, y en Safari.
- Música y galería: antes de confirmar un pedido con esos extras, la base de datos necesita la migración `20261227210000_novi_music_and_gallery.sql`.
- Sobre animado y transporte: este diseño no los muestra.

Recorrido del caso completo en Chrome, a 390 px y con la barra del navegador escondida:

![Recorrido en 390 px](recorrido-390.webp)
