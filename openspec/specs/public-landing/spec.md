# public-landing Specification

## Purpose

La ruta `/` es la superficie pública comercial de Novi. Mantiene los límites de publicación, privacidad, tokens y tipografía de esta especificación, y presenta el catálogo y las invitaciones digitales como producto. La dirección visual combina aproximadamente 60% producto digital y 40% sensibilidad editorial.

## Commercial landing requirements

### Product and primary action

El hero MUST explicar que Novi vende invitaciones digitales, mostrar el precio base desde la fuente canónica y ofrecer `Ver diseños` hacia `/invitaciones`. La acción secundaria abre una demo disponible. El CTA final vuelve al catálogo. No promete creación autónoma en minutos ni diseño desde cero.

### Catalog reuse

La landing MUST consumir `availablePortfolioDemos` y mostrar aproximadamente tres diseños disponibles, sus imágenes reales, demo y detalle existentes, desde donde se puede elegir y configurar. En móvil usa scroll horizontal nativo con scroll-snap y foco por teclado; en escritorio, una composición asimétrica. No crea otro catálogo. Los datos de ejemplo y posibles extras de las demos MUST identificarse. No presenta demos como testimonios o eventos reales de clientes.

### Commercial accuracy

El precio base proviene de `BASE_INVITATION`; nombres, descripciones y precios de extras provienen de `COMMERCIAL_ADDONS`. Se reutiliza `formatAddonPrice`. No se duplican importes ni se crea un segundo sistema de pricing.

La base y sus contenidos siguen ADR 0024. WhatsApp es la confirmación básica incluida. Gestión de invitados es opcional y sustituye ese canal por confirmaciones y cupos desde Novi.

El recorrido se explica como elegir → personalizar → compartir, indicando solicitud y confirmación del pedido antes de completar los datos privados. No se cambia el configurador, la revisión humana, el pago/anticipo, el onboarding ni la autorización.

### Composition

Orden: header breve → hero y precio → diseños destacados → proceso → base incluida → extras → muestra visual y confianza basada en demos → RSVP → FAQ → CTA final.

La navegación contiene Diseños, Cómo funciona y FAQ. La FAQ resuelve proceso, demo, cambios, base, confirmaciones, plazo y entrega. Los plazos y rondas de cambios no confirmados se identifican expresamente; no se inventan métricas, testimonios, soporte ni políticas.

### Rendering and accessibility

Página estática RSC sin consultas a base de datos, nuevas dependencias o estado cliente propio. Una única demo pública existente se muestra en iframe con carga diferida, título accesible, sandbox y enlace externo de respaldo. La interacción y el scroll son manuales; la landing no reproduce audio ni anima el contenido automáticamente. Metadata comercial con locale es_CO. Los tokens siguen confinados a `.landing`; estilos particulares en CSS Module. No cambia fuentes ni variables globales.

El contenido MUST ser visible sin JavaScript. FAQ nativa mediante details/summary; navegación por anclas; foco visible; enlace para saltar al contenido; alt en imágenes. La página mantiene un único scroll documental, sin overflow horizontal en móvil. La portada usa carga prioritaria; otras imágenes y el iframe usan carga diferida. Las superficies oscuras reutilizan tinta; no se toma el verde de una invitación como token global de marca. La serif se reserva para hero y cierre.

### Verification

Proteger precio canónico, selección de demos disponibles, destinos de catálogo/configuración, copy de proceso, preview diferido y políticas pendientes mediante pruebas de la página. Mantener guardas de aislamiento de tokens, fuentes, registro de templates y ausencia de datos privados. Revisar visualmente 390 y 1440 px y comprobar anchuras intermedias, FAQ, enlaces y funcionamiento sin JavaScript.

Los componentes de la landing editorial anterior permanecen disponibles pero ya no se montan en `/`; sus pruebas de componente no definen el contenido actual de la página.

## Existing platform safeguards

### Requirement: Scoped Brand Token Contract

Las constantes de marca MUST existir SOLO como custom properties scopeadas al bloque `.landing` de globals.css: `--ivory:#F7F4EE`, `--ink:#171717`, `--muted-warm:#8A857C`, `--line:#E3DDD1`; cero color de acento. MUST NOT editarse `:root` ni tokens shadcn; el gris cálido MUST nombrarse `--muted-warm` (nunca `--muted`, que sombrearía el token shadcn). Todo literal hex crudo de globals.css MUST vivir únicamente dentro del bloque `.landing {…}`. Los bloques vecinos `.template-editorial-calida*`, `[data-reveal]` y scroll-lock (`html.js-ready…`) MUST permanecer intactos.

