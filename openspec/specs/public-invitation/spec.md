# public-invitation Specification

## Purpose
Página pública `/{slug}` que renderiza solo `published_config` vía Server Components + islas. Incluye blocklist, 404, metadata, rendimiento y entrega de assets desde Storage.

## Requirements

### Requirement: Public Rendering RSC Pure with Islands
The system MUST resolver `GET /[slug]` como Server Component que hace `Supabase → event (published_config) → <InvitationRenderer config={published_config} />`. `InvitationRenderer` MUST ser puro (sin queries). `Hero/EventInfo/Location/Footer` Server; `Countdown/Gallery/RSVP` `"use client"` islas.

#### Scenario: Render published invitation
- GIVEN evento `status='published'` con `published_config` válido
- WHEN se solicita `/valentina-xv`
- THEN RSC renderiza HTML en streaming con Hero/EventInfo en servidor e hidrata solo Countdown/Gallery/RSVP

#### Scenario: Pure renderer receives data
- GIVEN `published_config` pasado como prop
- WHEN `InvitationRenderer` renderiza
- THEN no ejecuta `supabase.from()` ni `fetch`; toda data viene de props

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
