# Dalia coral

Plantilla de XV años, N°15 del catálogo. Emilio pidió llevarla a Novi el 27 de diciembre de 2026, a partir del prototipo de la flor gigante.

- **Idea:** una sola flor coral, muy grande, acompaña toda la invitación. Crece, gira y cambia de lugar mientras se baja, y el color de la página sube detrás como una ola.
- **Recorrido:** flor y nombre grande → foto cortada como un pétalo → mensaje → cuenta regresiva con un pétalo que cae cada segundo y se queda en el montón → fecha y un reloj de doce pétalos por hora → capilla con la flor en su ventana → mapa en las venas de un pétalo → bus entre colinas → fotos de lado a lado, que suben una sobre otra con el borde de un pétalo → ropa en un riel dorado → la misma flor en cada color reservado → lluvia de pétalos y sobres, o caja con la flor de moño → indicaciones → la flor crece cuando el invitado confirma y su nombre toma el lugar de la pregunta.
- **Palabras:** en Colombia algunas frases sobre flores tienen doble sentido, y la invitación es de una quinceañera. Los textos fijos no hablan de la flor, y una prueba lo revisa. La portada muestra la flor ya formada y no el inicio de la animación del prototipo.
- **Datos:** los mismos que ya produce el formulario de XV. Todo se dibuja con ellos, sin arte por clienta. Lo que no se respondió no aparece y la sección siguiente toma su lugar.
  - Regalos: lluvia de pétalos y sobres para «Lluvia de sobres», un sobre para transferencia y caja para las demás opciones. «No mencionar regalos» quita la sección.
  - Vestuario: la ropa cambia con el código y evita los colores reservados.
  - Colores: una flor por color, sin límite. Si escriben un color que no se reconoce, se muestra el texto tal cual.
- **Foto:** opcional, con cualquier encuadre. Es una parada propia después de la portada; sin foto, se pasa directo al mensaje.
- **Galería (extra):** fotos de lado a lado, una a la vez; la siguiente sube con el mismo borde de pétalo con que la página cambia de color. La sección dura más cuantas más fotos hay. Tocar una foto la abre completa, con flechas, gestos y teclado. De 1 a 8 fotos, verticales u horizontales; si una no carga queda su marco.
- **Canción (extra):** la flor de la invitación, pequeña, que gira mientras suena. Solo suena cuando alguien la toca, se detiene al cambiar de aplicación y el botón cambia de esquina si taparía un texto.
- **Movimiento:** el motor del kit (`src/invitations/kit/scenes/`), con canvas 2D y sin librerías. La flor son quince imágenes que se cruzan (430 KB) y se piden una sola vez, primero las de la portada. Las secciones se solapan (`--overlap`) para que la flor pase de una a otra sin corte, y `data-rest` marca dónde está completa cada una.
- **Casos de revisión:** `/dev/dalia-coral`, `?caso=completo`, `?caso=minimo` y `?caso=largo`. Abren en local y en la vista previa del PR, nunca en producción.
- **Demo:** `/invitaciones/dalia-coral/demo`, con datos ficticios y la confirmación inactiva. Lleva el botón «Quiero esta» y puede salir en buscadores.

## Pendiente

- Verla en un celular real, sobre todo en un Android sencillo.
- Sobre animado: no se ofrece al configurar este diseño (`unavailableAddons` en el catálogo) y el servidor lo rechaza.
- Música y galería: antes de confirmar un pedido con esos extras, la base de datos necesita la migración `20261227210000_novi_music_and_gallery.sql`.

Recorrido del caso completo en Chrome, a 390 px y con la barra del navegador escondida:

![Recorrido en 390 px](recorrido-390.webp)
