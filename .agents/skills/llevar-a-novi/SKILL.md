---
name: llevar-a-novi
description: Convierte un diseño ya elegido por Emilio en una plantilla de Novi, con todos los datos del pedido, pruebas, revisión en navegador y un PR sin fusionar. Úsala cuando digan "pasa este diseño a Novi", "construye la plantilla de…", "elegí ese, hazlo", o para corregir una plantilla de XV. Si aún no hay un prototipo elegido, usa crear-invitacion.
argument-hint: "[slug del prototipo]"
---

# Llevar un diseño a Novi

El diseño ya está decidido: aquí se conserva y se hace funcionar con pedidos reales. Si algo no cabe en Novi, dilo antes de simplificarlo.

## Antes de empezar

- Emilio tiene que haber elegido **este** diseño en sus palabras. Si no lo ha hecho, muéstrale el prototipo y pregunta. No construyas mientras tanto.
- El prototipo está en `prototipos/<slug>/`. Si viene de otro lugar (otra carpeta, una página), crea la carpeta con `crear-invitacion/scripts/empezar.mjs` y pasa sus dibujos a escenas; lo demás ya está.
- Lee `AGENTS.md`, `docs/invitation-architecture.md` y `references/piezas.md`, que dice qué pieza de Novi resuelve cada cosa. No vuelvas a escribir lo que ya existe.
- Lee `invitation-design/adapters/novi.md` y haz su verificación previa **antes de correr el generador**. Si un contrato vigente ya no coincide con estas guías, detente y dilo.
- Trabaja en una rama nueva desde `main`: `feat/<slug>`.

## 1. Crear la plantilla

```bash
node .agents/skills/llevar-a-novi/scripts/nueva-plantilla.mjs <slug> --nombre "<Nombre>" --variante <palabra>
```

Copia el diseño tal cual, con sus carpetas, a `src/invitations/templates/<slug>/v1/`, escribe los archivos que son iguales en toda plantilla de XV, la registra en los cuatro lugares que lo exigen y crea la página de revisión `/dev/<slug>`. Si algo no encaja, avisa y no cambia nada.

Después, a mano:

- Agrega la fila en `docs/template-capabilities.md` y `docs/qa/<slug>/README.md` con la idea, el recorrido, los datos y lo pendiente.
- Dibuja el botón de la canción (`.musicArt`), que el prototipo no muestra.
- Si el diseño necesita algo propio (una parada para la foto, un formulario, otra estructura), cámbialo en su carpeta. `dalia-coral` es un ejemplo de recorrido continuo con foto opcional. No cambies otras plantillas ni el runtime en este PR.
- Actualiza su estado en `crear-invitacion/references/direcciones.md`.

## 2. Comprobar

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm dev    # en segundo plano
node .agents/skills/crear-invitacion/scripts/revisar.mjs http://localhost:3000/dev/<slug> --ritmo --salida /tmp/revision-<slug>
```

Mira las imágenes `recorrido-*.jpg` y `ritmo-*.jpg` y compáralas con las del prototipo: debe verse y sentirse igual. Corrige hasta que no queden avisos. Lee `references/revision.md` y recorre la lista completa; ahí está lo que falló en Hilo azul.

## 3. Entregar

- Deja `pnpm dev` corriendo y dale a Emilio `http://localhost:3000/dev/<slug>` **antes** de abrir el PR, si está ahí para mirarla.
- Abre un PR con la plantilla del repo, una imagen del recorrido y lo que no se probó. **No lo fusiones:** fusionar publica en producción y es decisión suya.
- Una plantilla fusionada no tiene demo pública ni se vende. Eso es otro PR: catálogo, demo pública y producción simplificada (`references/piezas.md`, «Ponerla en venta»). No lo hagas sin que lo pida.

Dile en pocas líneas qué puede abrir, qué falta y cualquier extra que un pedido no admita.
