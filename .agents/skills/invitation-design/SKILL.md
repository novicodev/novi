---
name: invitation-design
description: Design judgment for digital event invitations - art direction, narrative and rhythm, use of references, confirmed facts, accessibility and quality. Use it to audit, critique, improve or revise an existing invitation, and for weddings, birthdays and other events. For a new XV invitation in Novi start with crear-invitacion, which reads the parts it needs from here.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "4.0"
---

# Invitation Design

Design the best experience for this event first. Only then determine which parts are already built well. Design directs implementation, not the other way around.

## Where to start

| Work | Path |
| --- | --- |
| New XV invitation for Novi | `crear-invitacion` (idea → moving prototype → Emilio's choice), then `llevar-a-novi`. They read the guides below; do not run this workflow as well |
| Targeted revision | Inspect the rendered result first. Change only the affected facts, design or code, preserve unrelated intent, then run QA proportional to the change |
| Audit or open-ended improvement | Inspect the rendered result and the implementation, rank the most consequential problems, then use the relevant guides |
| Any other event | The workflow below. In Novi, keep the same gate: prototype → human approval → integration |

These skills work in any agent. When a capability is missing, hand over the written request or state what was not checked.

## Non-negotiable boundaries

- Keep `facts`, `preferences`, and `designPlan` separate. Never invent a fact or silently upgrade a preference into one. Read [core/facts.md](core/facts.md).
- Contracted capabilities, factual accuracy, accessibility, consent, licensing, and platform safety are hard constraints. Creative freedom applies to design, not truth.
- Sparse input does not block a design draft. Mark what is unresolved and what must be confirmed before publication.
- A successful build is not evidence that the design is finished.

Resolve conflicts in this order: confirmed facts and explicit requirements; contracted capabilities and safety; verified platform constraints; approved creative direction; implementation conventions; library availability and heuristics.

## Workflow

1. **Input:** separate facts, preferences, capabilities, gaps, and conflicts.
2. **Creative Direction:** [core/creative-direction.md](core/creative-direction.md).
3. **Section Choreography:** [core/section-choreography.md](core/section-choreography.md).
4. **The four questions** in the creative direction guide. When comparing with precedent, read [references/corpus-lessons.md](references/corpus-lessons.md) now, not while generating the idea.
5. **Implementation:** [core/implementation.md](core/implementation.md). Only now look at existing components and plan assets.
6. **Review and QA:** render, look, refine, and verify with [core/qa.md](core/qa.md).

For any write to Novi, read [adapters/novi.md](adapters/novi.md) first.

## Delivery

Report the direction, the choreography, what changed after looking at it, unresolved facts, and QA evidence. Do not claim completion while a critical factual, visual, interaction, responsive, accessibility, or technical failure remains.
