# Invitation Design Know-How

Distilled from real invitation projects (Danna-cumple, Danna-Stefania, Bella-Bestia, Salomé, Susana, Lussiana). The git histories of those projects are the decision record. This file captures the **judgment**, not just the steps.

## 1. What makes a section look good

Every section follows a fixed internal grammar that reads as "designed":

```
eyebrow            .7rem, uppercase, letter-spacing .18em, colored accent
headline           Playfair Display, clamp(2.4rem, 6vw, 4.2rem), tight -.03em
body copy          DM Sans 17px/1.65, max-width 620px, centered
signature          italic serif, 1.3rem, navy
```

- **Alternate backgrounds, not borders.** Light cream → deep navy → cream → navy gives a designed sequence instead of a document. On navy, text flips to `#eef4ff`, eyebrows/accents flip to gold.
- **One accent per section, restated consistently.** Gold `#c9a84c` family as the thread (eyebrows on dark, detail symbols, button fill, countdown digits); rose as secondary accent on light sections; navy as structural color.
- **The "premium" move: gold gradient text + shine.** `linear-gradient(110deg, …)` clipped to text (`background-clip: text; color: transparent`) with a `background-position` sweep animation (4.5s). Cheapest reliable "expensive stationery" cue.
- **Hard-offset shadows give print character without assets.** `box-shadow: 8px 8px 0 #eee6d4` (or `14px 14px 0 var(--navy)`).
- **Typography: three faces, strict roles.**
  - `Parisienne` (script) — **only** the name (cover + invite block), 4.5–10rem.
  - `Playfair Display` — headlines, big numerals, italic sub-lines, signatures.
  - `DM Sans` — everything else (body, countdown, buttons, eyebrows, footer). Weights 400/500 only.
  - Never add a 4th face.
- **Hierarchy by size + color contrast, not bold.**
- **Buttons:** uppercase `500 .78rem`, letter-spacing `.1em`, solid gold with darken hover; outline gold variant on navy. Disabled = grey + `pointer-events: none` (designed placeholder, not broken).
- **Copy pacing:** `clamp(5rem, 12vw, 10rem)` vertical section padding; copy max-width 620px, left-aligned even on centered sections.

## 2. Which assets are worth generating vs not

| Asset | Decision | Why |
|---|---|---|
| Hero background / hero video | **Generate or source** | The cover is the one place media pays off. Video needs solid fallback + overlay gradient. |
| Gallery photos | **Client-supplied** | Never invent photos. |
| Rich corner flourishes (multi-rose) | **Generate** | Too detailed for CSS (~360KB each acceptable). |
| Simple motif (single rose) | **Hand-drawn SVG** | Recolored via `fill`, reusable, tiny, always crisp. |
| Separator ornament | **Generated PNG, once** | Reused between sections. |
| Ambient background (stars, butterflies) | **Pure CSS / inline SVG, zero files** | Theme-colored by CSS gradients, animated in JS/CSS. |
| Gradient text, shine, shadows | **Pure CSS** | `background-clip:text`, keyframes, offset shadows. |
| Countdown, eyebrows, date displays | **Typography** | No assets. |

**Heuristics:**
- Generate an image **only** when the motif has (a) real detail CSS can't reproduce, (b) a recolor need SVG would fight, or (c) it's a photo.
- Prefer **inline SVG** when you need to recolor/resize/animate.
- Prefer **pure CSS** for abstract things: light, motion, texture, "premium".
- **Reuse aggressively**: one corner PNG flipped with `scaleX(-1)`, one separador, one rose.svg.
- Animated motifs are **better as SVG than as video/GIF** — they inherit theme colors and stay light.

### Motif Library — tabla autoritativa 6×6 (tema → palette/ambient/corners/hero/assetRule)

> **Fuente de verdad.** El tema elige la row; downstream hereda sin overrides. Sin default stars — brief sin tema degrada a neutro (`ambient: none`). Invariante: 1 motif/tarjeta, 2 esquinas + 1 ambient máx. Heurística por row: CSS → SVG → generate. Refs: Liliana (51★), Danna, Lussiana `index.astro:305` (10c), Susana `index.astro:363` (8c, `susana_songs`).

