# Cómo se arma el prototipo

`empezar.mjs` crea `prototipos/<slug>/`, que git ignora:

| Archivo | Qué hace | ¿Se cambia? |
| --- | --- | --- |
| `direccion.md` | La premisa, el recorrido y el papel de cada dato | Sí, primero |
| `scenes.ts` | El diseño: reúne las escenas. Si crece, repártelo en carpetas propias (`mundo/recorrido.ts`) e impórtalas con ruta relativa: pasan completas a la plantilla. Solo `.ts`, sin JSX, `enum` ni propiedades declaradas en el constructor, y nombrando el archivo (`./mundo/recorrido`), no la carpeta. De fuera, solo `@/invitations/kit/` | Sí, casi todo el trabajo |
| `copy.ts` | Los textos por sección y por clave, los de la confirmación y el orden de las secciones | Sí, en la voz del diseño |
| `Invitation.module.css` | Letra, color y la página sencilla | Sí. Conserva `--paper`, `--ink` y `--accent` como `#rrggbb` |
| `assets/` | `foto.webp` de muestra, `fonts/` y texturas | Sí. Se piden como `/invitation-releases/<slug>/v1/…` |

Lo que es igual en todas vive en `src/invitations/kit/scenes/`, y lo usan el prototipo y la plantilla:

| Pieza | Qué hace |
| --- | --- |
| `stage.ts` | El motor: sostiene cada sección, le dice por dónde vas bajando y cuida la barra del navegador, la memoria y el movimiento reducido |
| `facts.ts` | Lee el pedido y decide qué secciones hay |
| `samples.ts` | Los cuatro casos inventados: normal, completo, minimo, largo. Las fotos y la canción de muestra están en `public/invitation-releases/xv-muestras/` |
| `../gallery/` | Los botones de las fotos y el visor que las muestra completas. En la escena: `placePhotos`, `drawCover` y `rowsOf` |
| `../music/InvitationMusic.tsx` | El botón de la canción. Solo se ve en Novi, no en el prototipo |

Un prototipo no las cambia. Si al motor le falta algo que serviría a otros diseños, proponlo y hazlo en su propio PR: afecta a todas las invitaciones que ya lo usan. Si solo sirve a este, dibújalo en su escena.

## Una escena

Primero existe la página sencilla, con todos los textos y botones reales. La escena los acomoda y dibuja alrededor. Así la invitación se lee sin movimiento y con lector de pantalla.

```ts
const gifts: Scene = {
  screens: 2,                       // pantallas de scroll que se sostiene; 1 no se sostiene
  mount({ facts, W, H, full, canvas, text, style, fit }) {
    const c = canvas();             // detrás de los textos; canvas(true) va delante
    style(text("title"), { position: "absolute", top: `${H * 0.1}px` });
    fit(text("text"), { width: W * 0.8, height: H * 0.3, max: 22 });
    return {
      advance(p) { /* dibuja la escena en el punto p, de 0 a 1 */ },
      tick(left) { /* cada segundo: left.days, left.hours, left.minutes, left.seconds */ },
      reply({ name, coming }) { /* alguien confirmó */ },
    };
  },
};
```

