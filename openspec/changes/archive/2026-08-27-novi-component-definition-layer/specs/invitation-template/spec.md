# Delta for invitation-template

## MODIFIED Requirements

### Requirement: InvitationConfigSchema Single Source

The system MUST centralizar `InvitationConfigSchema = z.object({ event, hero, countdown, gallery, location, rsvp, theme, intro?, photoShare?, musicUrl?, config_version })` en `lib/validation/invitation.ts` e inferir `type InvitationConfig = z.infer<typeof InvitationConfigSchema>`. Toda validación MUST importar de ahí. `config_version` MUST ser `z.number().int().default(1)` en la raíz: blobs sin versión validan con `1`. `themeSchema` MUST extender a 11 tokens editoriales todos `z.string().nullable().optional()`: `primaryColor, secondaryColor, fontFamily, bgPrimary, bgSurface, textMain, textMuted, brandPrimary, accentGold, accentBurgundy, accentPink`. Subsistemas opcionales `intro: {story, guestLabel}`, `photoShare: {url, pending}`, `musicUrl: string|null` MUST ser `nullable().optional()` con defaults en template, MUST NOT romper validación `basic-event-v1`. `publishableSchema` MUST permanecer `event.date && hero.title.trim()` únicamente.
(Previously: pinned shape without `config_version`.)

#### Scenario: Editor and publish share schema

- GIVEN `InvitationConfigSchema` actualizado
- WHEN editor y `publishEvent` importan
- THEN ambos validan idéntico contrato sin duplicación; basic sin nuevos campos pasa

#### Scenario: Gallery constraints validated by Zod

- GIVEN `gallery.images` con 13 URLs
- WHEN valida `InvitationConfigSchema`
- THEN falla con `GALLERY_LIMIT_EXCEEDED` (máx 12)

#### Scenario: Extended theme nullable backwards compatible

- GIVEN `draft_config` existente con `theme:{primaryColor:"#111827"}`
- WHEN valida contra el schema
- THEN pasa (campos nuevos undefined/null válidos por `nullable().optional()`)

#### Scenario: Guest/music optional

- GIVEN `config.intro.guestName` o `musicUrl` ausentes
- WHEN valida
- THEN pasa; `publishableSchema` no los exige

#### Scenario: Un-versioned blob defaults to 1

- GIVEN un blob persistido sin `config_version`
- WHEN parsea
- THEN pasa con `config_version=1`

### Requirement: Backward Compatibility Invariant

The schema MUST evolucionar solo ADITIVAMENTE: toda key raíz nueva MUST ser `.optional()` o llevar `.default()`, de modo que blobs existentes MUST seguir validando y renderizando sin migración de DB y sin cambio de forma jsonb. Las formas de columna MUST NOT cambiar (sin ALTER TABLE para config). Cambios no-aditivos (remover/renombrar keys) MUST venir acompañados de un bump de `config_version` más un caso de migrador antes de mergear.
(Previously: schema frozen — MUST NOT change `InvitationConfigSchema` in any way; no migrations of any kind.)

#### Scenario: Blob renders identically

- GIVEN blob previo sin `config_version` (theme parcialmente null)
- WHEN el migrador procesa y renderiza en ruta defaults
- THEN validación pasa con `config_version=1`; markup byte-idéntico (gate lint+tsc+build)

#### Scenario: Additive key non-breaking

- GIVEN un blob viejo almacenado
- WHEN el schema agrega `config_version` (default 1)
- THEN la validación pasa sin backfill de datos ni migración

#### Scenario: Breaking change gated

- GIVEN una propuesta de remover/renombrar una key
- WHEN se revisa
- THEN MUST rechazarse sin bump de `config_version` + caso de migrador (forward-only chain afirmado en tests del migrador)
