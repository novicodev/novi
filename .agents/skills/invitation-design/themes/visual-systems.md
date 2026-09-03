# Theme Visual Systems

Each row is a visual contract. The selected row supplies the complete system; fields not stated here are set deliberately in the invitation's `designPlan`, subject to the authority order.

| ID | Palette / surfaces | Typography | Motif + texture | Borders / spacing / motion |
|---|---|---|---|---|
| `neutral-pending` | cream `#f5eee9`, ink `#243044`, muted gold `#c9a84c`; allowed cream/ink; cream default | Playfair Display / DM Sans | no ambient; no theme motif; subtle paper texture optional | quiet rule; medium radius; spacious scale; static/soft only |
| `noche-estrellada` | navy `#0a1931`, gold `#c9a84c`, light `#eef4ff`, cream `#f5eee9`; navy/cream sequence | Playfair Display / DM Sans / Parisienne for name | seeded CSS stars, moons and shooting stars; optional rich rose corners | gold rule; spacious scale; restrained twinkle + shine |
| `jardin-rosas` | cream `#f5eee9`, navy `#0a1931`, dusty rose `#d9a4b0`, gold `#c9a84c`; cream/navy sequence | Playfair Display / DM Sans / Parisienne for name | SVG butterflies and diagonal rose corners; no unrelated ambient | hard offset `#eee6d4`; spacious scale; gentle butterfly motion |
| `lila-editorial` | pale lilac `#e8dff5`, plum `#7a5a8a`, cream `#f5eee9`, gold `#c9a84c`; lilac/cream/plum sequence | Playfair Display / DM Sans | no ambient; paper `feTurbulence` at low opacity | GoldenFrame inset `.45rem`; editorial scale; shine only |
| `petalo-rosado` | mauve `#b87f8d`, dusty `#d9a4b0`, champagne `#e5c39a`, ivory `#f5eee9`, ink `#4a2d3a`; mauve/ivory sequence | Playfair Display / DM Sans / Parisienne for name | no ambient and no corner PNG | hard offset `#ecd5c2`; romantic scale; soft shine |
| `tierra-cancion` | espresso `#4c2d1f`, terracotta `#b07b5c`, sand `#dccdb4`, olive `#96702b`, cream `#f8f3ea`; espresso/cream sequence | Playfair Display / DM Sans | faint CSS musical-note field only | terracotta-to-sand rule; warm scale; minimal motion |
| `playa-bayou` | deep green `#2d4a3a`, sage `#8fa98a`, sand `#d9c9a4`, cream `#f5eee9`, gold `#c9a84c`; sand/cream/green sequence | Playfair Display / DM Sans | faint seeded CSS/SVG leaf field; optional paired leaf corners | sand hard offset; open scale; soft leaf drift |

## Asset preferences by row

- `noche-estrellada`: CSS stars/gradients first; generated rich corner only when it adds clear value.
- `jardin-rosas`: SVG butterflies; generate only complex multi-rose corners.
- `lila-editorial`, `petalo-rosado`, `tierra-cancion`: CSS-first; normally zero PNG decoration.
- `playa-bayou`: SVG leaves with CSS fallback; generate only a genuinely richer leaf asset.

These are preferences, not permission to bypass the asset manifest or the global decoration budget.
