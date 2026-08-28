# Exploration: astro-pattern-system

**Change**: `astro-pattern-system` — Sistema de componentes configurable para Novi, extraído de 4 proyectos Astro de invitaciones vendidos/en trabajo.
**Project**: novi — `/home/emflocar/novi` · branch `feat/template-3-elegante-demo` (main @ `2c9d583`; la demo `elegante-v1` está 9 commits adelante, sin mergear a main).
**Date**: 2026-08-27 · Modo artifact: openspec (este archivo) + engram `sdd/astro-pattern-system/explore`.

---

## Executive Summary

Los 4 proyectos Astro son un **corpus homogéneo**: 3 de 4 comparten la misma familia de template (misma fórmula de padding de sección, mismo par serif/sans, mismo arquetipo de secciones) y el 4º (bella-bestia) aporta un tema narrativo (color dorado/azul + tipografía script) con el mismo esqueleto. El port a Novi **ya está probado**: `editorial-calida-v1` es un port casi literal del patrón XV (tokens con los mismos nombres `--bg-primary`/`--brand`/`--accent-gold`, gate de portada, countdown, QR, noise overlay, Reveal) y el módulo `guest-rsvp` porta el sistema de invitados de milagro/salomé. La infraestructura para un "sistema de componentes configurable" **ya existe en un 70%**: componentes compartidos behavior-only (`Countdown`, `GuestGreeting`, `WhatsAppRSVP`, `MapEmbed`, `ImageGallery`, `Reveal`), mapper de tokens `themeVars` con tablas por template, `compose.tsx` (adapters + wrap) y la capa de definiciones data-only (STEP 2, archivada 2026-08-27) que alimenta un editor 100% generado. Lo que falta es: (a) formalizar un **catálogo de secciones/componentes** con sus variantes (venue foto vs iframe, hero con/sin gate, countdown con/sin separadores), (b) extender los **tokens** al trío tipográfico (serif/sans/script) y a la escala fluida clamp(), (c) portar las 3-4 secciones de mayor valor aún ausentes (InviteBlock formal, DetailsCards, MusicPlayer, CoverVideo) y (d) dar a las definiciones controles nuevos (select de variante, toggle de sección). Recomendación: **Opción A (MVP slice)** — catálogo formalizado + tokens de tipografía + 3 secciones nuevas + control `select` — con la Opción C (variantes de sección configurables por evento) como follow-up. Presupuesto 400 líneas/PR ⇒ chaining obligatorio.

---

## 1. Current State — los 4 proyectos Astro (inventario por proyecto)

Contexto: todos son Astro 5.13, estáticos, single-page `index.astro` (excepto milagro/salomé que añaden `admin.astro`), CSS plano en `<style>` scoped o `global.css` (sin Tailwind), fuentes vía Google Fonts @import, JS vanilla inline (`<script is:inline>`).

