# Delta for public-invitation

## MODIFIED Requirements

### Requirement: Public Rendering RSC Pure with Islands
The system MUST resolver `GET /[slug]` como Server Component que hace `Supabase → event (template, published_config) → factory.getRenderer(template) → <Renderer config={published_config} />`. Renderer MUST ser puro (sin queries). `Hero/Intro/Location/Footer` MUST ser Server; `Countdown, GuestGreeting, WhatsAppRSVP, Gallery` MUST ser `"use client"` islas. System MUST soportar dispatch multi-template sin hardcodear `basic-event-v1`.
(Previously: hardcodeado a `InvitationRenderer` único basic)

#### Scenario: Render published invitation editorial
- GIVEN evento `status='published'`, `template='editorial-calida-v1'` con `published_config` válido
- WHEN se solicita `/{slug}`
- THEN RSC resuelve factory editorial y renderiza HTML streaming con Hero editorial en servidor + islas Countdown/RSVP hidratadas

#### Scenario: Pure renderer receives data
- GIVEN `published_config` pasado como prop
- WHEN Renderer renderiza
- THEN no ejecuta `supabase.from()` ni `fetch`; toda data viene de props

#### Scenario: Unknown template 404 null-safe
- GIVEN `published_config` nulo o `template` no en registry
- WHEN `[slug]/page.tsx` resuelve factory
- THEN retorna `notFound()` sin crash ni leak de `draft_config`

## ADDED Requirements

### Requirement: Guest Param Island (80ch)
The system MUST soportar `?guest=` via islands Client con `useSearchParams`. Guest value MUST sanitizarse: trim, slice 80ch, nullable fallback. `GuestGreeting` y `WhatsAppRSVP` MUST ser `"use client"` que reescriben href `wa.me` en Client. RSC (`page.tsx`) MUST NOT leer `searchParams` para evitar no-reactividad; puede pasarlo como prop opcional pero islas son fuente reactiva. System MUST usar `shared/utils/guest.ts` y `shared/utils/whatsapp.ts`.

#### Scenario: Guest greeting renders
- GIVEN URL `/{slug}?guest=Ana%20Mar%C3%ADa`
- WHEN página carga
- THEN Intro muestra "Para Ana María" vía island; sin `?guest` muestra fallback sin nombre

#### Scenario: Guest truncated 80ch
- GIVEN `?guest=` 120 chars
- WHEN `sanitizeGuest` ejecuta en island
- THEN `GuestGreeting` y href `wa.me` usan solo 80ch

#### Scenario: WhatsApp href rewrite no SSR leak
- GIVEN `rsvp.whatsappNumber` presente
- WHEN RSC renderiza initial href sin guest y island reescribe
- THEN no hydration mismatch; href final incluye guest encoded

### Requirement: Countdown Accessibility and Throttle
The system MUST render Countdown island con `role="timer"` + dual `aria-live` (primary `off`, live region `polite` hidden) y `aria-label` dinámico `"{d} días..."`. System MUST throttle interval: 60s para Reserve editorial, 1s solo si variant lo exige; MUST iniciar con placeholder `—` en SSR.

#### Scenario: Aria-live polite without spam
- GIVEN countdown tick cada minuto
- WHEN minutos cambian
- THEN live region `polite` anuncia nuevo valor; `aria-live=off` en container evita doble anuncio

#### Scenario: Throttle prevents excessive renders
- GIVEN Reserve variant editorial
- WHEN `useCountdown` interval configurado 60s
- THEN no tick cada segundo; CPU idle en Lighthouse

### Requirement: Reveal and Noise Progressive Enhancement
The system SHOULD aplicar `data-reveal` + `IntersectionObserver` por sección editorial y `body::before` noise. System MUST respetar `prefers-reduced-motion` y MUST incluir fallback sin JS.

#### Scenario: Reveal on scroll
- GIVEN sección con `data-reveal` fuera de viewport
- WHEN entra en viewport
- THEN añade clase `is-visible` con transición; reduce-motion muestra directo
