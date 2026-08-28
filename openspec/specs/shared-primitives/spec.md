# shared-primitives Specification

## Purpose
Lógica compartida extraída pragmáticamente durante `editorial-calida-v1` bajo arquitectura B corregida: comparte comportamiento, no composición visual. Ubicación: `src/invitations/shared/{components,hooks,utils}`. Primitives bajo demanda. Evita HeroBase 30 props.

## Requirements

### Requirement: Shared Extraction Criteria (Arquitectura B)
The system MUST aplicar criterio tabla Compartir vs No Compartir. Compartir MUST limitarse a datos/comportamiento/primitives/contratos; diseño/composición MUST permanecer en `templates/{basic,editorial-calida}/sections/*`.

| Comparte (shared/) | No comparte (template/sections/) |
|---|---|
| Countdown cálculo/estado `useCountdown` | Countdown layout (inline grid vs hero badge) |
| Map integración (iframe URL, filter logic) | Map contenedor/estilo editorial vs basic |
| wa.me lógica (URL builder, fallback) | RSVP diseño/botón |
| Gallery datos (max 12, 5MB, mime) | Gallery layout (grid editorial vs basic) |
| Guest sanitización 80ch | GuestGreeting tipografía/posicionamiento |
| Primitives (Overlay, Reveal, Noise) | Hero/Footer composición completa |

System MUST NOT crear `HeroBase` con `variant/layout/titleStyle` N props; instead variant/render-prop solo donde comportamiento idéntico y diseño intercambiable.

#### Scenario: Decide shared vs template
- GIVEN propuesta nuevo componente `IntroBase`
- WHEN evalúa criterio tabla
- THEN si solo difiere visual (tipografía/spacing) → no compartir; si difiere lógica (guest param) → extraer util

#### Scenario: Avoid monster component
- GIVEN review propone `HeroBase({variant, overlayOpacity, titleSize, gateEnabled...})` >10 props
- WHEN equipo revisa
- THEN rechaza; mantém 2 Heros separados, extrae solo `useGuestParam` si aplica

### Requirement: useCountdown Hook
The system MUST proveer `useCountdown(targetDate: string|null): {days,hours,minutes,seconds, isExpired}` en `shared/hooks/useCountdown.ts`. Hook MUST computar `computeTimeLeft(target)` puro, throttlear intervalo por minuto (60s) en Reserve y 1s solo si diseño lo requiere, MUST inicializar en Client con `useState(() => compute(target))` y `useEffect interval`, MUST renderizar placeholder `—` en SSR para evitar mismatch. Hook MUST exponer `aria-label` dinámico.

#### Scenario: Throttled tick without mismatch
- GIVEN SSR con `targetDate="2026-12-12T19:00:00-05:00"`
- WHEN Client hidrata
- THEN SSR muestra `—` o valor estático, Client toma over con interval 60s sin hydration error

#### Scenario: Expired countdown
- GIVEN `targetDate` pasado
- WHEN `useCountdown` evalúa
- THEN retorna `isExpired=true` y ceros; UI muestra "¡Hoy es el día!"

### Requirement: Shared Components (Countdown, MapEmbed, WhatsAppRSVP, ImageGallery, GuestGreeting, MusicPlayer, InviteBlock, DetailsCards)

The system MUST implementar componentes compartidos desacoplados de diseño template; cada componente MUST aceptar `variant` o `render prop` mínimo, MUST NOT hardcodear tokens editoriales.

- `Countdown` (shared/components/Countdown.tsx): `"use client"`, usa `useCountdown`, `role=timer`, `aria-live` split (`off` + polite live region), seps inyectados por template.
- `MapEmbed` (MapEmbed.tsx): recibe `mapsUrl`, aplica `filter: saturate/contrast/grayscale` si `filtered=true`, `loading=lazy`, `referrerPolicy`.
- `WhatsAppRSVP` (WhatsAppRSVP.tsx): recibe `number/message/guest/fallback`, construye `https://wa.me/{number}?text={encode(message+guest)}` via util, reescribe href en Client.
- `ImageGallery` (ImageGallery.tsx): recibe `images: string[]`, valida max 12, grid agnóstico, `next/image` con remotePatterns Supabase, `unoptimized` para QR externo.
- `GuestGreeting` (GuestGreeting.tsx): `"use client"`, `useSearchParams.get('guest')`, sanitiza 80ch trim via `shared/utils/guest.ts`, fallback sin guest.
- `MusicPlayer` (shared/components/MusicPlayer.tsx, nuevo): `"use client"`, recibe `musicUrl: string|null`, renderiza SOLO cuando `musicUrl` presente, botón flotante fijo + audio loop, interacción-gated (políticas de autoplay del navegador — sin reproducción al montar), respeta `prefers-reduced-motion`. Consume la hoja `musicUrl` (levanta la exención "deferred" — ver component-definitions).
- `InviteBlock` (shared/components/InviteBlock.tsx, nuevo): recibe familia/nombres/CTA como props, compone la jerarquía familia → nombres → CTA, diseño inyectado por el template vía className/variant.
- `DetailsCards` (shared/components/DetailsCards.tsx, nuevo): recibe pares `detalle; valor` (array de tuplas o string parseable), renderiza tarjetas con símbolo, diseño inyectado por el template vía className/variant.

(Previously: 5 componentes; sin MusicPlayer/InviteBlock/DetailsCards.)

#### Scenario: Countdown shared renders via template Reserve

- GIVEN `Reserve` editorial importa `shared/components/Countdown` con `variant="editorial"`
- WHEN renderiza
- THEN Countdown aporta cálculo/estado/aria-live, Reserve aporta grid dorado/layout

