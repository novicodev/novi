# Jardín de papel

Plantilla de XV años, N°14 del catálogo. Emilio pidió llevarla a Novi el 27 de diciembre de 2026, después de ver el prototipo.

- **Idea:** la invitación es un jardín de papel recortado y se recorre hacia adentro. Se entra por las letras XV, que son ventanas, y cada sección es un claro donde la cámara se detiene.
- **Recorrido:** XV y nombre → foto en un arco de papel → mensaje → rosetones que se despliegan con los días, horas, minutos y segundos → calendario del mes con una flor en el día → capilla → pueblo desplegable con el camino a la fiesta → bus → fotos colgadas de cuerdas → ropa de papel colgada → una flor por color reservado → carta que se dobla en sobre, o caja con moño → indicaciones → una flor con el nombre del invitado al responder.
- **Datos:** los mismos que ya produce el formulario de XV. Todo se dibuja con ellos, sin arte por clienta. Lo que no se respondió no aparece y el camino sigue a la sección siguiente.
  - Regalos: carta y sobre para «Lluvia de sobres» y transferencia, caja para las demás opciones. «No mencionar regalos» quita la sección.
  - Vestuario: la ropa cambia con el código y evita los colores reservados.
  - Colores: una flor por color, sin límite. Si escriben un color que no se reconoce, se muestra el texto tal cual.
- **Foto:** opcional, con cualquier encuadre. Es una parada propia después de la portada; sin foto, el camino pasa directo al mensaje.
- **Galería (extra):** cada foto va en un marco de papel de otro corte y otro color, colgado de una cuerda. Llegan de espaldas, giran y se quedan quietas. Tocar una foto la abre completa, con flechas, gestos y teclado. De 1 a 8 fotos, verticales u horizontales; si una no carga queda su marco.
- **Canción (extra):** una flor de papel que gira mientras suena. Solo suena cuando alguien la toca, se detiene al cambiar de aplicación y el botón cambia de esquina si taparía un texto.
- **Movimiento:** el motor del kit (`src/invitations/kit/scenes/`), con canvas 2D y sin librerías. Las secciones se solapan (`--overlap`) para que la cámara no se corte entre una y otra. `data-rest` marca dónde está completa cada sección y `revisar.mjs` lo usa. Mientras la cámara se mueve solo se agrandan imágenes ya recortadas.
- **Casos de revisión:** `/dev/jardin-de-papel`, `?caso=completo`, `?caso=minimo` y `?caso=largo`. Abren en local y en la vista previa del PR, nunca en producción.
- **Demo:** `/invitaciones/jardin-de-papel/demo`, con datos ficticios y la confirmación inactiva. Lleva el botón «Quiero esta» y puede salir en buscadores.

## Pendiente

- Verla en un celular real, sobre todo en un Android sencillo: es la más pesada de las nuevas.
- Sobre animado: no se ofrece al configurar este diseño (`unavailableAddons` en el catálogo) y el servidor lo rechaza.
- Música y galería: antes de confirmar un pedido con esos extras, la base de datos necesita la migración `20261227210000_novi_music_and_gallery.sql`.

Recorrido del caso completo en Chrome, a 390 px y con la barra del navegador escondida:

![Recorrido en 390 px](recorrido-390.webp)
