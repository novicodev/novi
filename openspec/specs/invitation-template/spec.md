# invitation-template Specification

## Purpose
Registro tipado de templates y definición de `basic-event-v1` + `editorial-calida-v1`. Prueba de extensibilidad sin tabla `templates` y contrato Zod compartido con renderer puro y factory RSC + islands. Source of truth actualizado vía `novi-template-editorial-calida` (2026-08-21).

## Requirements

### Requirement: Typed Template Registry (String Key)
The system MUST expose `const templateRegistry = { "basic-event-v1": BasicEventTemplate, "editorial-calida-v1": EditorialCalidaTemplate } as const` con `TemplateId = keyof typeof templateRegistry`. Event `template TEXT` MUST resolver vía registry en código, no vía FK. Registry MUST ser fuente única para renderer factory y validación.

#### Scenario: Resolve template for renderer
- GIVEN `event.template="basic-event-v1"` o `"editorial-calida-v1"`
- WHEN `getTemplate(event.template)` o `getRenderer(templateId)` resuelve registry
- THEN retorna `sections` y `defaultConfig` tipados sin query DB

#### Scenario: Unknown key handled gracefully
- GIVEN `template="not-registered"`
- WHEN se resuelve
- THEN retorna `null` y la UI muestra `notFound()` sin crash

#### Scenario: Add second template without table
- GIVEN nueva entrada `"editorial-calida-v1"` en `templateRegistry`
- WHEN se despliega
- THEN eventos pueden usar nuevo key sin ALTER TABLE (CHECK separado)

### Requirement: basic-event-v1 Section Contract
The system MUST definir `basic-event-v1` con secciones ordenadas `['hero','countdown','eventInfo','gallery','location','rsvp','footer']` y cada `SectionId` mapeado a un componente.

#### Scenario: Render order respects registry
- GIVEN `basic-event-v1.renderOrder`
- WHEN `InvitationRenderer` itera secciones
- THEN renderiza en ese orden exacto; añadir sección requiere solo actualizar registry

#### Scenario: Add second template without migration
- GIVEN nueva entrada `"elegant-v1"` en `templateRegistry`
- WHEN se despliega
- THEN eventos pueden usar nuevo key sin ALTER TABLE

### Requirement: InvitationConfigSchema Single Source
The system MUST centralizar `InvitationConfigSchema = z.object({ event, hero, countdown, gallery, location, rsvp, theme, intro?, photoShare?, musicUrl? })` en `lib/validation/invitation.ts` e inferir `type InvitationConfig = z.infer<typeof InvitationConfigSchema>`. Toda validación MUST importar de ahí. `themeSchema` MUST extender a 7 tokens editoriales todos `z.string().nullable().optional()`: `primaryColor, secondaryColor, fontFamily, bgPrimary, bgSurface, textMain, textMuted, brandPrimary, accentGold, accentBurgundy, accentPink`. Subsistemas opcionales `intro: {story, guestLabel}`, `photoShare: {url, pending}`, `musicUrl: string|null` MUST ser `nullable().optional()` con defaults en template, MUST NOT romper validación `basic-event-v1`. `publishableSchema` MUST permanecer `event.date && hero.title.trim()` únicamente.

#### Scenario: Editor and publish share schema
- GIVEN `InvitationConfigSchema` actualizado con theme extendido
- WHEN editor y `publishEvent` importan
- THEN ambos validan idéntico contrato sin duplicación; basic sin nuevos campos pasa

#### Scenario: Gallery constraints validated by Zod
- GIVEN `gallery.images` con 13 URLs
- WHEN valida `InvitationConfigSchema`
- THEN falla con `GALLERY_LIMIT_EXCEEDED` (máx 12)

#### Scenario: Extended theme nullable backwards compatible
- GIVEN `draft_config` existente `basic-event-v1` con `theme:{primaryColor:"#111827"}`
- WHEN valida contra nuevo `InvitationConfigSchema`
- THEN pasa (nuevos campos undefined/null válidos por `nullable().optional()`)

#### Scenario: Guest/music optional
- GIVEN `config.intro.guestName` o `musicUrl` ausentes
- WHEN valida
- THEN pasa; `publishableSchema` no los exige

### Requirement: Pure InvitationRenderer with Server/Client Islands
The system MUST implementar `InvitationRenderer` como componente puro que recibe `{ config: InvitationConfig, preview?: boolean }` y MUST NOT ejecutar queries. Secciones `Hero, EventInfo, Location, Footer` MUST ser Server Components; `Countdown, Gallery, RSVP` MUST ser `"use client"` islas.

#### Scenario: Public page composes RSC + islands
- GIVEN `app/[slug]/page.tsx` (RSC) hace `supabase → published_config → <InvitationRenderer config={...} />`
- WHEN se renderiza
- THEN `Hero/EventInfo/Location/Footer` renderizan en servidor y `Countdown/Gallery/RSVP` hidratan como islas sin convertir toda la invitación en Client

#### Scenario: Editor reuses same renderer via client boundary
- GIVEN editor Client con `draftConfig` en Zustand
- WHEN `<ClientWrapper><InvitationRenderer config={draftConfig} preview /></ClientWrapper>` renderiza
- THEN mismo árbol visual que la pública; cambiar `hero.title` actualiza preview sin fetch

### Requirement: Renderer Factory with RSC + Islands
The system MUST implementar `getRenderer(templateId: TemplateId)` o `createRenderer` que retorna componente `TemplateRenderer({config, preview?})` tipado por `InvitationConfig`. Factory MUST resolver `templateRegistry[templateId]` y MUST ser RSC wrapper que compone secciones Server (`Hero, Intro, Location, Footer`) + islands `"use client"` (`Countdown` via `shared/hooks/useCountdown`, `GuestGreeting`, `WhatsAppRSVP`). Factory MUST delegar diseño a `templates/{id}/sections/*` y lógica a `shared/*`; MUST NOT hardcodear `basic-event-v1` como único branch. Si `templateId` null/unknown, MUST retornar null para `notFound()` upstream.

#### Scenario: Factory dispatches correct template
- GIVEN `template="editorial-calida-v1"` y `config` válido
- WHEN `getRenderer(templateId)` invoca secciones editoriales
- THEN renderiza order editorial (hero,intro,reserve...) no basic

#### Scenario: Factory null-safe
- GIVEN `template=null` o `"unknown"`
- WHEN factory resuelve
- THEN retorna null y `[slug]/page.tsx` hace `notFound()`

#### Scenario: RSC pure with islands throttled
- GIVEN factory renderiza `editorial-calida-v1`
- WHEN SSR + Client hidratan
- THEN Server renderiza Hero/Intro/Location/Footer; Client hidrata Countdown (throttled), GuestGreeting, RSVP sin convertir todo en Client

### Requirement: Template-Scoped Styling Contract
The system SHOULD scoping CSS por template via clase `.template-{id}`. `globals.css` MUST definir `:root` defaults + `.template-editorial-calida` overrides. Factory o page MUST aplicar clase en wrapper root. Tokens nuevos MUST tener fallback a `defaultTheme` si Zod envía null.

#### Scenario: Scoped tokens applied
- GIVEN wrapper `<div class="template-editorial-calida">`
- WHEN inspecciona `getComputedStyle`
- THEN `--bg-primary` editorial activo; sin clase aplica default basic

#### Scenario: Null theme fallback
- GIVEN `config.theme.bgPrimary = null`
- WHEN renderer resuelve style
- THEN usa `defaultTheme.bgPrimary #F7F5F0` no vacío
