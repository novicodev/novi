# Qué pieza de Novi resuelve cada cosa

Comprueba que cada ruta siga ahí antes de usarla. Si cambió, sigue el código y corrige esta tabla.

| Lo que toda invitación repite | Ya existe | Cómo se usa |
| --- | --- | --- |
| Respuestas del formulario a datos | `templates/xvRecipe/compile.ts` y `schema.ts` | La plantilla solo declara su aspecto. No crea campos ni migraciones |
| Leer esos datos en el diseño | `facts.ts` de la plantilla | Viene del prototipo. Lo no respondido sale vacío |
| Cuenta regresiva | `computeTimeLeft` en `kit/countdown/useCountdown.ts` | El motor la llama cada segundo |
| Botón del mapa | `runtime/compiler/canonical.ts` valida el enlace | `mapLinks(facts)`; sin enlace no hay botón |
| Regalos, vestuario y colores | `content.details` del documento | `facts.gifts`, `facts.dress`, `facts.colors`. No uses `runtime/contentDetails.ts`: escribe «Sin regalos» y «Por confirmar» |
| Confirmar por WhatsApp | `buildWhatsAppRsvpUrl` en `kit/rsvp/whatsapp.ts` | Ya puesto en `RsvpForm.tsx` |
| Confirmar en Novi | `kit/rsvp/NoviRsvp.tsx` | Ya puesto; ajusta sus variables `--novi-rsvp-*` en el CSS |
| Nombre del invitado | `kit/guest/` y `project.ts` | `facts.guest` |
| Texto largo | `fit` del motor y letra que baja por sección | Ver `crear-invitacion/references/prototipo.md` |
| Movimiento reducido, barra del navegador, memoria | `stage.ts` | No lo reescribas en cada diseño |
| Foto de la clienta | `assets` con `role: "hero"` | Una sola, y puede faltar |
| Pedido de prueba | `xvRomanticoFixtureInput` y `samples.ts` | Ya puestos en `fixtures.ts` y en las pruebas |

## Límites de hoy

- **Música, galería y sobre animado:** ninguna plantilla de XV de esta base los admite. Un pedido que los contrate se rechaza al generar. Dilo en el PR y antes de vender.
- **Enlaces cortos de Google Maps** (`maps.app.goo.gl`): el formulario los acepta, pero el botón de ceremonia y fiesta no aparece. En el bus sí funciona.
- **Varios colores reservados:** llegan completos solo con el PR 423 fusionado.
- **Fecha límite:** se muestra con WhatsApp, no con la confirmación de Novi.

## Ponerla en venta, en otro PR

`lib/portfolio/catalog.ts` (familia y precio), página y demo en `app/invitaciones/<slug>/`, `production/flag.ts` si usa producción simplificada, y miniatura. Compara con cómo entró `cuento-de-hadas`. Antes: verla en un celular real y hacer un pedido de prueba completo en local.
