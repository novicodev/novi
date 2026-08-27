# public-landing Specification

## Purpose

Superficie pública de marca en `/`: landing editorial monocromática (marfil/tinta, Instrument Sans + itálicas puntuales de Instrument Serif) que presenta a Novi como servicio de invitaciones por encargo y conduce a un intake de solicitudes. Creada por `novi-landing-editorial` (2026-08-22); reemplaza el redirect de 5 líneas a `/admin/events`. Estática y cacheable (RSC sin lecturas DB), cero JS de cliente salvo el primitivo compartido `<Reveal />`. La landing MUST NOT exponer el editor, rutas admin ni datos internos. Los tokens de marca viven confinados al bloque `.landing` de globals.css — categoría "named non-template surface scope" documentada en ADR-0003, hermana del wrapper-injection de ADR-0002; jamás tocan `:root`.

## Requirements

### Requirement: Root Route Serves the Editorial Landing

La ruta `/` MUST renderizar la landing editorial como página estática server-rendered (RSC sin lecturas DB ⇒ cacheable), reemplazando el redirect actual a `/admin/events`. MUST exportar `metadata` estático (title/description/openGraph es_ES) que sobrescribe el metadata root solo para `/`. El documento MUST declarar `<html lang="es">`. Admin MUST permanecer alcanzable e intacto; el link "Inicio" del header admin MUST aterrizar en la landing real.

#### Scenario: Landing replaces redirect

- GIVEN `GET /`
- WHEN la página resuelve
- THEN sirve el HTML de la landing editorial (Wordmark→Hero→Steps→Galería→CTA) y NO redirige a `/admin/events`

#### Scenario: Static metadata overrides root for /

- GIVEN la ruta `/`
- WHEN resuelve metadata
- THEN title/description/openGraph es_ES propios sobrescriben los del root layout; cero queries ⇒ salida estática/cacheable

#### Scenario: Document language Spanish

- GIVEN el root layout
- WHEN renderiza el documento
- THEN `<html lang="es">` (antes `en`)

#### Scenario: Admin intact and Inicio lands on landing

- GIVEN usuario en `/admin/events`
- WHEN usa el link "Inicio" del header admin
- THEN llega a la landing real (ya no loop de redirect); admin visualmente intacto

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

### Requirement: Hero Collage Crossfade (Pure CSS)

El hero MUST ciclar dos capas estáticas de collage (`hero-layer-a/b`) de universos distintos mediante crossfade CSS puro: keyframes prefijados `landing-swap`/`landing-swap-back` (los keyframes son document-globales; prohibidos nombres genéricos tipo moodboard `swap`), loop ~7s ease-in-out infinite, funcionando ANTES de hidratación (zero JS). El claim principal MUST ser exactamente **"Tu evento merece algo especial desde el principio."** con acento serif itálico en "algo especial"; el kicker ("la marca permanece, los eventos cambian") MUST permanecer estático — v1 SIN captions por estado (upgrade con timer client queda fuera de alcance). Bajo `prefers-reduced-motion: reduce` MUST mostrarse un único estado estático: ocultar layer-b, congelar layer-a. El grid colapsa ≤860px (breakpoint moodboard) con guards anti-overflow.

#### Scenario: Crossfade runs without JavaScript

- GIVEN HTML SSR + CSS keyframes
- WHEN JS está deshabilitado o aún no hidrata
- THEN las capas alternan por opacity en loop ~7s ease-in-out; cero timers/islas cliente

#### Scenario: Reduced motion shows one state

- GIVEN `prefers-reduced-motion: reduce`
- WHEN renderiza el hero
- THEN layer-b oculta y layer-a sin animación (un único estado estático visible)

#### Scenario: Claim verbatim and static kicker

- GIVEN HeroCollage
- WHEN inspecciona textos
- THEN el claim coincide carácter a carácter con "Tu evento merece algo especial desde el principio."; acento serif itálico en "algo especial"; el kicker no cambia entre estados del ciclo

#### Scenario: No horizontal overflow on mobile

- GIVEN viewport ≤860px
- WHEN renderiza el hero con minis rotadas/absolutas
- THEN grid colapsa según breakpoint moodboard y no hay overflow horizontal (overflow-hidden/inset guards)

### Requirement: Public Request Boundary

