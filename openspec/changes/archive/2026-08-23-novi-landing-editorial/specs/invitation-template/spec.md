# Delta for invitation-template

> Delta DE DECLARACIÓN (doc-review §5.3 + §6 item 6): ningún requisito existente se vuelve falso — doc-review §3.3 verificó que nada exige la existencia de `--font-geist-sans` y registry/compose/themeVars/schema quedan intactos. Por eso es ADDED (comportamiento declarado nuevo), no MODIFIED: copiar un bloque MODIFIED alteraría texto vigente sin razón. Ubicación en este capability: posee el dato registry colgante (`basic-event-v1/defaultTheme.fontFamily`) y el contrato del token `theme.fontFamily` cuyo placeholder de editor se corrige; agrupar ambas declaraciones del ciclo Geist en un solo delta evita partir una decisión entre capabilities.

## ADDED Requirements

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
- THEN pasan sin requerir `--font-geist-sans`; `TemplateIdSchema.options` ≡ `["basic-event-v1","editorial-calida-v1"]`