#### Scenario: Tokens scoped to .landing

- GIVEN el root div `.landing`
- WHEN computa estilos
- THEN background marfil/texto tinta vía las 4 vars, definidas solo dentro del bloque `.landing`

#### Scenario: Published invitations unaffected

- GIVEN una invitación `basic-event-v1` publicada
- WHEN renderiza junto al cambio
- THEN `:root` oklch shadcn sin cambios; ninguna var `.landing` le aplica (sin bleed)

#### Scenario: Hex confinement holds

- GIVEN globals.css completo
- WHEN escanea literales hex
- THEN todos caen dentro del bloque `.landing {…}` (≥4 dentro, 0 fuera)

#### Scenario: Neighbors untouched

- GIVEN el diff de globals.css
- WHEN revisa nombres y bloques vecinos
- THEN usa `--muted-warm` (no `--muted`); `.template-editorial-calida*`, `[data-reveal]` y scroll-lock sin modificaciones

### Requirement: Document Base Typography Repair

`layout.tsx` MUST cargar `Instrument_Sans` con `variable:"--font-sans"` (400–700, display swap) y globals.css MUST eliminar la declaración self-referencing `--font-sans: var(--font-sans)` ⇒ la tipografía base resuelve Instrument Sans app-wide (admin incluido — cambio visible DECLARADO, reparación beneficiosa). `Instrument_Serif` MUST cargarse bajo la variable NUEVA `--font-instrument-serif` (itálica 400, swap) con alias `@theme inline --font-display`. MUST retirarse los imports `Geist` y `DM_Sans` (cero consumidores verificados); `Geist_Mono` permanece alimentando `--font-mono`. MUST NOT reasignarse `--font-serif`: ese nombre pertenece exclusivamente al import de Playfair Display (carga crítica de las invitaciones editoriales publicadas). El literal colgante `var(--font-geist-sans)` del registry data queda declarado kept-as-is en la spec invitation-template.

#### Scenario: Cycle repaired, base font resolves

- GIVEN globals.css sin `--font-sans: var(--font-sans)` y la clase next/font en `<html>`
- WHEN computa font-family del documento
- THEN resuelve al stack Instrument Sans (regla unlayered gana sobre @layer theme); cero self-references restantes

#### Scenario: Instrument Serif isolated from Playfair

- GIVEN layout.tsx y globals.css
- WHEN buscan asignaciones de variables de font
- THEN `variable:"--font-serif"` aparece exactamente una vez (Playfair) y nunca en globals.css; `variable:"--font-instrument-serif"` exactamente una vez (Instrument Serif italic); existe utility display-serif vía alias `--font-display`

#### Scenario: Removals verified

- GIVEN layout.tsx post-cambio
- WHEN inspecciona imports de fuentes
- THEN sin `Geist` ni `DM_Sans`; `Geist_Mono` presente y `--font-mono` resuelve

### Requirement: Public Request Boundary

The landing MUST direct visitors to the public service-request intake rather than to `/admin/events`. The intake MUST expose only a validated, minimal public insert and a confirmation with persisted reference and commercial quote; it MUST NOT expose editor controls, draft/event data, internal request records, or an admin navigation path. WhatsApp MAY complement the canonical request submission but MUST NOT replace it, and the public endpoint MUST never grant editor access.
(Previously: la landing apuntaba al intake y prohibía editor/datos internos, pero no fijaba el contrato mínimo de insert, confirmación ni la prohibición explícita de acceso al editor.)

#### Scenario: CTA does not expose editor

- GIVEN un visitante en `/`
- WHEN activa el CTA principal
- THEN llega al intake público de solicitudes y no al editor, a `/admin/events`, ni a datos internos

#### Scenario: Public submission boundary

- GIVEN un visitante sin sesión con datos válidos
- WHEN envía el intake
- THEN solo puede crear una solicitud `new` validada, recibe confirmación genérica y no recibe sesión, rol ni acceso editor/admin

#### Scenario: Published-only public product boundary

