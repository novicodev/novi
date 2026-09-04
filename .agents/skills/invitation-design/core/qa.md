# Final QA

QA is the final verification after the visual review loop; it does not replace that loop. Record failures, fixes, remaining pending facts, and evidence.

A sparse-input design can pass draft QA while remaining not ready to publish. Grade only implemented and contracted capabilities; report missing prerequisites instead of treating every absent optional feature as a defect.

## Effective pipeline

`Brief → Creative Direction → Section Choreography → Creative Quality Gate → Component Strategy → Implementation Architecture → Implementation → Render/Preview → Inspect → Critique → Refine → Verify`

Do not advance to Component Strategy until the creative artifact and choreography pass both originality gates. Do not treat a successful build as visual approval.

## Release gates

### Factual correctness

- Names, spelling, date, time, timezone, venue, address, contacts, dress code, gifts, music, links, guest identity, and supplied copy match confirmed sources.
- Unknown facts remain unknown and semantic pending markers are accurate.
- Optional absent capabilities do not create misleading content.
- Draft-ready and publication-ready status are stated separately when facts or capabilities remain unresolved.

### Visual quality, originality, and emotional fit

- The creative artifact is visible in the rendered result.
- Signature Moments remain legible and memorable rather than being flattened during implementation.
- The invitation passes the generic-landing and corpus-differentiation gates.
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
