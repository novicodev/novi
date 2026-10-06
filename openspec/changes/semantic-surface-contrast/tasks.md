# Tasks

- [x] Read #215, merged #214, local invitation-design/Novi adapter and source contracts.
- [x] Read installed Next.js CSS documentation before implementation.
- [x] RED: focused suite failed because semanticSurfaces module did not exist.
- [x] Define strict complete four-role surface/action contract and opaque palette formulas.
- [x] Gate theme resolution on all required pairs, keeping serialized schemas unchanged.
- [x] Provide closed scoped frame/state tokens and resolve only from a beat role.
- [x] Correct primary-backed foreground use and add visible RSVP keyboard focus/state cues.
- [x] Cover missing/invalid pairs, states, contrast regression and real optional-beat insertion/omission.
- [x] Run isolated Chromium smoke and inspect light/dark responsive screenshot evidence.
- [x] Record ADR 0026 and adoption/compatibility boundaries.

## Validation

- `pnpm lint`: success, 0 errors / 13 existing warnings.
- `pnpm typecheck`: success.
- `pnpm test`: success, 160 files / 1321 tests.
- `pnpm exec vitest run src/invitations/runtime/semanticSurfaces.test.ts src/invitations/runtime/theme.test.ts`: success, 2 files / 11 tests.
- `pnpm exec playwright test --config tests/browser/semantic-surfaces.config.ts`: success, 3 tests, each exercising 390/1440px and default/hover/active/keyboard-focus states.
- `pnpm build`: success using guarded local TestEnv injected at process level; no hosted env.
- `git diff --check`: success.

Build wrapper:

```sh
node --input-type=module -e 'import { loadTestEnv } from "./tests/helpers/test-env.ts"; import { spawnSync } from "node:child_process"; const result = spawnSync("pnpm", ["build"], { stdio: "inherit", env: { ...process.env, ...loadTestEnv() } }); process.exit(result.status ?? 1);'
```

No database/RLS/RPC/Storage change or operation: integration suites do not apply.
The browser command is an isolated production-CSS fixture, not the full local
publication journey or a public deployment check. Evidence lives in
`docs/qa/issue-215/`; baseline CSS is frozen from `387adc1`. #216 owns hero
photo coverage; #217 owns frame/state token adoption, legacy positional surface
removal and whole-page composition/browser accessibility verification.