#### Scenario: WhatsApp URL guest injection

- GIVEN `whatsappNumber="525512345678"`, `message="Confirmo"`, `guest="Ana"`
- WHEN `WhatsAppRSVP` en Client lee `?guest=Ana`
- THEN href final `wa.me/525512345678?text=Confirmo%20Ana`, truncado 80ch, fallback si number vacío no renderiza href

#### Scenario: MapEmbed filtered vs plain

- GIVEN `MapEmbed mapsUrl filter=true`
- WHEN editorial Location lo usa
- THEN iframe tiene `style filter`; basic Location usa `filter=false` sin costo extra

#### Scenario: MusicPlayer renders only when musicUrl set

- GIVEN `musicUrl=null` (invitación sin música)
- WHEN el renderer compone
- THEN MusicPlayer no se monta (cero nodo/botón en el DOM)
- AND GIVEN `musicUrl="https://cdn.example.com/track.mp3"`
- WHEN el usuario interactúa (gate de apertura o toggle manual)
- THEN botón flotante fijo visible y audio en loop tras la interacción; sin autoplay al montar

#### Scenario: MusicPlayer respects reduced motion

- GIVEN `prefers-reduced-motion: reduce`
- WHEN MusicPlayer renderiza con `musicUrl` presente
- THEN sin animación de pulse/glow del botón; el control permanece funcional

#### Scenario: DetailsCards parses detalle; valor pairs

- GIVEN `["Código; Formal", "Mesa; 12"]`
- WHEN DetailsCards renderiza
- THEN dos tarjetas con símbolo y `detalle`/`valor` separados; el diseño lo inyecta el template vía className/variant

#### Scenario: InviteBlock composes familia → nombres → CTA

- GIVEN props `familia`, `nombres[]`, `cta`
- WHEN InviteBlock renderiza
- THEN la jerarquía familia → nombres → CTA se compone en ese orden; el template inyecta el diseño vía className/variant

### Requirement: Shared Utils (guest, whatsapp)
The system MUST proveer `shared/utils/guest.ts: sanitizeGuest(raw:string|null): string|null` (trim, slice 80, nullable) y `shared/utils/whatsapp.ts: buildWhatsAppUrl(number, message, guest): string|null`. Utils MUST ser puras, testeables sin DOM. Guest util MUST usarse tanto en `GuestGreeting` como en `WhatsAppRSVP`.

#### Scenario: Guest sanitization
- GIVEN `?guest="  Ana María López muy largo ... 90chars "`
- WHEN `sanitizeGuest` ejecuta
- THEN retorna 80ch trimmed, sin espacios extremos, null si vacío

#### Scenario: WhatsApp builder validation
- GIVEN `number=null` o `""`
- WHEN `buildWhatsAppUrl` ejecuta
- THEN retorna null y componente muestra fallback text en vez de link roto

### Requirement: Template-Scoped CSS Utilities (inv-*) — A4

El sistema MUST proveer utilidades CSS scoped `inv-*` — `inv-name-shine` (gradiente de texto animado) y `inv-float-arrow` (scroll cue) — en `globals.css` bajo el scope `.template-*` (ADR-0003, hermano del wrapper-injection de ADR-0002; scope NO `.landing`). Restricciones vinculantes derivadas de `source-contracts.test.ts` (public-landing): (1) las utilidades MUST ser **hexless** — cero literales hex crudos fuera del bloque `.landing {…}` (caso 4: brace-depth scan, 0 fuera); (2) MUST NOT declarar custom properties self-referencing (`--x: var(--x)`) (caso 1); (3) keyframes MUST usar nombres prefijados `inv-name-shine`/`inv-float-arrow` — los keyframes son document-globales y nombres genéricos (`name-shine`/`float-arrow`) colisionan (disciplina `landing-*` de ADR-0003 por analogía); (4) MUST respetar `prefers-reduced-motion` (animación desactivada o estado estático). Doble significado declarado: el prefijo `inv-*` ya nombra las clases showcase de `.landing` (`inv-editorial`, `inv-xv`, `inv-photo`) y los tokens `--inv-*` dentro de `.landing`; las utilidades A4 reusan el prefijo en un segundo scope (utilidades de template bajo `.template-*`) — sin colisión runtime (scopes/namespaces distintos), pero el doble significado queda declarado explícitamente.

#### Scenario: Hexless utilities keep source-contract green

- GIVEN globals.css con `inv-name-shine`/`inv-float-arrow` bajo `.template-*`
- WHEN corre `source-contracts.test.ts`
- THEN caso 1 pasa (cero self-references) y caso 4 pasa (0 hexes fuera de `.landing`)

#### Scenario: Prefixed keyframes avoid collision

- GIVEN keyframes `inv-name-shine`/`inv-float-arrow`
- WHEN inspecciona globals.css
- THEN los nombres document-globales están prefijados; ningún keyframe genérico `name-shine`/`float-arrow` sin prefijo

#### Scenario: Reduced motion respected

- GIVEN `prefers-reduced-motion: reduce`
- WHEN renderiza una sección con `inv-name-shine`/`inv-float-arrow`
- THEN la animación se desactiva (estado estático visible)

#### Scenario: Dual meaning declared, no collision

- GIVEN globals.css completo
- WHEN revisa usos del prefijo `inv-*`
- THEN `.landing` usa `inv-editorial`/`inv-xv`/`inv-photo` y tokens `--inv-*`; las utilidades viven bajo `.template-*` con `inv-name-shine`/`inv-float-arrow`; sin selector compartido entre ambos scopes