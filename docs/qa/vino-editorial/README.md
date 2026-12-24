# N°02 · Moño rosa

Astro local a la izquierda y React local a la derecha, en Chrome con movimiento reducido, 900 px de alto y desplazamiento completo antes de capturar.

| Ancho | Portadas | Páginas completas |
| --- | --- | --- |
| 390 | [Comparar](portada390.png) | [Astro](antes390.png) · [React](despues390.png) |
| 1440 | [Comparar](portada1440.png) | [Astro](antes1440.png) · [React](despues1440.png) |
| Otros | | [320](despues320.png) · [768](despues768.png) |

La demo usa Alma XV con vestuario y regalos ilustrativos y confirmación simulada. En desarrollo, abrir `/dev/vino-editorial?fixture=abundante` o `?fixture=minimo`. El retrato usa el arte vertical de prueba. Se revisaron teclado, lectura sin JavaScript y red sin Google Fonts.

Playfair Display [normal y cursiva](https://github.com/google/fonts/tree/main/ofl/playfairdisplay) y [DM Sans](https://github.com/google/fonts/tree/main/ofl/dmsans) son variables. [OFL de DM Sans](../../../public/invitation-releases/vino-editorial/v1/fonts/dmsans-OFL.txt). Emilio debe confirmar el permiso comercial de la ilustración.

## Revisión de portada y ritmo

[Cuatro nombres a 390 px](nombres390.png) · [Nombre largo a 1440 × 844](abundante1440.png)

En `/dev/vino-editorial`, usar `?fixture=Sofía`, `Isabella`, `Valentina` o `María José`. A 390 px se midieron 133, 118, 97 y 88 px respectivamente. A 320, 390, 768 y 1440 px se comprobó también la composición sin JavaScript. Con movimiento normal se activaron seis entradas al recorrer el caso abundante.

Para revisar las filas de lugar, transporte y vestuario, comparar la demo con `?fixture=abundante`, `?fixture=transporte` y `?fixture=minimo`.
