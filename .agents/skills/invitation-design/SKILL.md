---
name: invitation-design
description: Create, revise, or audit digital event invitations through deterministic fact, visual, asset, implementation, and QA contracts. Use for XV, weddings, birthdays, and other digital invitations; use the Novi adapter only for Novi work.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "2.0"
---

# Invitation Design

Build invitations as a production system, not as a collection of visual suggestions. Preserve client facts, make design decisions explicit, and do not advance past a failed gate.

## Authority order

Resolve every conflict by this order. A lower level may refine but never contradict a higher one:

1. **Client facts and explicit requirements**
2. **Platform constraints**
3. **Row/theme contract**
4. **Global composition laws**
5. **Theme heuristics**
6. **Creative discretion**

Classify directives precisely: an **invariant** always holds; a **constraint** must be met; a **default** applies unless a higher authority says otherwise; a **heuristic** is a useful tendency; a **preference** breaks ties. Never phrase a heuristic as an invariant.

## Choose the operating mode

- **New invitation:** run the full gated pipeline in [core/qa.md](core/qa.md).
- **Existing invitation with a specific change:** inspect first, make an impact analysis, change only the affected contract/artifacts, then run targeted QA. Do not run unrelated visual refactors.
- **Existing invitation with a vague improvement request:** audit, prioritize the highest-value problems, improve them, then run QA.

Existing approved content, facts, assets, and intentional design decisions are preserved unless the requested change requires their modification.

## Required contracts

Create or inspect these five contracts before implementation. Read each linked reference when creating a new invitation; read only the affected contract for a targeted revision.

1. [Fact contract](core/facts.md): `facts` contain client-provided truth only; `preferences` contain wishes and constraints; `designPlan` contains derived creative decisions only.
2. [Visual contract](core/visual-system.md): select one theme row and materialize its `VisualSystem`. Row inheritance means reuse of its system—not identical section backgrounds.
3. [Asset contract](core/assets.md): create an asset manifest before sourcing or generating any asset.
4. [Implementation contract](core/implementation.md): core event information survives missing enhancement, JavaScript, media, or custom fonts.
5. [QA contract](core/qa.md): validate each pipeline gate and record failures before delivery.

For composition, responsive behavior, and motion, also read [core/composition.md](core/composition.md), [core/responsive.md](core/responsive.md), and [core/motion.md](core/motion.md). Select a row from [themes/visual-systems.md](themes/visual-systems.md); without a confirmed theme, use the neutral-pending system and propose—not assume—a direction.

For Novi, read [adapters/novi.md](adapters/novi.md) after the core contracts. Before writes, inspect the current Novi repository and verify each referenced path, schema, and API. In-flux documentation is descriptive, never authoritative.

## Delivery

Return the completed route/files and the five contracts (or concise locations for them), all pending fact fields, the selected theme row, asset manifest, QA report, and any platform contract verified. Do not claim completion with a critical QA failure.
