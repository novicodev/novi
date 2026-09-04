# Component Strategy

Begin only after Creative Direction, Section Choreography, and both creative quality gates pass. In Novi, read `src/invitations/library/catalog.ts` now—not earlier.

For each implementation need, choose deliberately:

- **Reuse:** an existing piece already matches the required responsibility and does not distort the design.
- **Adapt or wrap:** behavior is useful but the invitation needs a local visual treatment or composition.
- **Create local:** the direction needs a new section, transition, or high-identity composition.

Library availability is evidence about production capability, not a boundary on the concept.

## Library levels

- **Primitive:** a small visual or interaction building block.
- **Pattern:** a recurring functional need, preferably with stable behavior separated from presentation.
- **Composition:** a high-identity arrangement. Treat these conservatively.

A catalog entry with `level: composition` and `status: reference` is study material. Learn from its hierarchy, scale, rhythm, or media relationship; do not assume it should be imported or copied. Promotion to a reusable composition is a later, deliberate decision.

Catalog statuses describe present confidence:

- **`stable`:** production-proven for the documented responsibility; still inspect fit.
- **`candidate`:** usable evidence whose API, visual coupling, accessibility, or second use is not yet settled.
- **`reference`:** study-only precedent, not an import recommendation.
- **`deprecated`:** retained for migration or traceability; do not select for new work.

`availability: importable` means code exists, not that it should be chosen. `availability: study-only` prohibits treating the entry as an implementation dependency.

## Anti-template and prop-driven design rule

If a component needs numerous visual props to represent substantially different creative concepts, it is probably abstracting composition rather than behavior.

Prefer to:

- split the abstraction;
- share only the stable behavior;
- expose a narrow semantic seam or render slot;
- or keep the composition local.

Do not create universal components such as `HeroBase` configured through large matrices of layout, motif, overlay, typography, and animation props. A growing variant matrix is evidence that the component boundary is wrong, not evidence that the library is powerful.

## Promotion rule

New work remains local by default. Consider promotion only after it has succeeded in a delivered invitation, expresses a recurring responsibility, excludes event-specific facts/assets, has a small stable API, passes visual/responsive/accessibility QA, and has another credible use. Learning from a composition never requires turning it into a component.
