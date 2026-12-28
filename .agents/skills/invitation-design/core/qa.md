# Review and QA

First look and refine; then verify. Record the consequential issues found, what was refined, remaining pending facts, and evidence.

A sparse-input design can pass draft QA while remaining not ready to publish. Grade only implemented and contracted capabilities; report missing prerequisites instead of treating every absent optional feature as a defect.

## Look before you verify

`Render → Inspect → Critique → Refine → Inspect again`

When rendering tools are available, looking is mandatory. If they are not, say that the visual review is incomplete; do not infer quality from source code or a clean build.

Inspect the whole sequence at narrow and wide sizes, plus the widths where layout or crop changes. Look at transitions at the start, middle, and end, and scroll in both directions: pictures of finished sections do not show rhythm. Exercise the interactions needed to see the real experience.

Look for:

- flat composition, weak hierarchy, or a template-builder feel;
- every section with the same scale, alignment, density, or intensity, and no rest;
- abrupt, mechanical, or absent transitions;
- decoration that is arbitrary, cumulative, or obstructive;
- clipped or repetitive typography, accidental dead space, exhausting density;
- poor photographic crop, focal point, quality, or color relationship;
- mobile layouts that merely stack desktop cards.

Relate each problem to the direction, the choreography, or the guest's experience, not to taste alone. If the result is mediocre, or one of the four questions of the creative direction fails in front of it, revise and render again.

## Release gates

### Factual correctness

- Names, spelling, date, time, timezone, venue, address, contacts, dress code, gifts, music, links, guest identity, and supplied copy match confirmed sources.
- Unknown facts remain unknown and semantic pending markers are accurate.
- Optional absent capabilities do not create misleading content.
- Draft-ready and publication-ready status are stated separately when facts or capabilities remain unresolved.

### Visual quality, originality, and emotional fit

- The premise is felt in the rendered result, and its memorable moments remain memorable.
- The four questions of the creative direction have good answers.
- Copy read aloud has no unintended double meaning where the guests live.
- Hierarchy, rhythm, photography, typography, surfaces, ornamentation, and transitions fit the event.

### Responsive and interaction quality

- Representative narrow, wide, and risky intermediate layouts were inspected.
- No accidental overflow, clipping, collision, unusable crop, inaccessible target, or broken reading order remains.
- RSVP, maps, gallery, music, guest personalization, links, and other contracted interactions behave correctly and degrade safely.

### Accessibility and performance

- Keyboard/focus behavior, contrast, semantics, alternative text, reduced motion, and control labels are appropriate.
- Images and media use sensible dimensions, formats, loading, and fallbacks.
- Decoration does not block content or interaction.

### Technical correctness

- Relevant type, lint, unit, integration, build, and browser checks pass for the changed surface.
- Public routes and publication state are verified rather than inferred.

## Family embarrassment check

Before delivery ask: what error would be embarrassing for the family to discover before or during the event? Check especially incorrect facts, dead RSVP/map links, broken guest personalization, intrusive audio, poor photo crops, unreadable mobile composition, and client-only placeholders leaking publicly.

For targeted revisions, preserve unrelated approved facts, assets, interactions, and intentional design decisions, then run affected gates plus a regression check.
