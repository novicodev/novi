# Qué pieza de Novi resuelve cada cosa

Comprueba que cada ruta siga ahí antes de usarla. Si cambió, sigue el código y corrige esta tabla.

| Lo que toda invitación repite | Ya existe | Cómo se usa |
| --- | --- | --- |
| Respuestas del formulario a datos | `templates/xvRecipe/compile.ts` y `schema.ts` | La plantilla solo declara su aspecto. No crea campos ni migraciones |
| Leer esos datos en el diseño | `readFacts` en `kit/scenes/facts.ts` | El mismo del prototipo. Lo no respondido sale vacío |
| Cuenta regresiva | `computeTimeLeft` en `kit/countdown/useCountdown.ts` | El motor la llama cada segundo |
| Botón del mapa | `runtime/compiler/canonical.ts` valida el enlace | `mapLinks(facts)`; sin enlace no hay botón |
| Regalos, vestuario y colores | `content.details` del documento | `facts.gifts`, `facts.dress`, `facts.colors`. No uses `runtime/contentDetails.ts`: escribe «Sin regalos» y «Por confirmar» |
| Confirmar por WhatsApp | `kit/scenes/WhatsAppReply.tsx` | Ya puesto. Sus textos están en `copy.ts`, en `reply`. Primero se ve la respuesta de la escena y después se abre WhatsApp: pasa en `show` cuántos milisegundos dura (2200 si no dices nada). Si la escena tapa el formulario al terminar, pasa `ending` con sus dos botones, como Olivo |
| Confirmar en Novi | `kit/rsvp/NoviRsvp.tsx` | Ya puesto; ajusta sus variables `--novi-rsvp-*` en el CSS. Con `scene={facts.noviScene}` la escena recibe `reply` cuando la respuesta queda guardada |
| Firma «Hecha con novi» | `kit/signature/NoviSignature.tsx` | Ya puesta al final de la última sección, si el pedido la lleva. Ocupa `SIGNATURE_ROOM` abajo: deja ese espacio cuando `signature` no sea nulo y muévela con `style(signature, …)` si tapa el dibujo |
| Nombre del invitado | `kit/guest/` y `project.ts` | `facts.greeting` es el saludo de la portada («Querida familia Pérez») y `facts.guest`, el nombre solo. Los dos están vacíos en el enlace general. `reply({ settled: true })` pide mostrar cómo termina, sin repetir la animación |
| Texto largo | `fit` del motor y letra que baja por sección | Ver `crear-invitacion/references/prototipo.md` |
| Mover las secciones, movimiento reducido, barra del navegador, memoria | `kit/scenes/stage.ts` y `LiveScenes.tsx` | Un arreglo ahí llega a todas las plantillas que lo usan: revísalas todas con `revisar.mjs` |
| Foto de la clienta | `assets` con `role: "hero"` | Una sola, y puede faltar |
| Galería | `kit/gallery/PhotoGallery.tsx` y `placed.ts` | `facts.gallery`, de 1 a 8 fotos si el pedido la contrató. El visor ya está puesto; ajusta `--viewer-*` en el CSS. La escena dibuja las fotos |
| Canción | `kit/music/InvitationMusic.tsx` | `facts.music`, si el pedido la contrató. Suena al tocar el botón. Dibuja `.musicArt` en el material del diseño y ajusta `--music-*` |
| Pedido de prueba | `xvRomanticoFixtureInput` y `kit/scenes/samples.ts` | Ya puestos en `fixtures.ts` y en las pruebas |

Las escenas se traen con `import()` en `LiveScenes.tsx`, como deja puesto el script. No importes `scenes.ts` ni lo que dibuja desde otro archivo `"use client"`: todas las invitaciones vendidas comparten ruta y lo descargarían los invitados de las demás. `pnpm build` y `pnpm test:runtime-bundle` lo comprueban.

Hilo azul (PR 422) se hizo antes y tiene su propio motor y su propia lectura de datos.

## Límites de hoy

- **Sobre animado:** ninguna plantilla de XV de esta base lo admite. Un pedido que lo contrate se rechaza al generar. Por eso no se ofrece en las N°12 a N°15.
- **Canción:** el formulario solo recibe el nombre. Alguien de Novi sube el archivo en Archivos (MP3, M4A u OGG, hasta 4 MB) y lo marca como «Música».
- **Galería:** quien compra sube hasta 5 fotos en el formulario, contando la de portada. Desde Archivos se completan hasta 8.
- **Enlaces cortos de Google Maps** (`maps.app.goo.gl`): el formulario los acepta, pero el botón de ceremonia y fiesta no aparece. En el bus sí funciona.
- **Fecha límite:** se muestra con WhatsApp, no con la confirmación de Novi.

## Ponerla en venta, en otro PR

`lib/portfolio/catalog.ts` (familia, número siguiente y `unavailableAddons` con los extras que la plantilla no entrega), demo en `app/invitaciones/<slug>/demo` con `requestHref`, `production/flag.ts` para la producción simplificada, miniatura de 800 × 1000 en `public/portfolio/` e imágenes para compartir (`docs/compartir-invitaciones.md`). Compara con cómo entraron las N°12 a N°15. Antes: verla en un celular real y hacer un pedido de prueba completo en local.

El precio, la colección y lo que incluye los decide Emilio: pregúntaselos. No los deduzcas de otra plantilla ni de cuánto movimiento tiene el diseño. Se guardan en `collection`, dentro de la familia, y en `lib/commercial/pricing.ts`. Sin colección, el diseño sale al precio general.
