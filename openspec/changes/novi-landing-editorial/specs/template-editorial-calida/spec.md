# Delta for template-editorial-calida

> Delta PROSA-ONLY (doc-review §3.6 / §6 item 5): la única sentencia afectada es la enumeración de fonts del requisito "Theme Tokens Editorial-Calida". Al retirarse `DM_Sans` del layout en esta change (cero consumidores verificados), la enumeración "Playfair Display + DM Sans" y el encabezado "+ 2 fonts" quedarían factualmente falsos. Comportamiento: MODIFIED = ninguno — ningún escenario dependía de DM Sans; los 4 escenarios se copian intactos. El MUST de Playfair queda sin cambios.

## MODIFIED Requirements

### Requirement: Theme Tokens Editorial-Calida

The system MUST exponer los mismos 7 colores + 1 font propia para `editorial-calida-v1`:

| Token | Value | Var |
|-------|-------|-----|
| bg-primary | #F7F5F0 | --bg-primary |
| bg-surface | #FFFFFF | --bg-surface |
| text-main | #3B2E2B | --text-main |
| text-muted | #6E5A44 | --text-muted |
| brand-primary | #4A5D36 | --brand |
| accent-gold | #D4AF37 | --accent-gold |
| accent-burgundy/pink | #6B1D2F/#F8E2E2 | --accent-burgundy/--accent-pink |

La resolución MUST ser config-driven: `wrap()` inyecta en el wrapper root `.template-editorial-calida` el objeto generado por `themeVars(config.theme ?? defaultTheme)` — vars wrapper-injected, no stylesheet. MUST NOT declarar el bloque de tokens en `globals.css` (conserva noise `body::before` opacity .035 + pointer-events:none). Fonts: Playfair Display (serif headings) via `next/font/google` `display:swap` es la única font propia del template — tras eliminar el self-reference `--font-serif: var(--font-serif)` de globals.css, Playfair MUST aplicar efectivamente a headings serif. DM Sans fue retirado del layout en `novi-landing-editorial` (cero consumidores verificados; ninguna sección editorial lo usaba): el body hereda la fuente base reparada del documento (Instrument Sans). Cambio visible declarado: los tokens editoriales almacenados en DB, hoy ignorados, pasan a aplicar — filas con valores ≠ defaults cambian apariencia (es la corrección, no una regresión). Basic no consume ninguna var editorial.
(Previously: la oración de fonts enumeraba «Playfair Display + DM Sans via next/font/google display:swap» y el encabezado decía «+ 2 fonts»; `novi-landing-editorial` retira DM Sans — cero consumidores — dejando a Playfair como única font propia del template.)

#### Scenario: Tokens resolve via wrapper injection

- GIVEN `editorial-calida-v1/defaultTheme` completo
- WHEN `wrap()` aplica themeVars sobre `.template-editorial-calida`
- THEN computed styles exponen `--bg-primary:#F7F5F0` etc.; Hero/Intro consumen `var(--bg-primary)`

#### Scenario: Stored tokens now apply

- GIVEN fila editorial con `bgPrimary="#123456"` almacenado
- WHEN renderiza la página pública
- THEN usa `#123456`, no el hardcode anterior (comportamiento nuevo intencional)

#### Scenario: Playfair applies once cycle fixed

- GIVEN layout carga `Playfair_Display({variable:'--font-serif', display:'swap'})`
- WHEN la página renderiza headings serif
- THEN font-serif resuelve a Playfair (sin self-reference invalidante); sin `@import googleapis`

#### Scenario: No leak to basic

- GIVEN evento `basic-event-v1`
- WHEN verifica estilos
- THEN ninguna var editorial definida por el wrap editorial le afecta; basic lee `config.theme` inline por sección (`--invitation-primary` era var muerta sin consumidores y sale del contrato)