| Tema (`id`) | Palette (hex) | Ambient | Corners / Frame | Hero recipe | Asset heuristic |
|---|---|---|---|---|---|
| **noche-estrellada** · Liliana | `#0a1931` navy / `#c9a84c` gold / `#eef4ff` light / `#f5eee9` cream | `stars-51+moons+fugaces` — 3 capas CSS (stars + twinkle-2 + subtle) + lunas + shooting, seeded | 2 corners opcionales (multi-rose generate 360KB si no compite) | Navy bg + stars ambient + `linear-gradient(110deg)` gold→light clipped text + shine 4.5s + `feTurbulence` textura `.035` | **CSS** stars/gradients → **generate** solo si corner rico requerido |
| **jardín/rosas** · Danna | `#f5eee9` cream / `#0a1931` navy / `#c9a84c` gold / `#d9a4b0` dusty-rose | `butterflies-9→2+silhouette` — cover 9 + silhouette `.18`, secciones 2 × `.42–.68` | 2 esquinas diagonales (top-left 5 rosas / bottom-right 6, `clamp(190px,28vw,390px)`, `translate(-4%,-4%)` clip) | Cream/navy alternado + offset shadow `8px 8px 0 #eee6d4` + butterfly CSS/SVG | **SVG** butterflies (recolor/animate) → **generate** multi-rose corner |
| **lila/editorial** | `#e8dff5` lila-pale / `#7a5a8a` plum / `#c9a84c` gold / `#f5eee9` cream | `none` — sin ambient (editorial limpio) | **GoldenFrame** `inset .45rem` + textura `feTurbulence .9 / numOctaves 4 / opacity .035` | Lila-pale bg + GoldenFrame + gold gradient text + `feTurbulence` paper | **CSS** (`feTurbulence` + gradients + frame) — 0 PNG |
| **pétalo-rosado** · Lussiana `blush` | `#b87f8d` malva / `#d9a4b0` dusty / `#e5c39a` champagne / `#f5eee9` ivory / `#4a2d3a` ink | `none` — sin ambient (Lussiana: sin estrellas/butterflies) | **Hard-offset** `10px 10px 0 #ecd5c2` en tarjetas (no corner PNG) | `linear-gradient(135deg, #b87f8d 0%, #d9a4b0 60%)` + overlay `rgba(184,127,141,.22→.38)` + `Parisienne` 4.5–10rem + shine 4.5s | **CSS** — 0 PNG; FAB dual color (gold wash); `index.astro:305` |
| **tierra-canción** · Susana `terracotta` | `#4C2D1F` espresso / `#B07B5C` terracotta / `#DCCDB4` sand / `#96702B` olive / `#F8F3EA` cream | `faint-♪-0.18` — `content:'♪'` absolute `top 2.2rem right 6%` `3.2rem` `opacity .18` `rotate(12deg)` + `border 3px terracotta→sand` | Esquina simple o sin corner (♪ ya ambienta) | `radial-gradient(120% 90% at 50% 0%, #6a4030→#4C2D1F→#33201a)` + overlay `#4C2D1F00→#4C2D1Fc7` + gold wash | **CSS** ♪ + gradients; muro Supabase `susana_songs` + localStorage; `index.astro:363` |
| **playo/bayou** · hojas | `#2d4a3a` deep-green / `#8fa98a` sage / `#d9c9a4` sand / `#f5eee9` cream / `#c9a84c` gold | `hojas` — faint leaf field CSS/SVG, seeded, `opacity .18–.24` | 2 esquinas hoja (`clamp(120px,16vw,240px)` `.85`, flipped `scaleX(-1)`) | Sand/cream bg + hoja corners + offset shadow `8px 8px 0 #d9c9a4` + gold accents | **SVG** hojas (CSS fallback) → **generate** si hoja rica detallada |

**Cómo usar la tabla (manual inmediato, pre-merge):** `Brief → elige row (ej. pétalo-rosado → #b87f8d/#d9a4b0/#e5c39a/ivory, ambient none, corners hard-offset 10px #ecd5c2, hero linear 135deg rosa)` → aplica row en Art Direction → hereda idéntica en Architecture/Section Design → QA techo 2+1 + Output Contract checklist.

**Heurística parametrizada por tema (rosa vs lila — no confundir):**
- **Pétalo-rosado (Lussiana)** = champagne `#e5c39a` + dusty `#d9a4b0` + hard-offset `#ecd5c2` + shine + **0 PNG** (blush limpio).
- **Lila/editorial** = `feTurbulence` `.9/4/.035` + **GoldenFrame** `inset .45rem` + **0 PNG** (textura editorial).
- Si dudas: pétalo = warm + shadow offset; lila = cool + turbulence + frame.

