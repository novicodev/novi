---
name: invitation-design
description: Create, revise, or audit distinctive digital event invitations while protecting confirmed facts, accessibility, responsive behavior, and technical reliability. Use for XV, weddings, birthdays, and other digital invitations; use the Novi adapter for Novi work.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "3.1"
---

# Invitation Design

Design the best experience for this event first. Only then determine which parts are already built well.

## Non-negotiable boundaries

- Keep `facts`, `preferences`, and `designPlan` separate. Never invent or silently upgrade a preference into a fact. Read [core/facts.md](core/facts.md).
- Treat the brief as the input currently available, not as a completed Novi onboarding artifact. Sparse input does not by itself block a design draft.
- Contracted capabilities, factual accuracy, accessibility, consent, licensing, and platform safety remain hard constraints. Creative freedom applies to design, not truth.
- Existing approved facts, assets, and intentional decisions survive targeted revisions unless the request requires changing them.
- A successful build is not evidence that the design is finished.

Resolve conflicts in this order: confirmed facts and explicit requirements; contracted capabilities and safety; verified platform constraints; approved creative direction; implementation conventions; library availability and heuristics. Components and corpus precedent never outrank the event concept.

## Operating modes

- **New invitation:** follow the complete workflow below.
- **Sparse-input draft:** follow the new-invitation workflow with known facts and preferences, omit or mark unresolved capabilities, and report what must be confirmed before dependent features or publication.
- **Targeted revision:** inspect first, identify the affected facts/design/implementation, preserve unrelated intent, then run visual and technical QA proportional to the change.
- **Open-ended improvement or audit:** inspect the rendered result and implementation, prioritize the most consequential problems, then use the relevant stages below.

## New-invitation workflow

Do not reorder the first five stages:

1. **Available input:** separate confirmed facts, preferences, known or unknown capabilities, missing data, and conflicts. A completed onboarding is not required.
2. **Creative Direction:** read [core/creative-direction.md](core/creative-direction.md) and produce the required brief creative artifact.
3. **Section Choreography:** read [core/section-choreography.md](core/section-choreography.md) and design the experience across sections.
4. **Creative Quality Gate:** apply both originality gates. Revise the direction if either fails.
5. **Component Strategy:** only now read [core/component-strategy.md](core/component-strategy.md) and, when working in Novi, inspect `src/invitations/library/catalog.ts`.
6. **Implementation Architecture:** establish meaningful component boundaries and data flow using [core/implementation.md](core/implementation.md).
7. **Implementation:** build the resilient experience; plan real asset needs with [core/assets.md](core/assets.md).
8. **Visual Review:** render, inspect, critique, and refine using [core/visual-review.md](core/visual-review.md).
9. **Verification:** run the factual, interaction, accessibility, responsive, performance, and technical gates in [core/qa.md](core/qa.md).

The catalog must not be consulted during Creative Direction or Section Choreography. Availability is an implementation concern, not a source of concepts.

For cinematic or scroll-driven invitations, read [core/cinematic-motion.md](core/cinematic-motion.md) during Section Choreography and use its review procedure during Visual Review. Keep technology selection after the creative quality gates; ordinary invitations do not need this extension.

## Creative quality gates

Before Component Strategy, answer with evidence from the creative artifact and choreography:

1. If colors, typography, names, and photographs were swapped, could this pass as a generic landing page?
2. Does its structure, composition, rhythm, or sequence resemble earlier Novi invitations without a reason derived from this brief?

If either answer is yes, return to Creative Direction. Reusing a pattern is valid when it solves a real need; unconsciously reproducing the corpus is not.

When comparison with precedent is needed, read [references/corpus-lessons.md](references/corpus-lessons.md) during this gate—not while generating the initial direction.

## Novi

For Novi work, read [adapters/novi.md](adapters/novi.md) before writes. Verify live paths, schemas, actions, publication rules, and the component catalog. The repository copy at `.agents/skills/invitation-design/` is the canonical skill; never hand-edit an installed discovery copy.

## Delivery

Report the creative artifact, choreography, component decisions, meaningful refinements after inspection, unresolved facts/placeholders, and QA evidence. Do not claim completion while a critical factual, visual, interaction, responsive, accessibility, or technical failure remains.