### 1.1 XV (`/home/emflocar/Documents/XV`) — el más estructurado (data-driven)
- **Arquitectura**: `src/data/event.ts` (objeto `event` tipado `as const`: celebrant, fechas, venue, whatsappNumber, musicUrl, photoShareUrl, story) → componentes Astro que lo consumen. `src/components/` (10) + `src/components/ui/` (2 decorativos con props y fallbacks).
- **Secciones (renderOrder implícito)**: Hero (gate "Abrir invitación" con scroll-lock + scroll suave + foco a11y) → Intro (greeting + story + firma) → Reserve/EventDetails (hora gigante + fecha + countdown editorial con separadores dorados diagonales) → Location (iframe map filtrado + address + "Ver cómo llegar") → RSVP (¿Nos acompañas? + botón WhatsApp con `?guest=` en el mensaje) → PhotoShare (QR frame rotado 2° + botón subir fotos + estado pendiente) → Footer (foto final + "Te esperamos" + marca). + MusicPlayer flotante (data-driven: solo si `event.musicUrl`).
- **Tokens (global.css `:root`)**: 8 tokens semánticos — `--bg-primary #F7F5F0`, `--bg-surface #FFFFFF`, `--text-main #3B2E2B`, `--text-muted #6E5A44`, `--brand-primary #3A8A5C`, `--accent-gold #F1C40F`, `--accent-bayou #5DADE2`, `--line` (color-mix), + `--serif: Playfair Display` / `--sans: DM Sans`.
- **Tipografía**: display serif Playfair con `clamp(6rem, 24vw, 13rem)` h1 y letter-spacing −.09em; `clamp(3rem, 12vw, 7rem)` h2; eyebrow/section-label uppercase 10px letter-spacing .14em; countdown con `tabular-nums` serif `clamp(1.6rem, 6vw, 2.7rem)`.
- **Spacing**: `.section-pad: clamp(4.5rem, 11vw, 10rem) clamp(1.4rem, 7vw, 8rem)`; section-label numerado (01/02/03) con border-top; grids desktop ≥700px con gap 8vw; max-widths de copy 22–29rem.
- **Responsive**: un solo breakpoint 700px (grids 2 col) + 359px (countdown 2×2) + 500px (ornamentos); `100svh/dvh` con fallbacks; todo el resto fluido con clamp().
- **Animaciones**: reveal con IntersectionObserver (`[data-reveal]` + `.is-visible`, rootMargin −10%), transition de apertura de la invitación (opacity + translateY 1s), pulse del icono de música; **respeto estricto de `prefers-reduced-motion`** (media query global + checks en JS).
- **A11y**: skip-link, `aria-live` countdown throttled por minuto, foco programático al abrir, saludo de invitado `?guest=` (80ch sanitizado), WhatsApp con mensaje pre-cargado.

### 1.2 Milagro (`/home/emflocar/Documents/invitacion-milagro`) — template vendido con invitados
- **Arquitectura**: `index.astro` + `admin.astro` (panel de invitados con Supabase + Edge Function `guest-admin`). Sin componentes separados (todo en 2 páginas). Cover con **video** (mobile) / foto Unsplash (desktop).
- **Secciones**: Cover (eyebrow + "Mis" + h1 XV + nombre con gradiente animado + surname + fecha + scroll-arrow) → Story (salutación personalizada + heading + copy + firma) → Event (event-card fecha/hora + countdown 4 bloques + nota "puntualidad") → Venue (foto + copy + botón) → Details (2 tarjetas: código vestimenta + mesa regalos, símbolos ✦/♡, offset shadow) → RSVP (deadline + **2 botones WhatsApp** con números distintos) → Photos (grid + photo-frame rotado) → Footer (hashtag + crédito canción + nombre). + MusicPlayer pill fijo.
- **Personalización de invitado (Supabase)**: `?invitacion=<token>` → RPC `get_guest_rsvp` → dedicatoria "para X", salutación "Querida familia X:", nota de cupos (tú/ustedes), y **mensaje WhatsApp pre-llenado con el nombre** (reemplaza `[Tu nombre]`). Utilidades: `toTitleCase` con partículas españolas (de/del/la/los…), `cleanFamilyName` (FLIA/FAMILIA), tratamientos `a|d|fam|grupo`.
- **Tokens**: `--ink #3a2630`, `--rose #a96379`, `--blush #f4e1e2`, `--cream #fbf6f1`, `--gold #c49a62` + `--serif: Playfair` / `--sans: DM Sans` / `--script: Parisienne`. **Mismos nombres de tokens que salomé con valores distintos** — la paleta es el único "tema".
- **Tipografía**: h1 XV `clamp(10rem, 35vw, 19rem)` serif; nombre en **script Parisienne** `clamp(4.5rem, 16vw, 10rem)` con gradiente dorado animado (`name-shine`, background-clip:text); h2 sección `clamp(3.4rem, 8vw, 7.5rem)`; eyebrow .7rem letterspacing .18em.
- **Spacing**: `.section: clamp(5rem, 12vw, 10rem) clamp(1.5rem, 8vw, 9rem)` — **idéntico en milagro/salomé/bella-bestia**.
- **Admin** (`admin.astro`, 499 L): secret-key en sessionStorage, mint bulk (`nombre; cupos; tratamiento`), tabla con búsqueda + paginación 20 + badges estado (confirmed/declined/pending), copiar link individual/todos, edición inline; **mobile: filas → tarjetas con botones 44px**.

