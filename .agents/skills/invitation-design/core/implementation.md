# Implementation

Implementation materializes the approved direction and choreography. If a convention conflicts with them, reconsider the boundary or keep the piece local before weakening the design.

## Components

Look at what exists only after the direction and the four questions. Availability is evidence about production, not a source of concepts. For each need:

- **Reuse** when a piece already has the responsibility and does not distort the design.
- **Adapt or wrap** when the behavior is useful but the look must be local.
- **Create local** when the direction needs a new section, transition, or composition.

Share stable behavior: data normalization, countdown, RSVP, accessibility mechanics, visual primitives that truly repeat. Keep compositions local. A component that needs many visual props to express different concepts is abstracting composition, and its boundary is wrong. Do not build a universal renderer, page builder, or section DSL to express one invitation.

In a component catalog, `composition` entries with `status: reference` are for study, not for import; `importable` means the code exists, not that it should be chosen. Promote something to shared code only after it has shipped, has another credible use, excludes event-specific facts and assets, and has a small API that passes QA.

Extract a unit when it owns visual identity, layout, behavior, data transformation, or something worth testing alone. More files are not automatically better.

## Assets

Plan assets once their purpose is known. For each one that ships, record its purpose, source and license or client ownership, where it appears, crop, format and weight, and fallback. Choose between code, an existing asset, a licensed one, or a generated one by fidelity, rights, maintenance, and performance.

Never generate substitutes for client photographs or silently replace them. Generated imagery must not imply a real person, place, relationship, or event detail the client did not supply. Omit unused assets.

## Resilient baseline

Confirmed information stays usable without custom fonts, decorative assets, media, motion, or client-side JavaScript:

- missing hero media becomes an intentional surface with legible copy;
- missing decoration or gallery items leave no hole;
- audio is opt-in, never autoplays, and is absent when unavailable;
- the confirmed date stays visible without the countdown;
- pending map or RSVP data never creates a broken control.

## Responsive, accessible, and light

- Set breakpoints where the composition fails, not at a predetermined width. Check narrow, wide, and risky intermediate layouts for crop, hierarchy, reading order, touch targets, focus, overflow, and collisions.
- Use semantic markup, language metadata, readable contrast, visible focus, keyboard-operable controls, and meaningful alternative text. Decoration neither blocks interaction nor reaches assistive technology.
- Respect `prefers-reduced-motion`. Motion never carries essential information or competes with reading.
- Choose the smallest technology that expresses the choreography. A new dependency needs a stated benefit and explicit approval.
