# Motion Contract

Motion supports the selected `VisualSystem`; it never carries information, blocks interaction, or competes with scrolling. Honor `prefers-reduced-motion` by disabling decorative loops and entrance animation while retaining a complete static composition.

Defaults: one dominant animation per viewport, ambient loops at a restrained 2–6 seconds, and one-shot entrances only when they add hierarchy. Music is opt-in, never autoplay, and is added after the static experience works.
