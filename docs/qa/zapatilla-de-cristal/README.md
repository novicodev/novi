# Zapatilla de cristal

Plantilla de XV años inspirada en el cuento de Cenicienta. Emilio pidió pasarla a Novi el 28 de diciembre de 2026, después de ver el prototipo completo y corregir el entorno, la joven, la nitidez y la jerarquía de los textos. Quería «una temática más mágica o de princesa», con un castillo de fondo y el vestido azul.

- **Idea:** una luz baja del cielo y lo que ilumina se transforma. Todo ocurre en un solo plano, hasta la medianoche.
- **Diseño propio:** parte del cuento de Perrault. El castillo, el vestido, la carroza, la zapatilla y la joven son nuestros. No usa personajes, nombres, logos ni escenas de ninguna película, y no conviene acercarla a una: la invitación se vende.
- **Recorrido:** calabaza junto al lago → carroza → vestido → la foto de la quinceañera → mensaje → el día escrito con luz → la torre del reloj, que llega a las doce → la carroza va al bus y a la capilla → la puerta del castillo → adentro, las fotos en sus marcos, las parejas que bailan, las sedas de los colores reservados, los regalos y las indicaciones → la zapatilla en la escalinata, donde se confirma.
- **Datos:** los del formulario de XV, transporte incluido. Lo que no se respondió no aparece y la cámara pasa a lo siguiente.
  - Foto: opcional. Sin ella, el nombre queda sobre el jardín, con la joven junto al lago.
  - Invitado: con gestión de invitados, la portada saluda a quien abre su enlace («Querida familia Pérez»). El enlace general no nombra a nadie.
  - Confirmación: WhatsApp o RSVP Novi, en el mismo lugar. Un sí suelta luz sobre la zapatilla. Con WhatsApp se ve primero esa animación y después se abre el chat; con Novi, cuando la respuesta queda guardada. Al volver se ve cómo terminó, sin repetirla.
  - Regalos: sobres que caen para «Lluvia de sobres»; paquetes para las demás opciones.
- **Galería (extra):** de 1 a 8 fotos, cada una en su marco; tocar una la muestra completa. **Canción (extra):** un reloj pequeño cuyas horas giran mientras suena.
- **Frases:** sin «tocar», «se abre» ni «¿Vienes?», que se pueden malinterpretar. Una prueba lo cuida.
- **Movimiento:** el motor del kit (`src/invitations/kit/scenes/`), con canvas 2D y sin librerías. Cada sección empieza en el cuadro exacto donde termina la anterior. Con movimiento reducido son cuadros quietos, uno debajo de otro.
- **Celular lento:** si durante 30 cuadros seguidos no llega a 14 por segundo, dibuja con menos puntos y con menos frecuencia. Un celular normal conserva toda la nitidez.
- **Celular acostado:** no hay altura para las escenas y queda la página sencilla, con todos los textos y botones.
- **Recursos:** modelados en Blender y repintados por código; ver `public/invitation-releases/zapatilla-de-cristal/v1/ASSETS.md`. Van en AVIF, con WebP para navegadores viejos. Un celular de pie baja solo el centro de los fondos anchos (`-c.avif`).
- **Casos de revisión:** `/dev/zapatilla-de-cristal`, `?caso=completo`, `?caso=minimo` y `?caso=largo`. Abren en local y en la vista previa del PR, nunca en producción.

## Peso

| Pantalla | Imágenes y fuentes del diseño |
| --- | --- |
| Celular | 1,2 MB |
| Computador | 1,5 MB |

El prototipo pesaba 2,3 MB. La meta de la skill es 600 KB, así que sigue en cerca del doble. Bajarla más se nota en la nitidez, que fue una corrección de Emilio. Las imágenes llegan en el orden en que se ven.

## A la venta

- **Nombre:** se construyó como «Hasta la medianoche». Emilio pidió otro nombre el 31 de diciembre de 2026, antes de venderla, y la clave cambió con él: ningún pedido usaba la anterior.
- **Catálogo:** N°17, en «Invitaciones en movimiento» de XV años, al precio de esa línea.
- **Demo:** `/invitaciones/zapatilla-de-cristal/demo`, con los datos ficticios de las demás demos de XV.
- **Pedidos:** está en `SIMPLE_PRODUCTION_DESIGN_IDS`: al terminar el formulario se arma el borrador, y se publica desde el pedido. `e2e/zapatilla-de-cristal-order.spec.ts` hace el recorrido completo.
- **Ventanas muy anchas:** cuando el ancho pasa de 1,9 veces el alto, como en un navegador a pantalla completa en un computador, el jardín continúa en espejo a los lados.

## Pendiente

- Verla en un celular real, sobre todo en un Android sencillo, y en Safari.
- Sobre animado: este diseño no lo muestra.

Recorrido del caso completo en Chrome, a 390 px:

![Recorrido en 390 px](recorrido-390.webp)

El enlace personal de una familia, de la portada a la respuesta guardada en Novi:

![Saludo y respuesta en 390 px](saludo-390.webp)
