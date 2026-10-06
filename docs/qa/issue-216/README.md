# Hero safe-area review — issue #216

The isolated Chromium fixture uses the production Shared Runtime stylesheet,
release theme tokens, the actual gardenia decoration and synthetic media with
opposite left/right focal marks. It does not publish an invitation or exercise
the full application loader. The browser assertions cover 320, 390, 768 and
1440 px with short and long identities, missing media, copy bounds, crop
position, decoration visibility and reduced motion. Four representative
screenshots are committed here. The catalog unit suite checks every allowed
layout/focal pair and worst-case panel contrast against black and white media.

Validation: `pnpm lint` (0 errors, 13 pre-existing warnings), `pnpm typecheck`,
`pnpm test` (161 files, 1325 tests),
`pnpm exec playwright test --config tests/browser/hero-safe-areas.config.ts`
(2 passed), and `pnpm build` with guarded local TestEnv (passed).

The screenshot fixture mirrors the hero markup and CSS. The complete public
invitation journey remains a #217 integration gate when beats and semantic
surfaces are adopted by the renderer.
