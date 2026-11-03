# Timeline revision

Shared Kit `Moments` renders a chronological, typed sequence with optional description, address, map and icon. Typography and colors come from the composing release; no religious copy is shared. One item has no connecting line. Content is visible before animation JavaScript runs and animation respects reduced motion.

Luz owns the title, introductory text, cross/wheat ornaments and accent token. Compiler input supports ceremony, reception or both (at least one required); omitted address uses the existing canonical pending marker and is omitted in display. Maps use the existing validated Google Maps contract. Demo maps are independent generic searches, not real destinations for fictional venues. No onboarding, database, production publication or other templates changed.

Visual inspection: 390 and 1440 px, reduced motion, no horizontal overflow, two map anchors. Screenshots: timeline-390.png and timeline-1440.png. Full keyboard journey and contrast measurement were not performed.

Validation: pnpm typecheck passed; pnpm lint passed with 13 existing warnings; pnpm test passed (197 files, 1543 tests); focused tests passed (19 tests). User explicitly authorized replacing issue #314's no-functional-maps demo restriction for this revision.

## PR #317 final review

- Compiler rejects reception preceding ceremony, including previous dates, using INVALID_SOURCE at facts.reception. Same-start and next-day receptions remain valid.
- Removed unused ceremony/reception layout rules and responsive selectors after searching the release's consumers.
- Added compilation, full-release single-moment and Kit navigation tests. 1550 unit tests pass; lint passes with 13 pre-existing warnings; typecheck passes.
- Browser spec `e2e/luz-moments.spec.ts`: two Playwright tests pass for actual Tab navigation, visible focus, semantic list, reduced/normal motion and content visible with JavaScript disabled. Executed using a temporary config against the local demo at :3314, without DB global setup or database writes; the full DB-backed E2E suite was not run.
- Browser testing exposed the global site's hidden reveal baseline. A release-scoped visible baseline now keeps content accessible without animation JS; Kit entrance animation remains progressive enhancement.
- Review captures at 390 and 1440 retain the composition, spacing and colors; generic consent overlay and dev tools hidden for screenshots only. No horizontal overflow.
