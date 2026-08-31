# public-invitation Specification

## Purpose
Página pública `/{slug}` que renderiza solo `published_config` vía Server Components + islas. Incluye blocklist, 404, metadata, rendimiento y entrega de assets desde Storage. Actualizada vía `novi-template-editorial-calida` para dispatch multi-template, `?guest=` 80ch islands, countdown throttle y reveal (2026-08-21). Actualizada vía `sprint1-sales-machine` (2026-08-28): `/[slug]` resuelve `projects.slug` (UNIQUE) como espacio primario vía la vista `published_invitations` (security_invoker, UNION ALL con `events.slug` legacy); template resuelto por `definition_ref` → registry (`getRenderer(template_key)`); private-first intacto (draft → 404).

## Requirements

### Requirement: Public Rendering RSC Pure with Islands
The system MUST resolver `GET /[slug]` como Server Component que hace `Supabase → event (template, published_config) → factory.getRenderer(template) → <Renderer config={published_config} />`. Renderer MUST ser puro (sin queries). `Hero/Intro/Location/Footer` MUST ser Server; `Countdown, GuestGreeting, WhatsAppRSVP, Gallery` MUST ser `"use client"` islas. System MUST soportar dispatch multi-template sin hardcodear `basic-event-v1`.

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

### Requirement: Guest Param Island (80ch)
The system MUST soportar `?guest=` via islands Client con `useSearchParams`. Guest value MUST sanitizarse: trim, slice 80ch, nullable fallback. `GuestGreeting` y `WhatsAppRSVP` MUST ser `"use client"` que reescriben href `wa.me` en Client. System MUST usar `shared/utils/guest.ts` y `shared/utils/whatsapp.ts`.
**Carve-out explícito (excepción a la regla de no-leer searchParams en RSC):** el RSC (`page.tsx`) MAY leer `searchParams.invitacion` SOLO para resolver token→identidad server-side (via llamada admin/server-side al núcleo `guest-rsvp`, NUNCA el RPC anon desde el cliente) e inyectar el `name` del invitado como prop de identidad en `GuestGreeting`/`WhatsAppRSVP`. `?guest=` permanece como fuente reactiva de la isla (sin cambio). `?invitacion=` ausente o inválido ⇒ la página MUST renderizar idéntico al comportamiento actual (sin error, sin identidad parcial).
(Previously: "RSC (`page.tsx`) MUST NOT leer `searchParams` para evitar no-reactividad; puede pasarlo como prop opcional pero islas son fuente reactiva." — reemplazado por este carve-out acotado.)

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

#### Scenario: Valid invitation token injects identity server-side
- GIVEN URL `/{slug}?invitacion=<token válido>` de evento `published`
- WHEN RSC resuelve identidad server-side y renderiza
- THEN `GuestGreeting` y el mensaje WhatsApp prefillado muestran el `name` del invitado; `?guest=` sigue disponible como fuente reactiva

#### Scenario: Invalid or absent token degrades identically
- GIVEN URL `/{slug}?invitacion=<inválido>` o sin `?invitacion=`
- WHEN RSC no resuelve identidad
- THEN render idéntico al actual (genérico, sin error, sin identidad parcial); nunca `notFound()` ni leak de borrador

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

### Requirement: Slug Resolution, Blocklist and Access Control
The system MUST resolver slug con validación `^[a-z0-9]+(?:-[a-z0-9]+)*$` + blocklist + `UNIQUE`. Solo `status='published'` MUST ser visible. `draft` o inexistente MUST retornar `notFound()` (404).

#### Scenario: Block reserved slug
- GIVEN request `/admin` o `/api`
- WHEN `[slug]/page.tsx` evalúa `isBlockedSlug(slug)`
- THEN retorna `notFound()` antes de consultar DB

#### Scenario: Draft not visible publicly
- GIVEN evento con `status='draft'`
- WHEN se solicita `/{slug}`
- THEN aunque exista fila, retorna 404 y no expone `draft_config`

#### Scenario: Unknown slug 404
- GIVEN slug "no-existe-xyz"
- WHEN no hay `published` match
- THEN retorna 404

### Requirement: Project Slug Resolution via published_invitations