## 3. How to decide placement of decorative elements

- **Opposing diagonals, not symmetry.** Two heavy corners on a diagonal (top-left 5 roses, bottom-right 6) balance weight without static mirroring. Slight asymmetry reads organic.
- **Corners sit on the edges, partly clipped.** `transform: translate(-4%,-4%)` — overflow says "designed frame", not "pasted image".
- **Scale with viewport:** `width: clamp(190px, 28vw, 390px)`; quieter corners `clamp(120px,16vw,240px)`, opacity `.85`. Decoration weight scales with how ceremonial the section is.
- **z-index law (non-negotiable):** decorations `z-index:0`, `pointer-events:none`, `aria-hidden="true"`; content `z-index:1/2`.
- **Center decoration is allowed only faint:** full-bleed silhouette at `opacity:.18` behind copy.
- **Ambient fields are seeded, not random:** deterministic hash (`Math.sin(seed)*43758.5453`) so every visit gets the same composition and motifs never drift onto name/cards/map/RSVP button. "Organic but stable" — random placement per load is a bug.
- **Focal point rule:** decorations frame the focal point; never compete with it.
- **Motif = theme echo.** Every decorative element reinforces the theme. If it doesn't echo the story, cut it.

## 4. When a composition is overloaded — warning signs

- **One motif per section, max.**
- **Two corners + one ambient field is the ceiling.** A third decorative element means weak content — fix the content.
- **Opacity and count are the dials.** Cover: 9 butterflies + silhouette. Content sections: 2 butterflies at `opacity .42–.68`.
- **Warning signs:**
  - Same gold/gradient treatment in more than ~4 places per screen.
  - Decoration overlaps a text element.
  - More than 3 hues on screen.
  - More than 2 decorative image files per section, or corner PNGs on *every* section.
  - A `z-index` battle to keep text readable → reduce decoration, don't raise z-index.
- **Remove in order:** duplicated motifs → secondary corners → animated ambient field → separador. Keep: hero flourish, one ambient field, section corner. Poster-offset shadows stay (structure, not decoration).
- **Client-visible signal:** when clients ask to reduce/fade/remove, that confirms the "less is more" baseline.

## 5. How the design adapts to mobile

- **One breakpoint (~700–720px) is enough.** The page is a vertical story; mobile is the story at full width.
- **Stacking order matters:** on mobile, name → details → address → action button → then the visual (venue photo `order: 2`).
- **Type scales with `clamp()` everywhere.** Zero media queries needed for type.
- **Hero vertical rhythm on mobile:** `padding-top: 12vh`, date pushed down (`margin-top: 5.5rem`), content bottom-anchored (`place-items: end center`), `min-height: 100svh` (not `100vh`).
- **Tap targets:** music button fixed 56×56px FAB (≥44px min); RSVP button full-width-feeling; styled `.focus-visible` outlines.
- **Countdown stays one line:** `white-space: nowrap` + `clamp(.6rem, 4vw, 2.5rem)` gaps.
- **Gallery:** cards `flex: 0 0 72vw` → `80vw` on mobile, `scroll-snap-align: center`, dots as pager (native scroll, no JS carousel).
- **Music button:** bottom corners only, never top; place where it collides with nothing and stays in thumb reach.
- **`prefers-reduced-motion`:** all decorative animation gated; rAF loops check `matchMedia` and don't start.
- **Hero media:** `object-fit: cover` + solid `background-color` fallback + overlay gradient always in place.

## 6. What to ASK vs DECIDE vs NEVER INVENT

### MUST ASK (client owns these facts — structured brief BEFORE designing)
- Date, time, timezone (e.g. `new Date('2026-12-19T18:00:00-05:00')`).
- Venue name + exact address + Google Maps embed/link.
- Dress code (e.g. "Libre") and any **reserved colors**.
- Gift table format ("Lluvia de sobres").
- RSVP deadline.
- Parents'/families' names (exact wording).
- Song choice + audio file.
- Hashtag(s) + exact name/spelling of the honoree.
- Phone number(s) for WhatsApp RSVP (can be an array — both parents).
- Gallery photos (if any).
- Theme/vision if they have one.

### AGENT DECIDES (propose, then validate wording with client)
- Visual metaphor for the theme ("nueva etapa" → stars/dawn/butterflies; "noche mágica" → roses).
- Palette, fonts, section order, copy tone, decorative motif, animation style.
- *Draft* copy for story blocks — confirm the wording.
- When a placeholder ships vs when to block (evidence says: ship designed placeholders).