- GIVEN un visitante sin sesión
- WHEN navega por la superficie pública
- THEN solo ve contenido de marketing y, tras una invitación publicada, la ruta pública `/{slug}`; nunca `draft_config`, solicitudes ni pantallas internas

#### Scenario: Persisted request continues through WhatsApp

- GIVEN un submit confirmado
- WHEN el usuario elige WhatsApp
- THEN el CTA principal contiene referencia, diseño/variante, addons y total/moneda del snapshot persistido, sin contacto, notas ni token; no se abre automáticamente y la solicitud sigue siendo el registro canónico

### Requirement: Moodboard Snapshot Then Deletion

`public/moodboard.html` (hoy servido públicamente en `/moodboard.html`) MUST eliminarse de `public/`, pero SOLO después de preservar un snapshot commiteado dentro de la carpeta del cambio; snapshot y borrado MUST viajar en el mismo slice para que el artefacto de decisión nunca quede irrecuperable (el archivo es untracked).

#### Scenario: Snapshot precedes deletion

- GIVEN el slice de remoción
- WHEN borra `public/moodboard.html`
- THEN existe snapshot commiteado en la change folder (o su ruta archivada `openspec/changes/archive/*novi-landing-editorial*` — glob archive-proof)

#### Scenario: Public asset gone

- GIVEN el build/deploy post-cambio
- WHEN solicita `/moodboard.html`
- THEN 404; el archivo no existe bajo `public/`

### Requirement: Source-Contract Guard Suite

Una suite vitest (`src/components/landing/source-contracts.test.ts`; lecturas fs relativas a la raíz del repo) MUST guardar los contratos fuente siguientes; cualquier deriva MUST fallar `pnpm test`:

| # | Caso | Aserción |
|---|------|----------|
| 1 | Sin props self-referencing | Cero declaraciones `--x:` cuyo valor referencie `var(--x)` en globals.css |
| 2 | Ownership de font vars | `variable:"--font-serif"` exactamente 1 vez (Playfair) y cero `--font-serif:` en globals.css; `variable:"--font-instrument-serif"` exactamente 1 vez, nunca reasignada |
| 3 | js-ready prohibido | String `js-ready` ausente bajo `src/components/landing/` y en page.tsx |
| 4 | Hex confinado | Todo hex crudo de globals.css dentro del bloque `.landing {…}` (brace-depth scan; ≥4 dentro, 0 fuera) |
| 5 | Moodboard ausente | `!exists("public/moodboard.html")` ∧ snapshot presente (change folder o glob archivado) |
| 6 | TemplateIdSchema intacto | `TemplateIdSchema.options` deep-equals the shipped template ids (registry parity — the landing introduces none) |
| 7 | Pureza de landing | Cero directivas `"use client"` bajo `src/components/landing/**` |

#### Scenario: Self-reference guard detects violation

- GIVEN globals.css con `--font-sans: var(--font-sans)` (estado pre-cambio)
- WHEN corre caso 1
- THEN falla nombrando la declaración; tras eliminarla pasa con cero matches

#### Scenario: Font ownership guarded

- GIVEN layout.tsx y globals.css
- WHEN corren caso 2
- THEN pasa solo si Playfair es dueño único de `--font-serif` e Instrument Serif vive solo en `--font-instrument-serif`

#### Scenario: js-ready guard

- GIVEN directorio landing + page.tsx
- WHEN corre caso 3
- THEN pasa solo si `js-ready` no aparece en ninguna fuente de la landing

#### Scenario: Hex guard

- GIVEN globals.css
- WHEN corre caso 4
- THEN pasa solo con ≥4 hexes dentro del bloque `.landing` y 0 fuera

#### Scenario: Moodboard guard archive-proof

- GIVEN repo post-deletion
- WHEN corre caso 5
- THEN exige archivo ausente en `public/` Y snapshot localizable aunque el change folder ya esté archivado

#### Scenario: Template parity unaffected

- GIVEN registry y TemplateIdSchema
- WHEN corre caso 6
- THEN deep-equal de options frente a los ids shipped (3 tras `elegante-v1`); la landing no introduce templates nuevos

#### Scenario: Purity guard

- GIVEN `src/components/landing/**`
- WHEN corre caso 7
- THEN pasa solo con cero `"use client"` en todo el árbol