The public route `/[slug]` MUST resolve `projects.slug` (UNIQUE) as the primary slug space: the RSC queries the `published_invitations` view (anon client) with `where slug = :slug` and reads the linked `events.published_config` plus `template_key` (= `templates.definition_ref`, a registry `TemplateId`). The template MUST be resolved generically via `getRenderer(template_key)` — no template-id literals; unknown key → `notFound()`. Legacy `events.slug` rows (`project_id IS NULL`) MUST keep resolving through the same view's UNION ALL branch. `isBlockedSlug(slug)` MUST be evaluated before any DB query. The read boundary MUST run `migrateConfig` + `InvitationConfigSchema.safeParse` before rendering. Private-first posture is UNCHANGED: a project or event with `status != 'published'` (Sprint 1: everything is `draft`) MUST return `notFound()` (404) and MUST never expose editable blobs.

#### Scenario: Published project renders via projects.slug
- GIVEN a project `status='published'` with slug `salome-port` and valid `published_config`
- WHEN `GET /salome-port`
- THEN the RSC resolves `projects.slug` through `published_invitations`, renders via `getRenderer(template_key)` (definition_ref), and never reads `invitation_config`/`draft_config`

#### Scenario: Draft project 404
- GIVEN a project with `status='draft'` (Sprint 1 state)
- WHEN `GET /<project-slug>`
- THEN returns 404; the draft blob is never fetched nor leaked

#### Scenario: Legacy event slug still resolves
- GIVEN a legacy event `events.slug='valentina-xv'` with `project_id IS NULL` and `status='published'`
- WHEN `GET /valentina-xv`
- THEN resolves via the view's UNION ALL legacy branch and renders `published_config` with `events.template`

#### Scenario: Blocked slug short-circuits
- GIVEN request `/admin` o `/api`
- WHEN `[slug]/page.tsx` evalúa `isBlockedSlug(slug)`
- THEN retorna `notFound()` antes de consultar DB

#### Scenario: Unknown or invalid template 404
- GIVEN a published row whose `definition_ref` is not in the registry
- WHEN the page resolves the renderer
- THEN returns `notFound()` without crash or leak

### Requirement: Metadata and SEO
The system MUST implementar `generateMetadata` derivado de `published_config` (`hero.title`, `event.name`) y MUST usar `next/image` con `remotePatterns` para Supabase Storage.

#### Scenario: Generate metadata from published_config
- GIVEN `published_config.hero.title="Valentina XV"`
- WHEN se renderiza `generateMetadata({params:{slug}})`
- THEN retorna `{ title: "Valentina XV — Novi", description: ... }` sin leer `draft_config`

### Requirement: Storage Asset Delivery
The system MUST servir assets desde `invitation-assets` con paths `events/{eventId}/gallery|hero/{uuid}.{ext}`. URLs públicas MUST usar `https://<project>.supabase.co/storage/v1/object/public/invitation-assets/...` y MUST pasar por `next/image`.

#### Scenario: Gallery images served after publish
- GIVEN `published_config.gallery=[url1,url2]` con paths `events/{id}/gallery/...`
- WHEN pública renderiza Gallery island
- THEN imágenes cargan vía `next/image` optimizadas; cambiar `draft_config.gallery` sin republicar no altera pública

### Requirement: End-to-End Acceptance (14 pasos)
The system MUST satisfacer flujo completo: crear→template→editor→edición→upload→preview→guardar→recargar→publicar→ver `/[slug]`→editar draft sin afectar pública→republicar→404/blocklist→UNIQUE.

#### Scenario: 14-step happy path
- GIVEN evento creado con `basic-event-v1`
- WHEN 1) editar nombre/fecha/ubicación 2) subir 2 imágenes gallery 3) preview instantáneo 4) Guardar 5) recargar conserva draft 6) Publicar 7) abrir `/[slug]` ve published 8) editar draft sin publicar 9) `/[slug]` sin cambios 10) republicar y ver cambios
- THEN todos los pasos pasan sin drift Zod y `pnpm build` verde

#### Scenario: Slug collision prevented in e2e
- GIVEN "valentina-xv" existe
- WHEN crear segundo evento con mismo nombre
- THEN segundo slug resuelve a "valentina-xv-2" o error `SLUG_TAKEN` según estrategia elegida
