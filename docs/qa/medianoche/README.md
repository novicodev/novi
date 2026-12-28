# El baile de medianoche · medianoche@1

En desarrollo, abrir [/dev/medianoche?caso=completo](http://localhost:3000/dev/medianoche?caso=completo). También admite normal, minimo y largo. La ruta está limitada al desarrollo y las previews de PR.

Las puertas de cristal giran con el desplazamiento. Aparecen el nombre y el palacio, seguidos del retrato y la dedicatoria. El reloj enmarca los días y marca los segundos. La fecha abre el recorrido por la capilla, el mapa ilustrativo, el bus y los preparativos. El palacio vuelve en la confirmación. Al reducir el movimiento se muestra el resultado de cada escena.

## Datos y recursos

- Receta XV, hora de Bogotá y respuestas opcionales del pedido. Si solo hay retrato se conserva su escena. Los destinos de los botones vienen del pedido. El mapa dibujado es decorativo.
- Ilustraciones originales y retrato ficticio generados con ImageGen para este diseño. La foto de muestra es exclusiva de la revisión. Bodoni Moda y Jost se distribuyen con sus licencias OFL.
- La música y la galería opcionales se leen desde el Kit. La ruta de diseño usa un retrato sintético y omite esos medios. Las pruebas de renderizado cubren los medios contratados. No admite el sobre animado.

## Comprobación

Ejecutar con el servidor de desarrollo en el puerto 3000.

```sh
node .agents/skills/crear-invitacion/scripts/revisar.mjs http://localhost:3000/dev/medianoche --ritmo --salida /tmp/revision-medianoche-final
```

[Recorrido móvil](recorrido-390.webp) · [Apertura y transiciones](ritmo-390.webp)

Se revisaron los cuatro casos ficticios, tamaños de móvil, tableta y escritorio, movimiento reducido, lectura sin JavaScript y enlaces de confirmación sin enviar mensajes. Quedan pendientes el teclado y la barra del navegador en un celular real, fotos horizontales y oscuras, reproducción de medios y un pedido completo con RSVP Novi y token real. Sin cambios de ventas ni publicación.
