# Implementation Architecture

Architecture materializes the approved Creative Direction and Section Choreography. It must not simplify the concept merely to fit existing components.

## Component boundaries

The route entrypoint or `index.astro` should primarily compose the experience. Extract a section or unit when it owns meaningful visual identity, layout responsibility, behavior, data transformation, or an independently testable concern. Keep trivial wrappers local or inline; more files are not automatically better.

Prefer event-local components when the direction needs a specific composition. Shared code is most valuable for stable behavior, data normalization, accessibility mechanics, and genuinely repeated visual primitives.

## Resilient baseline

Confirmed event information must remain usable without custom fonts, decorative assets, media playback, motion, or client-side JavaScript. Provide appropriate fallbacks:

- unreadable or missing hero media becomes an intentional surface with legible copy;
- missing decoration disappears without leaving a layout hole;
- unavailable audio is absent or disabled and never autoplays;
- an unavailable countdown leaves the confirmed date/time visible;
- missing gallery items are omitted;
- pending map or RSVP data never creates a broken active control.

## Responsive, accessibility, and motion

Design breakpoints around composition failures, not a predetermined device width. Inspect narrow, wide, and risky intermediate layouts for crop, hierarchy, reading order, touch targets, focus, overflow, and decorative collisions.

Use semantic markup, valid language metadata, readable contrast, visible focus, keyboard-operable interactions, meaningful alternative text, and appropriately sized targets. Decorative layers must not intercept interaction or pollute assistive output.

Motion should reinforce the concept and hierarchy. It must not carry essential information, block interaction, compete with reading, or ignore `prefers-reduced-motion`. Music is opt-in.

## Avoid configuration-shaped creativity

Do not create a universal renderer, page builder, or section DSL merely to express one invitation. Do not replace authored composition with a list such as `Hero A + Details B + RSVP A`.

If implementation conventions conflict with the approved direction, reconsider the boundary or keep the composition local before weakening the design.
