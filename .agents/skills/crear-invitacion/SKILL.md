---
name: crear-invitacion
description: Crea el diseño de una invitación nueva de XV para Novi, desde la idea hasta un prototipo con movimiento que Emilio abre y elige. Úsala cuando pidan una invitación, plantilla, estilo, mundo o diseño nuevo ("haz una invitación de…", "explora otros diseños", "una de XV con mariposas", "una academia de magia"), o cambios a un prototipo. Termina en la elección; para pasar el diseño elegido al código de Novi usa llevar-a-novi.
argument-hint: "[estilo o idea]"
---

# Crear una invitación

Lleva una idea hasta un prototipo que se mueve. **No escribas nada en `src/` aquí**, ni en el kit. El código de Novi empieza cuando Emilio elige, con la skill `llevar-a-novi`.

Habla en español y en palabras corrientes. Emilio decide mirando, así que muéstrale algo que pueda recorrer, no una explicación larga. Los datos y el motor de hoy son los de XV años; si piden otro evento, dilo antes de empezar.

## 1. Dirección artística

El diseño dirige la implementación. Lee `../invitation-design/core/creative-direction.md` y `../invitation-design/core/section-choreography.md`. No mires todavía el catálogo de componentes ni las otras invitaciones.

- Empieza por la **premisa**: qué vive el invitado, en una frase, sin materiales ni efectos. Puede nacer de un material, un universo, un espacio, una forma de filmar o cualquier otra cosa.
- Construye el **mundo** y el **recorrido**: pocos momentos memorables, con calma alrededor. No todas las secciones necesitan animación.
- Si el pedido nombra una película, una marca u otro estudio, sigue el método de referencias de `creative-direction.md`. Estas invitaciones se venden: nada de personajes, nombres, logos, escenas, frases, letras ni vestidos que se reconozcan.
- Si pidió explorar, trae dos o tres direcciones que partan de lugares distintos. Si pidió una concreta, trae una.

Crea la carpeta desde la raíz del repo, una por dirección, y llena `prototipos/<slug>/direccion.md`:

```bash
node .agents/skills/crear-invitacion/scripts/empezar.mjs <slug> "<Nombre>"
```

Con la ficha escrita, lee `references/direcciones.md` y hazle las cuatro preguntas de `creative-direction.md`: cambio de piel, objeto obvio, recuerdo y parecido. Si se parece a una que ya existe, di por qué vale la pena o cámbiala.

## 2. Prototipo

Lee `references/prototipo.md` antes de escribir. El prototipo usa los mismos datos y el mismo motor que tendrá la plantilla, por eso después se copia sin rehacerlo.

- Empieza por la portada, el momento más difícil y el paso entre los dos. Míralos, corrige y sigue con el resto.
- Tiene que quedar **completo**: portada, mensaje, cuenta regresiva, fecha y horas, ceremonia, fiesta con mapa, bus, galería, vestuario, colores reservados, regalos, indicaciones y confirmación. Completo quiere decir que cada dato se lee bien, no que cada uno tenga su espectáculo.
- Se arma con las respuestas del formulario. Lo que no se respondió no aparece ni deja hueco. Nunca pongas un dato dentro de un dibujo.
- Datos y fotos siempre inventados. Nunca nombres, fotos ni textos de clientas, tampoco los de invitaciones ya vendidas.
- Lee cada frase en voz alta con oído colombiano: algunas, como las de flores que se abren, tienen doble sentido.
- Sin librerías de animación mientras el motor alcance. Si hace falta una, explica qué gana y pide el sí: es una dependencia nueva.

Cualquier agente puede hacer cualquier parte; cuenta el resultado. Sin una ficha defendible y un prototipo completo no se avanza. Si no puedes producir imágenes, entrega el encargo escrito (`references/imagenes.md`). Si no puedes abrir un navegador, di que no la revisaste.

## 3. Mirarla de verdad

```bash
node .agents/skills/crear-invitacion/scripts/ver.mjs <slug>          # déjalo corriendo en segundo plano
node .agents/skills/crear-invitacion/scripts/revisar.mjs http://localhost:4173/ --ritmo --salida prototipos/<slug>/revision
```

`revisar.mjs` la recorre en un navegador real, a tamaños de celular, tableta y computador, con los cuatro casos de datos. Avisa de franjas vacías, textos que chocan o se cortan, letra pequeña, botones difíciles de tocar y tramos lentos.

Después **abre las imágenes y míralas** como director de arte:

- `recorrido-*.jpg`, el final de cada sección: ¿se entiende el mundo?, ¿alguna parece una página cualquiera?, ¿la foto y el nombre se lucen?
- `ritmo-*.jpg`, la bajada completa con sus puntos medios: ¿dónde sube y dónde descansa?, ¿se siente una sola experiencia o trece diapositivas?, ¿los momentos de la ficha siguen ahí?

Corrige y repite hasta que no queden avisos y te guste.

## 4. Emilio elige

Déjale corriendo el prototipo y dile:

- La dirección para abrirlo. Para el celular, `ver.mjs <slug> --celular` da otra que sirve en el mismo wifi; úsala solo en una red de confianza.
- Que el botón «Cambiar los datos» prueba nombres largos, otros regalos, vestuario y colores.
- Qué revisaste y qué no. Un celular real siempre falta hasta que él lo abra.

Termina con una pregunta: si la elige, qué cambia o si se descarta. Si después de un par de rondas no convence, suele rendir más empezar otra dirección que seguir corrigiendo.

Cuando elija o descarte, anótalo en `references/direcciones.md`. Si la eligió, sigue con `llevar-a-novi`. Sin su sí, para aquí.
