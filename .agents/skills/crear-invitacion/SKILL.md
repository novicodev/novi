---
name: crear-invitacion
description: Crea el diseño de una invitación nueva de Novi, desde la idea hasta un prototipo con movimiento que Emilio abre y elige. Úsala cuando pidan una invitación, plantilla, estilo o diseño nuevo ("haz una invitación de…", "explora otros diseños", "una de XV con mariposas"), o cambios a un prototipo. Termina en la elección; para pasar el diseño elegido al código de Novi usa llevar-a-novi.
argument-hint: "[estilo o idea]"
---

# Crear una invitación

Lleva una idea hasta un prototipo que se mueve. **No escribas nada en `src/` aquí**, ni en el kit. El código de Novi empieza cuando Emilio elige, con la skill `llevar-a-novi`.

Pedido: $ARGUMENTS

Habla en español y en palabras corrientes. Emilio decide mirando, así que muéstrale algo que se abre, no una explicación larga.

## 1. Dirección artística

Lee `references/direcciones.md` (lo que ya existe) y `../invitation-design/core/creative-direction.md`. No mires el catálogo de componentes todavía.

- Elige un **material** (hilo, vidrio, papel, luz) y la **acción** que ese material hace en cada sección. De ahí salen la portada, la letra y el movimiento. Cambiar solo el color o el adorno no es una dirección.
- Debe distinguirse de todas las filas de la tabla en al menos tres de cinco cosas: material, composición de la portada, letra, forma de bajar y manera de contar las secciones.
- Si el pedido nombra una película, una marca u otro estudio, quédate con el ambiente (época, luz, materiales) y diseña algo propio. Nada de personajes, nombres, logos, escenas, frases, letras o vestidos que se reconozcan. Estas invitaciones se venden.
- Si pidió explorar, trae dos o tres direcciones distintas entre sí. Si pidió una concreta, trae una.

Crea la carpeta desde la raíz del repo, una por dirección:

```bash
node .agents/skills/crear-invitacion/scripts/empezar.mjs <slug> "<Nombre>"
```

Llena `prototipos/<slug>/direccion.md`, con las trece secciones. Si una sección no tiene una acción propia, o un texto largo no tiene dónde caber, la dirección no está lista.

## 2. Prototipo

Lee `references/prototipo.md` antes de escribir. El prototipo usa los mismos datos y el mismo motor que tendrá la plantilla, por eso después se copia sin rehacerlo.

- Empieza por la portada y las dos secciones más difíciles. Míralas, corrige y sigue con el resto.
- Tiene que quedar **completo**: portada, mensaje, cuenta regresiva, fecha y horas, ceremonia, fiesta con mapa, bus, galería, vestuario, colores reservados, regalos, indicaciones y confirmación.
- Cada sección se arma con las respuestas del formulario. Lo que no se respondió no aparece ni deja hueco. Nunca pongas un dato dentro de un dibujo.
- Datos y fotos siempre inventados. Nunca nombres, fotos ni textos de clientas, tampoco los de invitaciones ya vendidas.
- Codex hace solo recursos gráficos (fotos, texturas). El encargo está en `references/codex.md`. La invitación la construyes tú.
- Sin librerías de animación mientras el motor alcance. Si hace falta una, explica qué gana y pide el sí: es una dependencia nueva.

## 3. Mirarla de verdad

```bash
node .agents/skills/crear-invitacion/scripts/ver.mjs <slug>          # déjalo corriendo en segundo plano
node .agents/skills/crear-invitacion/scripts/revisar.mjs http://localhost:4173/ --salida prototipos/<slug>/revision
```

`revisar.mjs` la recorre en un navegador real, a tamaños de celular, tableta y computador, con los cuatro casos de datos. Avisa de franjas vacías, textos que chocan o se cortan, letra pequeña, botones difíciles de tocar y tramos lentos.

Después **abre las imágenes `recorrido-*.jpg` y míralas** como director de arte: ¿se entiende el material?, ¿alguna sección parece una página cualquiera?, ¿la foto y el nombre se lucen? Corrige y repite hasta que no queden avisos y te guste. Si no hay navegador, dilo; no digas que la revisaste.

## 4. Emilio elige

Déjale corriendo el prototipo y dile:

- La dirección para abrirlo. Para el celular, `ver.mjs <slug> --celular` da otra que sirve en el mismo wifi; úsala solo en una red de confianza.
- Que el botón «Cambiar los datos» prueba nombres largos, otros regalos, vestuario y colores.
- Qué revisaste y qué no. Un celular real siempre falta hasta que él lo abra.

Termina con una pregunta: si la elige, qué cambia o si se descarta. Dos rondas de cambios como máximo; si a la segunda no gusta, empieza otra dirección.

Cuando elija, agrega su fila a `references/direcciones.md` y sigue con `llevar-a-novi`. Sin su sí, para aquí.
