# Piloto de producción simplificada con Rosa ceremonial (#368)

2026-12-18 · rama `codex/368-simple-production-pilot` sobre `main` (`cf22b40`, incluye #365–#367).

**Alcance real del piloto:** stack local Supabase (`127.0.0.1:55321`) y build de producción
con dos servidores (:3100 flag apagado, :3101 flag activo). No hubo despliegue a un
staging alojado: nunca se usaron credenciales alojadas. El recorrido automatizado
es `e2e/simple-production-pilot.spec.ts`. Limitación: el pedido pagado se siembra con
las RPC existentes (`confirm_base_invitation_request`, `activate_paid_onboarding`), no
desde el formulario público de solicitud; el resto (onboarding, foto, Diseño, preview,
publicación, RSVP, corrección) se ejecuta por la UI.

## Recorrido (cliente ficticio: XV de Valentina)

Onboarding `/start/[token]` con foto real (`portrait-a.webp`) y consentimiento → panel
Diseño (variante, foto) → Guardar borrador → preview → Publicar esta versión → `/{slug}`
→ RSVP → corrección de `ceremonyVenue` → guardar → republicar.

## Criterios

| Criterio | Resultado |
| --- | --- |
| Respuestas en `events.form_answers`; foto hero con consentimiento en `project_assets` | Pass (ambas variantes) |
| Publicación sin aprobación ni regeneración (no hay botones Generar/Aprobar) | Pass |
| HTML público sin `project-assets`; `anon` no lee `runtime_draft` | Pass |
| Tras corregir, `/{slug}` muestra lo anterior (también tras guardar borrador) hasta republicar | Pass |
| RSVP WhatsApp (sin extra): `wa.me/573001234567?text=…` con el nombre del evento | Pass |
| RSVP Novi (con extra): saludo, respuesta en admin (`Confirmados: 1`) y `/organizer`; token de otro slug rechazado | Pass |
| `legacy-edit-publish`, `shared-runtime-publication`, `public-invitation-token` | Pass |
| `published-isolation` | **Falla, preexistente**: espera el botón "+ Crear evento", que ya no existe en `src/`; el login aterriza en `/admin/projects`. No relacionado con este cambio; requiere actualizar el spec |
| Revisión visual a 390 y 1440 px con media real | Pass: sin desbordes, foto nítida en el arco, CTA visible. A 1440 px la invitación es una columna centrada (diseño de la release) |
| `NOVI_SIMPLE_PRODUCTION` activa por defecto | Hecho: solo `0`/`false`/`off`/`no` la apagan |

## Validación

`pnpm lint` (0 errores, 15 warnings), `pnpm typecheck`, `pnpm test` (217 archivos / 1783
pruebas) y `pnpm exec playwright test` sobre los specs citados (16 pass, 2 fallos de
`published-isolation`). Evidencia: capturas `*-publica-{390,1440}.png`,
`*-rsvp-confirmado-390.png`, `*-organizer-390.png` y `*-medidas.json`.