### NEVER INVENT
- Dates, times, names, spellings, addresses, phone numbers, map links.
- Song titles / files (client picks; you wire it).
- Dress code, reserved colors, gift-table wording, hashtags, gallery photos.
- **The theme itself** — if none given, propose one but let the client accept/reject; degrade gracefully to neutral copy ("Hay alegrías que se disfrutan más cuando se comparten").

### The refinement pattern (what git history teaches)
Ship an **initial scaffold** with known facts + tasteful placeholders, then a **refinement commit per client-answer batch**: theme copy, family line, placeholders → real values, music button last. Keep the invite shippable at every stage. Apply literal copy edits fast ("volar juntos" → "compartir"; "sin Javier/Gloria. Letra más grande").

## 7. The decision flow through the pipeline

1. **Brief** — Convert spoken facts into a structured facts object. Judgment: *extract every MUST-NOT-INVENT field in one pass; missing fields are placeholders, not guesses.*
2. **Visual interpretation** — Theme → metaphor + palette + font trio. Judgment: *pick ONE metaphor and 2–3 hues; one metallic accent.*
3. **Art direction** — Hero concept + decorative motif + decoration plan (CSS vs SVG vs generated). Judgment: *draw the hero composition first; decorations frame it, never crowd it.*
4. **Architecture** — One-page Astro 5 static site (`output: 'static'`), single `src/pages/index.astro` holding markup + inline script + global style. Judgment: *single file is correct for an invitation; split files only when an RSVP admin panel is needed.*
5. **Section selection & order** — Cover → Invitación/Historia → Fecha+countdown → Lugar → Detalles → RSVP → (Galería) → Footer. Judgment: *match sections to what the client confirmed; design the placeholder, don't block.*
6. **Section design** — Apply the rhythm (point 1). Judgment: *alternate backgrounds, one accent per section, poster-offset shadows.*
7. **Asset generation** — Only hero, gallery, rich corners; SVG for small motifs; CSS for ambience (point 2). Judgment: *every generated file must earn its bytes — "can this be CSS/SVG?" before generating.*
8. **Integration** — Wire facts: countdown (inline tick script, padStart, `Math.max(0, …)`), WhatsApp RSVP (`https://wa.me/<phone>?text=<encoded msg>`), map embed + "Cómo llegar", audio element. Judgment: *RSVP is the conversion point — pre-filled, personal message.*
9. **Responsive** — Single 720px breakpoint; clamp() type; venue stacks photo `order:2`; countdown one line; FAB corner. Judgment: *verify on a real phone viewport, not just devtools.*
10. **Animations** — Ambient only: twinkle, shine sweep, float-arrow, one-shot fade-in-up (IntersectionObserver, `threshold .15`, staggered `--d`), butterfly flap. Judgment: *2–6s CSS loops or one-shot entrances; nothing fights the scroll; everything honors `prefers-reduced-motion`.*
11. **Music** — Fixed circular FAB, `preload="none"`, aria-pressed/label toggle, `♪`↔`♫`, playing = gold fill + pulse-glow, `.catch(()=>{})` on play. Judgment: *never autoplay; add last; bottom corner that collides with nothing.*
12. **QA** — `lang="es"`, `theme-color` = hero bg, decorative layers `aria-hidden`, keyboard: lightbox Escape/Enter, `focus-visible` outlines, image `onerror` hide, placeholder-state check, link/URL check. Judgment: *QA is "what could embarrass a family" — wrong date, dead WhatsApp link, venue button that looks broken.*
13. **Deploy** — `astro build` → static to Vercel/Netlify; mp3 + mp4 to `/public` verbatim. Judgment: *confirm domain/host with the client; document this step (known gap).*

## Open questions (still unknown)

- Asset sourcing & licensing bar for generated decorations.
- Video hero ROI vs static hero + CSS ambience; max hero file size.
- Gallery fallback when the client has no photos.
- Music attribution credits (when required).
- Personalized RSVP (guest tokens) vs shared WhatsApp link; setup cost boundary.
- Multi-phone RSVP as a standard ask.
- Stack necessity: Astro vs plain static HTML for simple invites.
- The "Por confirmar" ship decision (evidence says ship designed placeholders).
- Deploy path standardization (platform, CLI, env vars).