The landing MUST direct visitors to the public service-request intake rather than to `/admin/events`. The intake MUST expose only a validated, minimal public insert and a generic confirmation; it MUST NOT expose editor controls, draft/event data, internal request records, or an admin navigation path. WhatsApp MAY complement the canonical request submission but MUST NOT replace it, and the public endpoint MUST never grant editor access.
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

#### Scenario: WhatsApp remains secondary

- GIVEN un submit confirmado
- WHEN el usuario elige WhatsApp
- THEN el enlace contiene solo una referencia opaca y la solicitud persistida sigue siendo el registro canónico

### Requirement: Section Composition

Dentro de `<div className="landing overflow-x-hidden">` la landing MUST componer en orden: Wordmark → HeroCollage → StorySteps → GalleryGrid → ClosingCta. Wordmark: "NOVI" mayúsculas espaciadas estilo masthead (tracking ≈0.42em, peso 700, sin ícono). StorySteps: pasos 01/02/03 en layout editorial alternado — Cuéntanos → Creamos → Compártela — con numerales outlined (text-stroke), sin cards ni cajas con borde. GalleryGrid: grilla 12 columnas irregular con spans desparejos que colapsan a ancho completo ≤720px; las celdas MUST colorearse SOLO con gradientes monocromos derivados de las cuatro vars (los fills rosa/naranja/oliva del moodboard quedan sustituidos por el veredicto sin-acento). ClosingCta: pill tinta navegando al intake público de solicitudes + línea de cierre (label copy se confirma en apply). Los minis del collage MUST ser composiciones JSX presentacionales propias (hand-built), sin importar `src/templates/**` ni acoplarse a `InvitationConfig`.

#### Scenario: Section order respected

- GIVEN page.tsx compone la landing
- WHEN renderiza
- THEN las secciones aparecen en orden exacto Wordmark→HeroCollage→StorySteps→GalleryGrid→ClosingCta

#### Scenario: Wordmark spaced caps

- GIVEN el header Wordmark
- WHEN inspecciona copy/estilos
- THEN muestra "NOVI" uppercase con letter-spacing amplio (~0.42em), peso 700, sin ícono

#### Scenario: Story steps editorial layout

- GIVEN StorySteps
- WHEN renderiza
- THEN tres pasos numerados 01/02/03 con alineación alternada, numerales outlined y copy Cuéntanos/Creamos/Compártela; sin cards/bordes-caja

#### Scenario: Irregular gallery collapses gracefully

- GIVEN viewport ≤720px
- WHEN renderiza GalleryGrid
- THEN los spans desparejos colapsan a ancho completo sin overflow horizontal; colores de celda ⊂ gradientes de {--ivory, --ink, --muted-warm, --line}

#### Scenario: Closing CTA targets public intake

- GIVEN ClosingCta
- WHEN usuario activa el CTA
- THEN navega al intake público de solicitudes, acompañado de línea de cierre

### Requirement: Zero Client JS Beyond Shared Reveal

Todo componente bajo `src/components/landing/**` MUST ser Server Component (cero directivas `"use client"`). El único import cliente permitido es el primitivo compartido `<Reveal />` montado UNA vez, con `data-reveal` esparcido por sección. La landing MUST NOT añadir jamás `js-ready`: globals.css convierte esa clase en lock global de scroll y pertenece al Hero editorial exclusivamente. Postura progressive-enhancement aceptada (patrón global existente): `[data-reveal]` inicia `opacity:0` hasta que corre JS; bajo reduced-motion el contenido se muestra inmediato.

#### Scenario: Server-only components

- GIVEN `src/components/landing/**` y page.tsx
- WHEN grep `"use client"`
- THEN cero coincidencias; único módulo cliente referenciado es `<Reveal />`

#### Scenario: Never js-ready on landing

- GIVEN las fuentes de la landing
- WHEN busca la clase `js-ready`
- THEN ausente; la página scrollea completa con o sin JS (sin lock global)

#### Scenario: Reveals reuse shared primitive

- GIVEN secciones marcadas `data-reveal` y un `<Reveal />` montado
- WHEN un nodo entra al viewport
- THEN se añade `.is-visible`; bajo `prefers-reduced-motion: reduce` todo se ve inmediato sin transición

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
