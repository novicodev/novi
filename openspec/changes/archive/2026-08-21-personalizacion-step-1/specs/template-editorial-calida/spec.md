# Delta for template-editorial-calida

## MODIFIED Requirements

### Requirement: Theme Tokens Editorial-Calida

The system MUST exponer los mismos 7 colores + 2 fonts para `editorial-calida-v1`:

| Token | Value | Var |
|-------|-------|-----|
| bg-primary | #F7F5F0 | --bg-primary |
| bg-surface | #FFFFFF | --bg-surface |
| text-main | #3B2E2B | --text-main |
| text-muted | #6E5A44 | --text-muted |
| brand-primary | #4A5D36 | --brand |
| accent-gold | #D4AF37 | --accent-gold |
| accent-burgundy/pink | #6B1D2F/#F8E2E2 | --accent-burgundy/--accent-pink |

La resolución MUST ser config-driven: `wrap()` inyecta en el wrapper root `.template-editorial-calida` el objeto generado por `themeVars(config.theme ?? defaultTheme)` — vars wrapper-injected, no stylesheet. MUST NOT declarar el bloque de tokens en `globals.css` (conserva noise `body::before` opacity .035 + pointer-events:none). Fonts Playfair Display (serif headings) + DM Sans via `next/font/google` `display:swap`: tras eliminar el self-reference `--font-serif: var(--font-serif)` de globals.css, Playfair MUST aplicar efectivamente a headings serif (hoy silenciosamente deshabilitado por el ciclo CSS). Cambio visible declarado: los tokens editoriales almacenados en DB, hoy ignorados, pasan a aplicar — filas con valores ≠ defaults cambian apariencia (es la corrección, no una regresión). Basic no consume ninguna var editorial.
(Previously: tokens fijados por stylesheet globals.css bajo `.template-editorial-calida`; config.theme editorial ignorado; Playfair no-op por self-referencing custom property.)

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