### 1.3 Salomé (`/home/emflocar/Documents/invitacion-salome`) — mismo template que milagro
- **Idéntico a milagro** salvo: paleta (lila: `--ink #3d2a4f`, `--rose #a87cc4`, `--blush #efe4f6`, `--cream #faf5fc`, `--gold #c4a7e0`), cover con foto `hero.jpeg`, **bloque "invite" formal** (familia → nombres → "te invitan a celebrar los XV de" → nombre script) como arquetipo de sección adicional, venue con **iframe map** (vs foto en milagro), `@media(max-width:700px){.cover-video{display:none}}` (sin video en mobile).
- `admin.astro` **byte-idéntico** a milagro salvo `ADMIN_SLUG`, `SECRET_KEY` y 3 hexes de paleta — evidencia de que el admin es un componente reutilizable con tema paramétrico.

### 1.4 Bella-bestia (`/home/emflocar/Documents/invitacion-bella-bestia`) — tema narrativo
- **Sin personalización ni admin** (vendida sin lista de invitados). Cover con gradientes radiales "terciopelo azul" + viñeta ovalada (sin foto).
- **Tokens**: paleta de 13 hexes nombrados (—azul-royal #16305f, —azul-deep, —dorado #c9a227, —rojo, —marfil, —crema…) — tema "La Bella y la Bestia".
- **Tipografía**: trío completo — `--serif: Cormorant Garamond`, `--sans: Montserrat`, `--script: Great Vibes`; h1 XV con gradiente dorado animado; nombre en script con gradiente; `.story-heading` itálica serif `clamp(1.9rem, 4.5vw, 3rem)`.
- **Secciones**: Cover → Story (con **invite block** formal + ornamento ❦ + heading) → Event (event-card + countdown en una línea) → Venue (copy arriba + mapa abajo, `height: 420px` full-width) → Details (2 tarjetas hover lift) → RSVP (1 botón WhatsApp) → Footer (hashtag script + nombre). MusicPlayer **circular** con pulse-glow.
- **Animaciones**: `name-shine` (gradiente), `float-arrow`, `fade-in-up` en headings, hover lifts; media queries 768/769px + 480px.

---

## 2. Cross-project patterns (lo que se repite)

### 2.1 Arquetipos de sección (11, con frecuencia)
| # | Arquetipo | XV | Milagro | Salomé | Bella | Notas |
|---|---|---|---|---|---|---|
| 1 | **Cover/Hero** (100svh, eyebrow + "Mis" + XV gigante + nombre + fecha + scroll arrow) | ✓ gate | ✓ | ✓ | ✓ | Gate "Abrir invitación" solo XV |
| 2 | **Story/Intro/Carta** (salutación + heading con em acento + copy + firma) | ✓ | ✓ | ✓ | ✓ | |
| 3 | **Invite block formal** (familia → nombres → CTA → nombre script) | ✗ | ✗ | ✓ | ✓ | Fuerte candidato a sección nueva |
| 4 | **Event/date card + Countdown** ("Guarda la fecha") | ✓ | ✓ | ✓ | ✓ | Countdown D/H/M/S tabular-nums |
| 5 | **Venue/Location** (foto **o** iframe + address + "Cómo llegar") | iframe | foto | iframe | iframe | **Variante foto/iframe = mismo slot** |
| 6 | **Details** (código vestimenta + mesa regalos, símbolos + offset shadow) | ✗ | ✓ | ✓ | ✓ | 2 tarjetas fijas; dato: `detalle; valor` |
| 7 | **RSVP** (¿Nos acompañas? + deadline + WhatsApp) | ✓ | ✓ 2 btns | ✓ 2 btns | ✓ 1 btn | **Variante 1/2 botones** |
| 8 | **PhotoShare** (QR frame rotado + botón + estado pendiente) | ✓ real | ✓ pending | ✓ pending | ✗ | QR vía api.qrserver.com |
| 9 | **Footer** (hashtag + crédito canción + nombre/fecha) | foto final | ✓ | ✓ | ✓ | |
| 10 | **MusicPlayer** (botón flotante fijo + audio loop) | ✓ data-driven | ✓ pill | ✓ pill | ✓ circular | 3 variantes visuales |
| 11 | **Guest personalization** (dedicatoria + salutación + cupos + WhatsApp pre-llenado) | ?guest= solo | ✓ token | ✓ token | ✗ | Ya portado a Novi (guest-rsvp) |

### 2.2 Tipografía (sistema de 3 familias)
- **Par serif/sans recurrente**: Playfair Display + DM Sans (3/4) · Cormorant Garamond + Montserrat (1/4). Ambos pares son el "display editorial + body moderno" clásico de invitación.
- **Script opcional** para el nombre: Parisienne (milagro/salomé) · Great Vibes (bella) — el nombre es el único elemento que usa script.
- **Escala fluida clamp()**: display h1 `clamp(10–35vw)`; h2 sección `clamp(3.4rem, 8vw, 7.5rem)`; eyebrow fijo 10–11px uppercase con letter-spacing .14–.38em; countdown `clamp(1.6–7rem)` tabular-nums; copy 14–17px/1.55–1.65.
- **Acentos tipográficos**: palabra `em` dentro del heading (color acento + itálica serif) — patrón universal.
- **Gradiente dorado animado** en nombre/h1 (background-clip:text + name-shine) en 3/4.

### 2.3 Sistema de tokens de color
- Patrón dominante: **5 tokens semánticos** `--ink/--rose/--blush/--cream/--gold` (milagro/salomé) o **8 semánticos** (XV) o 13 nombrados (bella). En todos: `bg`, `surface`, `text-main`, `text-muted`, `brand/accent`, `gold`. **Los nombres viajan, los valores cambian** — el "tema" de un template es literalmente un mapa token→hex.
- `color-mix()` para líneas/derivados (XV, Novi editorial).

### 2.4 Spacing y composición
- **Fórmula de padding idéntica en 3/4**: `clamp(5rem, 12vw, 10rem) clamp(1.5rem, 8vw, 9rem)`.
- Alternancia de fondos por sección (bg / surface); separadores dorados de 1px (regla fina, `opacity .2–.5`).
- Composiciones: grids editoriales 2 col ≥700px con gap 6–10vw; max-width de copy 22–29rem (columnas de lectura); tarjetas con **offset shadow** (`10px 10px 0 var(--blush)`); frames rotados (QR 2°, photo-frame 3°); section-label numerado con border-top (XV).
- Un solo breakpoint real (~700px) + micro-breakpoints (359/480/500px); todo lo demás fluido.

### 2.5 Animaciones
- `name-shine` (gradiente de texto animado) — 3/4 · `float-arrow` (scroll cue) — 3/4 · reveal on scroll (IntersectionObserver) — XV (+ Novi) · cover video autoplay — milagro/salomé · pulse música — 3/4 · **prefers-reduced-motion respetado** — XV/Novi.
- Todas son CSS-first + JS progresivo; sin librerías de animación (relevante: Novi no usa framer-motion hoy y el patrón fuente tampoco lo necesita).

### 2.6 RSVP + invitados
- WhatsApp como canal (wa.me con mensaje pre-llenado); token por invitado con nombre/cupos/tratamiento; admin con mint bulk + estados. **Esto ya está portado a Novi** (`src/lib/guest-rsvp/*`, spec `guest-rsvp`, WhatsAppRSVP shared, admin de guests).

### 2.7 Licencias de assets (riesgo a validar)
- Fuentes Google Fonts: todas **OFL** (Playfair, DM Sans, Cormorant, Montserrat, Parisienne, Great Vibes) → reutilizables sin fricción.
- Imágenes: Unsplash (licencia permisiva con atribución implícita) · Wikimedia Commons (Castillo San Felipe, CC) · fotos de clientes (venue.jpeg, hero.jpeg, frames) → **propiedad del cliente, no reutilizar** en templates de producto.
- Música: "Cree y atrévete" (Hanna y Ashley), "Veo en ti la luz" (Chayanne/Danna Paola) → **canciones comerciales con copyright**; si Novi porta un MusicPlayer, debe consumir URL provista por el cliente, nunca assets embebidos de estos proyectos.

---

## 3. Novi side — estado actual y mecanismos

### 3.1 Lo que ya existe (infraestructura probada)
- **Registry data-only** (ADR-0002, spec `invitation-template`): `templateRegistry` string-key con 3 entradas (`basic-event-v1`, `editorial-calida-v1`, `elegante-v1`), entries con `id/name/defaultConfig/defaultTheme/renderOrder/definitions/supportsGuestIdentity/sections`. `getTemplate()` null-safe, parity guard con `TemplateIdSchema`.
- **Composición** (ADR-0002 rule 2): `templates/<id>/compose.tsx` → `{ adapters: Record<SectionId, (ctx)=>ReactNode>, wrap(children, config) }`; `InvitationRenderer` itera `renderOrder` (único importador de compose).
- **Theming** (ADR-0002 rule 3 + spec): mapper puro `themeVars(theme, defaults, table)` → CSS custom properties inyectadas por `wrap()` en el wrapper `.template-<id>`; tablas por template (`EDITORIAL_THEME_VARS` con chains de preferencia `--brand: brandPrimary ?? primaryColor`); regla anti-ciclo de fuentes (`--invitation-font-family` reservado; `--font-serif` nunca reescrito).
- **STEP 2 ComponentDefinition** (spec `component-definitions`, `schema-driven-editor`, `config-migration`; archivado 2026-08-27): `definitions.ts` data-only por template (`FieldDefinition`: path, label ES, control `text|textarea|color|date|time|toggle|image`, placeholder, maxLength, fallbackKey), guard de completitud machine-managed (exemptions: gallery bespoke, musicUrl deferred), editor 100% generado, `config_version` + migrador forward-only, invariante aditiva.
- **Shared components behavior-only** (`src/invitations/shared/components/`): `Countdown` (variants `default|editorial`, layout inyectado por el template vía className/variant), `GuestGreeting` (isla client, `?guest=` + identityName), `WhatsAppRSVP` (wa.me builder + identidad), `MapEmbed` (iframe lazy, variante `filtered`), `ImageGallery` (max 12), `Reveal` (IntersectionObserver global, respeta reduced-motion). **El patrón ya es "comportamiento en shared + diseño inyectado por el template"** — exactamente la semilla del sistema de componentes.
- **Editorial-calida-v1**: port casi literal del patrón XV — secciones propias `sections/` (Hero gate, Intro, Reserve+countdown editorial, Location, RSVP, PhotoShare+QR, Footer), tokens con **los mismos nombres que XV** (`--bg-primary`, `--bg-surface`, `--text-main`, `--text-muted`, `--brand`, `--accent-gold`, `--accent-burgundy`, `--accent-pink`), noise overlay, Reveal, scroll-lock. Basic-event-v1 reusa `src/components/invitations/sections/*` (7 compartidas) y lee `theme.*` inline.
- **Guest-rsvp** (spec `guest-rsvp`): bulk-parse (`nombre; cupos; tratamiento`), tokens, RPC `get_guest_rsvp` — port del sistema milagro/salomé.

### 3.2 Estado git
- `main` @ `2c9d583` (archive de component-definition-layer). La demo `elegante-v1` (template #3) vive en `feat/template-3-elegante-demo` (9 commits, limpio) — **sin mergear a main**. Los specs live ya reflejan 3 ids (sync en el archive del branch). El próximo change debe aclarar la estrategia de merge de esa rama (delivery `ask-always`, config.yaml).

### 3.3 Tokens/theme actuales
- 3 tokens básicos (`primaryColor/secondaryColor/fontFamily`) + 11 editoriales (bgPrimary, bgSurface, textMain, textMuted, brandPrimary, accentGold, accentBurgundy, accentPink + los 3 básicos). Falta el **trío tipográfico** (serif/sans/script) y la escala fluida; el input "Fuente" es text libre con placeholder "Georgia, serif".
- `globals.css`: Tailwind v4 `@theme inline` + tokens shadcn oklch + `.landing` scoped (ADR-0003) + `.template-editorial-calida` consumiendo vars inyectadas. **No se pueden declarar tokens por template en el stylesheet** (ADR-0002) — todo por wrapper.
- `components.json`: shadcn `base-nova`, RSC true, lucide.

---

## 4. Gap analysis — qué falta para un "sistema de componentes configurable"

| Dimensión | Estado Novi | Gap vs corpus Astro |
|---|---|---|
| Componentes compartidos | 6 (Countdown, GuestGreeting, WhatsAppRSVP, MapEmbed, ImageGallery, Reveal) | Faltan: **MusicPlayer** (musicUrl deferred), **InviteBlock** formal, **DetailsCards**, **CoverVideo**, **ScriptName/NameShine**, **PhotoFrame**, footer con hashtag |
| Tokens de color | 11 editoriales + 3 básicos (mismos nombres que XV) | Suficientes para los 4 temas; falta slot `accent-bayou/pink`? ya hay pink/burgundy; **bella-bestia necesita `--script` color** o se resuelve con los existentes |
| Tokens de tipografía | Solo `fontFamily` (text libre) | **Falta trío serif/sans/script** como tokens; escala fluida clamp() no tokenizada (hoy hardcodeada por sección) |
| Variantes de sección | Solo Countdown (default/editorial) y MapEmbed (filtered) | **Venue foto/iframe**, **RSVP 1/2 botones**, **hero con/sin gate**, countdown con/sin separadores → patrón "variante select" |
| Composición de secciones | `renderOrder` estático por template | No hay toggle/orden de secciones por evento (requiere cambio de schema aditivo + config_version) |
| Controles de editor | text/textarea/color/date/time/toggle/image | Falta **`select` (variantes)** y **toggle de sección**; `imageList` documentado como futuro |
| Administración de invitados | guest-rsvp completo | ✓ ya portado |
| Animaciones | Reveal + scroll-lock + noise | Falta **name-shine** (gradiente texto), **float-arrow**, pulse música (CSS-only, trivial) |
| A11y/performance | sólido (reduced-motion, RSC+islas) | ✓ heredado |

**Insight central**: el patrón "comportamiento en shared + diseño inyectado por el template (className/variant/props) + tokens vía themeVars" ya es el mecanismo del sistema; lo que falta es **formalizarlo en un catálogo** (registro de secciones con variantes) y **extender tokens y controles** para que las decisiones de los 4 proyectos sean expresables en config, no en código.

---

## 5. Approaches (opciones de scope)

### Opción A — MVP slice: "Catálogo de secciones + tokens de tipografía" (recomendada)
Formalizar el patrón existente y portar las secciones de mayor valor:
- **A1. Tokens de tipografía**: añadir `fontSerif`/`fontSans`/`fontScript` (o `fontDisplay`/`fontBody`/`fontScript`) al themeSchema (aditivo, nullable, sin bump de config_version) + mapeo en themeVars al slot reservado `--invitation-font-family` (y slots nuevos `--invitation-font-serif/--invitation-font-script`) + utilidad de carga de Google Fonts (next/font o link dinámico por template).
- **A2. 3 secciones nuevas shared**: `MusicPlayer` (data-driven por `musicUrl`, levanta la exemption — requiere delta spec en `component-definitions`), `InviteBlock` (familia/nombres/CTA), `DetailsCards` (array `detalle; valor` → tarjetas con símbolo). Comportamiento en shared, diseño por className/variant.
- **A3. Control `select`** en FieldDefinition (variantes por sección) + control `toggle` de sección — solo donde haya variante real ya portada (Countdown variant, MapEmbed filtered) para no inventar superficie muerta.
- **A4. Patrón name-shine/float-arrow** como utilidades CSS scoped en globals (prefijo `inv-*`, ADR-0003) o variante de Hero.
- Pros: reutiliza el 70% existente; valor alto (3 secciones + tipografía multiplican los temas posibles); encaja en 2-3 PRs chained (cada slice <400 L); TDD manejable; sin cambios de schema de config (solo themeSchema aditivo).
- Cons: no resuelve composición por evento ni variantes de venue/RSVP aún; el catálogo queda implícito (registro de secciones compartidas, no un registro de componentes con metadatos).
- Esfuerzo: **Medio** (~600–900 líneas netas en 2-3 PRs).

### Opción B — Sistema completo: "Catálogo + tokens + variantes + composición por evento"
Todo lo de A +:
- Registro de catálogo explícito (ComponentCatalog data-only: id, label ES, variantes, token requirements) consultable por el editor.
- **Composición configurable por evento**: `config.sections` (orden + enabled) en InvitationConfigSchema → bump de `config_version` + migrador + cambio de renderOrder dinámico en el renderer + editor de orden/visibilidad. Variantes select en venue (foto/iframe), RSVP (1/2), hero (gate/no-gate).
- Pros: producto completo, diferenciador; el editor permite armar invitaciones sin nuevo template.
- Cons: mayor superficie (schema + migrador + renderer dinámico + editor + e2e), 3-4 changes completos, riesgo de romper invariantes (aditividad, parity, anchors e2e), presupuesto 400L forzando chaining largo; **el corpus Astro no muestra reordenamiento de secciones** — es una feature inventada, no un patrón extraído.
- Esfuerzo: **Alto** (~2000+ líneas, multi-change).

### Opción C — Intermedia: A + variantes de sección sin reorden
A + control `select` de variante por sección ya existente (venue foto/iframe, RSVP 1/2 botones, countdown estilos) sin tocar `config.sections` (el orden queda en renderOrder estático del template; la variante es un field aditivo `section.variant`).
- Pros: captura el 90% del valor de B (variantes sí son patrones reales del corpus) con ~1/3 del costo; sin migrador (solo keys aditivas); e2e acotado.
- Cons: requiere decidir dónde vive `variant` (por sección en config: `venue: {variant: 'photo'|'map'}` → schema aditivo); el editor necesita el control select (A3) sí o sí.
- Esfuerzo: **Medio-Alto** (~900–1200 líneas, 3 PRs).

### Comparación
| | A (MVP) | C (A+variantes) | B (completo) |
|---|---|---|---|
| Valor/negocio | Alto | Muy alto | Máximo |
| Riesgo | Bajo | Medio | Alto |
| PRs | 2-3 | 3 | 4-6 |
| Patrón extraído vs inventado | Extraído | Extraído | Mixto |
| Cambios de schema | theme aditivo | + variants aditivas | + sections (config_version bump) |

---

## 6. Recommendation

**Opción A (MVP slice)**, con C como follow-up natural: (1) portar primero las secciones ausentes de mayor frecuencia (MusicPlayer, InviteBlock, DetailsCards) como shared components behavior-only + variantes por className (patrón ya probado), (2) extender themeSchema con el trío tipográfico + slots de fuente vía themeVars (sin bump de config_version, aditivo), (3) añadir el control `select` a FieldDefinition solo donde ya hay variante portada, (4) name-shine/float-arrow como utilidades CSS prefijadas. Esto convierte el corpus Astro en **temas expresables en config** sin tocar el renderer ni el editor-generado salvo el enum de controles. La composición por evento (Opción B) se pospone: **no es un patrón del corpus**, es una feature que conviene diseñar con datos de uso real. Presupuesto: 2-3 PRs chained, cada uno <400 L (guard 400 config.yaml, delivery ask-always).

**Qué debería decir el proposal al usuario**: el sistema de componentes ya está en un 70% dentro de Novi (shared behavior components + themeVars + compose + definitions); este change extrae el corpus Astro y lo convierte en (a) catálogo de secciones compartidas, (b) tokens de tipografía serif/sans/script, y (c) 3 secciones nuevas, todo expresable vía config/editor — sin nuevos templates por ahora; el port de editorial-calida-v1 es la prueba de que el mecanismo funciona.

---

## 7. Risks

1. **Fricción Astro→Next/React**: `is:inline` scripts → hooks React (ya resuelto en Reveal/countdown/hero gate); `<style>` scoped → utility classes Tailwind con `var()` arbitrarios (`bg-[var(--bg-primary)]`, `bg-[color-mix(in_srgb,…)]` — **atención a la sintaxis v4 `in_srgb`** vs `in srgb`); `100svh/dvh` ok; `loading="eager"` en ornamentos sin equivalente directo (usar `priority`/`decoding`).
2. **Tailwind v3 vs v4**: los proyectos fuente son CSS plano (sin Tailwind) → **no hay conflicto v3/v4 en el origen**; el riesgo está solo en el destino (v4 `@theme`, arbitrary values, `@custom-variant`).
3. **Licencias**: fuentes OFL ✓; assets de clientes (fotos/videos/frames/música comercial) → **no reutilizar** en templates de producto; MusicPlayer debe ser data-driven (URL del cliente). QR vía `api.qrserver.com` ya usado en Novi (PhotoShare) ✓.
4. **Schema/complejidad de config**: toda key nueva en themeSchema debe ser nullable+optional (invariante aditiva, spec invitation-template); levantar la exemption de `musicUrl` exige delta spec en `component-definitions` + guard; si C introduce `variant`, mantenerla aditiva sin bump.
5. **Guard 400 líneas + TDD estricto**: 3 runners (unit/integration/e2e) — cada sección nueva necesita tests; anchors e2e (`Fecha`/`Título`/`Hero`/`Georgia, serif`) y parity/registration-economy guards se tocan si se amplía el enum de controles (`definitions.test.ts`).
6. **Estado git**: `feat/template-3-elegante-demo` sin mergear a main; el proposal debe fijar la estrategia (ask-always): mergear primero o construir encima.
7. **Autoplay de audio**: políticas de navegador — el MusicPlayer necesita interacción (el gate de apertura ya lo provee en editorial; básicos sin gate requieren el toggle manual, patrón milagro/salomé).
8. **Bundle**: nuevas shared sections importadas por compose (no por registry) — sin riesgo de bundle admin; verificar que sigan la boundary ADR-0002.

---

## 8. Affected Areas (preliminar, para el proposal)

- `src/invitations/shared/components/` — +MusicPlayer, +InviteBlock, +DetailsCards (behavior-only, variantes por className)
- `src/invitations/shared/utils/` — helpers de nombre/familia si se portan (ya existen en guest-rsvp; reutilizar)
- `src/lib/validation/invitation.ts` — themeSchema aditivo (fontSerif/fontSans/fontScript u otro naming)
- `src/templates/themeVars.ts` — slots de fuente nuevos + tablas por template
- `src/templates/editorial-calida-v1/theme.ts` + `basic-event-v1/theme.ts` + `elegante-v1/theme.ts` — defaults del trío
- `src/lib/editor/definitions.ts` + `controls.ts` — control `select` (enum + render)
- `src/templates/*/definitions.ts` — fields nuevos (musicUrl, invite, details) + exemption drift
- `src/templates/definitions.test.ts`, `registry.test.ts`, `source-contracts.test.ts` — guards
- `src/app/globals.css` — utilidades `inv-*` scoped (name-shine, float-arrow) bajo `.template-*` (ADR-0003)
- `openspec/specs/` — deltas: `component-definitions` (control select, exemption musicUrl), `invitation-template` (tokens tipográficos), `shared-primitives` o dominio nuevo `invitation-components`
- Migración Supabase: **solo si** se toca CHECK (no debería — sin templates nuevos)

---

## 9. Ready for Proposal

**Sí** — con estos insumos: inventario completo de patrones por proyecto (Sección 1), patrones cross-project priorizados por frecuencia (Sección 2), mapeo exacto a los mecanismos de Novi (Sección 3), gap con las 3 opciones de scope y tradeoffs (Secciones 4-6) y riesgos accionables (Sección 7). El orchestrator debe validar con el usuario: (a) opción A vs C, (b) naming de tokens de tipografía, (c) si la rama `feat/template-3-elegante-demo` se mergea antes.