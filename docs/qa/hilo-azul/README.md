# Hilo azul

Plantilla de XV años, aún sin publicar en el catálogo. Emilio la eligió el 26 de diciembre de 2026 entre cinco prototipos con movimiento.

- **Idea:** la foto queda impresa en azul sobre tela, como un cianotipo, y un hilo rojo borda la invitación mientras se baja. El hilo sale de cada sección por donde entra en la siguiente.
- **Recorrido:** portada y nombre bordado → mensaje → bastidor con los días y una puntada por segundo → fecha y un reloj por momento → capilla con campana → mapa bordado → bus → ropa tendida → carretes → sobres o caja → indicaciones → el nombre del invitado bordado al responder.
- **Datos:** los mismos que ya produce el formulario de XV. Todo se dibuja con ellos, sin arte por clienta. Lo que no se respondió no aparece y la sección siguiente toma su lugar.
  - Regalos: sobres, o caja para las demás opciones. «No mencionar regalos» quita la sección.
  - Vestuario: la ropa cambia con el código y evita los colores reservados.
  - Colores: un carrete por color. Si escriben un color que no se reconoce, se muestra el texto tal cual.
- **Foto:** se vuelve azul al dibujarla, con cualquier foto, sin leer sus píxeles ni guardar otra copia. Sin foto salen helechos.
- **Sin librerías:** el movimiento es canvas 2D y scroll nativo, con avance suavizado. GSAP estaba previsto y no hizo falta: serían 46 KB más para lo mismo.
- **Si el movimiento no corre:** el servidor envía la página completa y legible. Se queda así sin JavaScript o en pantallas de menos de 480 px de alto. Con movimiento reducido, cada sección aparece ya bordada.
- **Memoria:** solo mantienen lienzo las secciones cercanas a la pantalla.
- **Celular:** los textos y botones caben con la barra del navegador visible; la tela, el hilo y las flores siguen hasta el borde cuando se esconde. Revisada dibujando cada sección en 360, 375, 390, 412 y 430 px, con pantallas de 553 a 932 px de alto.
- **Casos de revisión:** `/dev/hilo-azul`, `?fixture=abundante` y `?fixture=minima`. Abren en local y en la vista previa del PR, nunca en producción.
- **Demo:** `/invitaciones/hilo-azul/demo`, con datos ficticios y la confirmación inactiva. No está enlazada en el catálogo ni sale en buscadores.

Las fuentes (Playball, Gabriela, Young Serif y Alegreya Sans) llevan su licencia OFL al lado. `retrato-muestra.webp` es un recorte del arte ficticio de la demo Jardín encantado.

## Pendiente antes de venderla

- Verla en un celular real, sobre todo en un Android sencillo.
- Catálogo y activación del flujo simplificado, en otro PR.

![Recorrido en 390 px](recorrido-390.webp)