- `H` es la altura con la barra del navegador visible: ahí caben **todos** los textos y botones. `full` es sin la barra: hasta ahí llega **el dibujo**. Confundirlas deja la franja vacía que hubo que corregir en Hilo azul.
- `advance(p)` da la misma imagen sin importar qué `p` hubo antes, porque la gente sube y baja, y el motor desarma las escenas lejanas para no llenar la memoria. Si dibujas por acumulación, guarda en la escena hasta dónde vas y empieza de cero en `mount`.
- Si escribes un texto **en el dibujo** y no en la página, avisa dónde quedó con `written({ x, y, w, h })`. Así el botón de la canción no lo tapa.
- `opening` (milisegundos) es para la portada: corre sola al abrir.
- Con movimiento reducido, `advance` llega una vez con `1`. Esa imagen tiene que estar completa: ahí el recorrido se cuenta con composición, no con movimiento.
- Puedes dibujar con canvas, SVG o elementos con CSS (`add(nodo)`). Elige lo que mejor imite el material.
- Una sección puede quedarse quieta: `screens: 1` y un `mount` que solo acomoda los textos, o ninguna escena y su composición en el CSS del diseño. Si dibujas detrás, mira que el dibujo no tape los textos: `revisar.mjs` no lo nota. Anótalo en la ficha, para que sea una decisión y no un olvido.
- **Galería:** `placePhotos(stage, redibujar)` te da cada foto y su botón. Dibuja la foto en el material del diseño y pon el botón encima, del mismo tamaño y de 44 px o más: al tocarlo se ve completa. Puede haber de 1 a 8, verticales u horizontales; algunas llegan tarde y alguna puede fallar, así que el marco también tiene que verse bien vacío. Que no sea una cuadrícula igual a la de otra invitación. Mira cómo lo hacen `vitral`, `jardin-de-papel` y `dalia-coral`.
- `fit` devuelve 0 si ni la letra más pequeña cabe: dale más espacio.
- Los números de la cuenta regresiva son `[data-unit]` y se actualizan solos. Si la escena la dibuja, marca el bloque con `data-spoken` para dejarlo solo en voz alta.

## Que se sienta un solo recorrido

El motor monta cada sección por separado y desarma las lejanas. Tres maneras de que no se note el corte, de la más simple a la más costosa. Usa la primera que alcance:

1. **Relevo:** la última imagen de una sección es la primera de la siguiente: el mismo color, un objeto en el mismo lugar o la misma dirección. En Hilo azul, el hilo sale por donde entra después.
2. **Mundo compartido:** un módulo del diseño dibuja el escenario (hora, luz, horizonte) según el avance total, y cada escena le pasa su tramo. Calcúlalo con `sceneOrder`, porque pueden faltar secciones.
3. **Secciones solapadas:** cada una empieza bajo la anterior y un módulo común lleva la cámara, sin cortes. Mira `flower/journey.ts` y `flower/stops.ts` en `dalia-coral`, que es la más corta, y `paper/journey.ts` en `jardin-de-papel`, que tiene profundidad y es la más pesada.
   - En el CSS, `--overlap` con margen negativo, solo dentro de `prefers-reduced-motion: no-preference`, y toques solo para la sección que se ve.
   - `screens` incluye la llegada y la salida. Al enfocar un campo con el teclado, la página baja hasta donde se ve.
   - `revisar.mjs` necesita saber dónde está completa cada sección. Díselo desde `mount`, en pantallas desde su inicio: `stage.parentElement!.dataset.rest = "0.95"`.

El orden también cuenta la historia: cámbialo en `order`, dentro de `copy.ts`. Tienen que estar las trece.

## Interacción

Tocar, arrastrar o inclinar puede revelar algo del mundo. Nunca es la única forma de llegar a un dato, ni bloquea la bajada (`touch-action: pan-y`). Escucha en un nodo que agregues con `add()`, que se va con la escena: el motor no avisa cuando la desarma. Lo que se agrega así no lo anuncia un lector de pantalla; si es un control de verdad, tiene que existir en la página y responder al teclado.

## Topes

- 600 KB entre imágenes y fuentes, sin las fotos de la clienta. Fotos en webp o avif.
- Fuentes con licencia OFL en woff2, con su licencia al lado (`nombre-OFL.txt`). Máximo cuatro.
- Letra de 14 px o más. Botones de 44 px o más.
- La invitación tiene que verse bien sin foto y con una foto mala (oscura, amarilla, horizontal).

## Lo que el formulario pregunta y lo que no

Hay respuesta para nombre, fecha, quienes invitan, mensaje, ceremonia, fiesta, bus, vestuario con nota, colores reservados con «otro», regalos con detalle, indicaciones, WhatsApp y fecha límite. La galería y la canción son extras: aparecen solo si el pedido los contrató. No pregunta programa, padrinos ni historia: no diseñes una sección que dependa de eso.

El mapa es un dibujo ilustrativo igual para todas, y el botón abre el enlace real. No lo presentes como las calles del lugar.
