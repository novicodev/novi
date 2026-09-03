# Composition Contract

## Invariants

- One primary motif per section or card at most.
- Per viewport: at most two corner decorations, one ambient texture/field, and one dominant animation.
- Decorative layers sit below content, have `pointer-events: none`, and are `aria-hidden="true"`.
- Decorations frame the focal point and may never obstruct content or require a z-index battle for legibility.
- Empty space is compositional material; do not fill it automatically.

## Defaults and heuristics

- Default to an alternating allowed-surface sequence, not to borders as the sole section separator.
- Prefer opposing diagonal corners and partial edge clipping for organic motifs when the chosen row allows corners.
- Keep ambient placement deterministic (seeded) rather than random per visit.
- Remove decoration in this order when overloaded: duplicate motifs, secondary corners, ambient animation, separators. Keep readable information and intentional structural shadows.

Warning signs: more than three hues in view, visual overlap with text/actions, more than two decorative image files per section, or repeated high-emphasis gold/gradient treatments.
