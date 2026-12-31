# Vitral

Plantilla de XV años, N°13 del catálogo. Emilio pidió llevarla a Novi el 27 de diciembre de 2026, después de ver el prototipo.

- **Idea:** todo está hecho de vidrio de color, plomo y sol. La foto es el centro de una ventana y la luz entra a cada sección mientras se baja.
- **Recorrido:** foto entre flores de vidrio y nombre cortado en vidrio → mensaje con la luz que cruza la pared → rosetón con los días y un vidrio más por segundo → fecha y un reloj por hora → campana con azucenas → mapa donde el plomo son las calles → bus → ventanal con las fotos → una ventana por prenda → discos de colores → sobre o caja que se arma por piezas → indicaciones en un cuadro de sol → el nombre del invitado en vidrio al responder.
- **Datos:** los mismos que ya produce el formulario de XV. Todo se dibuja con ellos, sin arte por clienta. Lo que no se respondió no aparece y la sección siguiente toma su lugar.
  - Regalos: sobre para «Lluvia de sobres» y transferencia, caja para las demás opciones. «No mencionar regalos» quita la sección.
  - Vestuario: la ropa cambia con el código y evita los colores reservados.
  - Colores: un disco por color, sin límite. Si escriben un color que no se reconoce, se muestra el texto tal cual.
- **Foto:** a color, con cualquier encuadre. Los vidrios de arriba toman tres colores de ella cuando el navegador deja leerla. Sin foto queda un cielo de vidrio.
- **Galería (extra):** un ventanal donde cada foto es un vidrio entre plomos; el sol lo cruza y las enciende una por una. Tocar una foto la abre completa, con flechas, gestos y teclado. De 1 a 8 fotos, verticales u horizontales; si una no carga queda su marco.
- **Canción (extra):** un rosetón que gira mientras suena. Solo suena cuando alguien la toca, se detiene al cambiar de aplicación y el botón cambia de esquina si taparía un texto.
- **Pared:** alterna noche y día. Las secciones opcionales toman el lado contrario de la anterior, así ninguna combinación se ve repetida.
- **Movimiento:** el motor del kit (`src/invitations/kit/scenes/`), con canvas 2D y sin librerías. Cada ventana se pinta una vez, cuando el navegador está libre, y el scroll solo mueve la luz.
- **Casos de revisión:** `/dev/vitral`, `?caso=completo`, `?caso=minimo` y `?caso=largo`. Abren en local y en la vista previa del PR, nunca en producción.
- **Demo:** `/invitaciones/vitral/demo`, con datos ficticios y la confirmación inactiva. Lleva el botón «Quiero esta» y puede salir en buscadores.

## Pendiente

- Verla en un celular real, sobre todo en un Android sencillo.
- Sobre animado: no se ofrece al configurar este diseño (`unavailableAddons` en el catálogo) y el servidor lo rechaza.
- Música y galería: antes de confirmar un pedido con esos extras, la base de datos necesita la migración `20261227210000_novi_music_and_gallery.sql`.

Recorrido del caso completo en Chrome, a 390 px y con la barra del navegador escondida:

![Recorrido en 390 px](recorrido-390.webp)
