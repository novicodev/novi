# Corpus Lessons

Use this reference when an earlier invitation can illuminate a design decision. The corpus is evidence, not a default distribution to reproduce.

## What the audit showed

Several Danna, Lussiana, Salomé, Milagro, and Catalina implementations share a near-identical sequence: ceremonial hero, intimate message, date/countdown, venue, detail cards, RSVP, photo area, and closing. Palette and motif changes often disguise the same scale, alignment, copy rhythm, and surface alternation. This is a warning against unconscious repetition, not a recommended archetype.

Many standalone Astro invitations also place markup, styles, and interaction in one large `index.astro`. That structure made section-level refinement and reuse harder. Prefer boundaries based on visual or functional responsibility while avoiding trivial wrapper components.

## References worth studying

### Sara Puerta / XV editorial sequence

The modular XV project demonstrates asymmetrical editorial grids, meaningful changes of scale, oversized typographic information, full-bleed photography, and section components with distinct visual responsibilities. Study how the rhythm changes; do not copy its order or turn its sections into reusable compositions without promotion review.

### Susana / Sara Valentina card-led experience

The dark, rose-toned card sequence is more event-specific than the common light-section stack. Study how a strong container concept changes the entire experience, while noting that its monolithic implementation should not be copied.

### Novi `editorial-calida-v1`

Its separation of section components and shared behavior is useful. Its repeated centered headings, divider grammar, static `renderOrder`, and pending photo section show how a coherent template can still flatten choreography. Treat its Reserve and opening treatments as references, not universal recipes.

## How to use precedent

Extract a principle—such as scale contrast, a photographic interruption, a restrained utility pattern, or an intimate transition—and re-derive it from the current brief. Do not inherit typography, colors, motif counts, section order, or copy simply because they recur in the corpus.

During the corpus-differentiation gate, name any meaningful similarity and the brief-derived reason for keeping it. If there is no reason, redesign the sequence.
