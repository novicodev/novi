# Delta for invitation-template

## Purpose (updated)

Registro tipado de templates y definición de `basic-event-v1` + `editorial-calida-v1` + `elegante-v1`. Prueba de extensibilidad sin tabla `templates` y contrato Zod compartido con renderer puro y factory RSC + islands. Source of truth actualizado vía `novi-template-editorial-calida` (2026-08-21) y `personalizacion-step-1` (2026-08-21): registry data-only como fuente única de superficies admin, factory genérica iterando `renderOrder`, styling config-driven vía `themeVars`. Actualizado vía `novi-landing-editorial` (2026-08-23): ciclo de la variable Geist declarado (literal colgante kept-as-is en registry data, placeholder del editor `"Georgia, serif"`). Actualizado vía `novi-component-definition-layer` (2026-08-27): `config_version` embebida en el blob con migrador puro forward-only y evolución de schema estrictamente aditiva (ver ADR-0006). Actualizado vía `novi-template-3-demo` (2026-08-27): registry 3 ids (`elegante-v1` demo); parity/CHECK notes corregidos; añadir template incluye migración CHECK pre-rows.

## MODIFIED Requirements

### Requirement: Typed Template Registry (String Key)

The system MUST expose `const templateRegistry = { "basic-event-v1": BasicEventTemplate, "editorial-calida-v1": EditorialCalidaTemplate, "elegante-v1": EleganteV1Template } as const` con `TemplateId = keyof typeof templateRegistry`. Event `template TEXT` MUST resolver vía registry en código, no vía FK. Registry MUST ser fuente única para renderer factory y validación.
(Previously: registry con 2 entradas.)

#### Scenario: Resolve template for renderer

- GIVEN `event.template="basic-event-v1"`, `"editorial-calida-v1"` o `"elegante-v1"`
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

#### Scenario: Add template with pre-rows CHECK migration

- GIVEN nueva entrada `"elegante-v1"` en `templateRegistry`
- WHEN se despliega
- THEN eventos pueden usar el nuevo key sin ALTER de columnas ni tabla `templates`; la migración CHECK pre-rows actualiza `events_template_check`
(Previously: "Add second template without migration"; ejemplo `"elegant-v1"` mal escrito; "sin ALTER TABLE".)

### Requirement: TemplateIdSchema ↔ Registry Parity Guard

`TemplateIdSchema` MUST permanecer `z.enum` estático (literal inference intacta). Un test MUST afirmar `Object.keys(templateRegistry)` ≡ `TemplateIdSchema.options`; la deriva MUST fallar `pnpm test`. CHECK de DB actualizado por migración pre-rows al añadir un template (ver `event-management`).
(Previously: "CHECK de DB sin cambios.")

#### Scenario: Parity green

- GIVEN enum y registry sincronizados
- WHEN corre el parity test
- THEN pasa

#### Scenario: Drift caught

- GIVEN template nuevo solo en registry
- WHEN corre `pnpm test`
- THEN falla nombrando el drift

### Requirement: Declared Font-Variable Lifecycle (post novi-landing-editorial)

Tras retirar el import `Geist` del root layout (`novi-landing-editorial`), la variable `--font-geist-sans` MUST considerarse inexistente. El literal de registry data `defaultTheme.fontFamily = "var(--font-geist-sans)"` (`src/templates/basic-event-v1/theme.ts`) MUST permanecer tal cual (kept-as-is): `src/templates/**` está fuera de alcance por la boundary ADR-0002; tiene cero consumidores runtime verificados; y con la variable sin definir la declaración resulta invalid-at-computed-value-time, de modo que `font-family` hereda la fuente base reparada del documento (Instrument Sans) — subsumido por el cambio visible ya declarado de reparación de tipografía base, sin ninguna otra mutación visual. El input "Fuente" del editor admin (`EditorClientWrapper.tsx`) MUST presentar como placeholder un ejemplo neutro válido (`Georgia, serif`) en lugar de la referencia muerta. Los tests MUST NOT asumir que `--font-geist-sans` existe.

#### Scenario: Dangling literal inherits repaired base font

- GIVEN `basic-event-v1` con `defaultTheme.fontFamily="var(--font-geist-sans)"` y la variable sin definir
- WHEN renderiza una invitación en ruta defaults
- THEN la font-family inválida hereda la base documental (Instrument Sans); sin crash y sin otro cambio visual

#### Scenario: Registry data stays untouched

- GIVEN `src/templates/basic-event-v1/theme.ts`
- WHEN aplica el cambio
- THEN el literal permanece idéntico (boundary ADR-0002: `src/templates/**` fuera de alcance)

#### Scenario: Editor placeholder shows valid example

- GIVEN el input "Fuente" del editor `/admin/events/[id]/edit`
- WHEN inspecciona su placeholder
- THEN muestra `"Georgia, serif"` y ya no `"var(--font-geist-sans)"`

#### Scenario: No hidden dependency on the dead var

- GIVEN las suites de contratos y parity tests
- WHEN corren post-cambio
- THEN pasan sin requerir `--font-geist-sans`; `TemplateIdSchema.options` ≡ `["basic-event-v1","editorial-calida-v1","elegante-v1"]`
(Previously: pin de 2 ids.)