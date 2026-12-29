# Lo que se ve al compartir un enlace

`src/lib/shareMetadata.ts` arma el título, el texto y la imagen que WhatsApp, Facebook o iMessage muestran al pegar un enlace de Novi.

- **Invitación vendida (`/<slug>`):** el título es el del evento, el texto dice la fecha y el lugar, y la imagen es la de su plantilla. La imagen es igual para todas las clientas de ese diseño: nunca lleva su nombre, su foto ni su fecha. El enlace personal de un invitado (`?invitacion=`) muestra lo mismo, y su código no sale en ninguna etiqueta.
- **Diseño y demo (`/invitaciones/<slug>` y `/demo`):** la imagen presenta el diseño con datos ficticios.
- **Plantilla sin imagen propia:** usa `public/brand/compartir/invitaciones/novi.jpg`.

Las imágenes están en `public/brand/compartir`, son JPEG de 1200 × 630 px y pesan menos de 300 KB, para que WhatsApp las muestre en grande. Una prueba revisa que cada diseño del catálogo tenga la suya. Para una plantilla nueva: captura su portada en horizontal a ese tamaño, una vez con los datos de la demo (`disenos/<slug>.jpg`) y otra con «Mis XV» («Nos casamos» en bodas) en lugar del nombre, sin foto ni fecha (`invitaciones/<slug>.jpg`), y agrégala a `invitationPictures`.

WhatsApp guarda la vista de un enlace que ya se compartió: un cambio se nota en los envíos nuevos y puede tardar en verse.

Las demos de Jardín verde, Azul lavanda, Rosa floral y Cielo floral son proyectos aparte en `demos/`. Sus etiquetas ya apuntan a estas imágenes, y se ven cuando cada demo se vuelve a publicar a mano.

![Las 21 imágenes](qa/compartir-invitaciones/imagenes.webp)

(Las cuatro nuevas usan su portada real; las demás, el arco de la marca.)
