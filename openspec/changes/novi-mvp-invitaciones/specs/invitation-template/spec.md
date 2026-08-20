# invitation-template Specification

## Purpose
Registro tipado de templates y definición de `basic-event-v1`. Prueba de extensibilidad sin tabla `templates` y contrato Zod compartido con el renderer puro.

## Requirements

### Requirement: Typed Template Registry (String Key)
The system MUST expose `const templateRegistry = { "basic-event-v1": BasicEventTemplate } as const` con `TemplateId = keyof typeof templateRegistry`. Event `template TEXT` MUST resolver vía registry en código, no vía FK.

#### Scenario: Resolve template for renderer
- GIVEN `event.template="basic-event-v1"`
- WHEN `InvitationRenderer` resuelve `templateRegistry[event.template]`
- THEN retorna `sections` y `defaultConfig` tipados sin query DB

#### Scenario: Unknown key handled gracefully
- GIVEN `template="not-registered"`
- WHEN se resuelve
- THEN retorna `null` y la UI muestra `notFound()` sin crash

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
The system MUST centralizar `InvitationConfigSchema = z.object({ event, hero, countdown, gallery, location, rsvp, theme })` en `lib/validation/invitation.ts` e inferir `type InvitationConfig = z.infer<typeof InvitationConfigSchema>`. Toda validación MUST importar de ahí.

#### Scenario: Editor and publish share schema
- GIVEN `InvitationConfigSchema` actualizado con `theme`
- WHEN editor y `publishEvent` importan
- THEN ambos validan idéntico contrato sin duplicación

#### Scenario: Gallery constraints validated by Zod
- GIVEN `gallery.images` con 13 URLs
- WHEN valida `InvitationConfigSchema`
- THEN falla con `GALLERY_LIMIT_EXCEEDED` (máx 12)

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
