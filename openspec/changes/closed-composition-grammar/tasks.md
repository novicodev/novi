# Implementation tasks — #214

- [x] Verify #213 merged, #160/#165 closed and current pre-freeze condition.
- [x] Define exact frame vocabularies and semantic slots, including narrative roles and dormant future slots.
- [x] Define strict beat, plan, hero-reference, profile and compatibility schemas.
- [x] Catalog every existing layout identity with grouped beats and atomic omission.
- [x] Freeze nested release data and resolve only validated identities.
- [x] Derive profile from canonical normalized content/capabilities and asset roles.
- [x] Preserve live world-adapter tuples and reject unreviewed pairs/revisions.
- [x] Keep request guest identity outside the profile; require payload for greeting availability.
- [x] Define the future SectionFrame contract without implementing React/CSS.
- [x] Add exhaustiveness, negative, compatibility, omission and persisted-boundary tests.
- [x] Record ADR/OpenSpec, baseline validation and deferred renderer adoption.

## Validation — 2026-10-05

- RED: `pnpm exec vitest run src/invitations/runtime/composition/composition.test.ts` failed before implementation because the new contract modules did not exist.
- `pnpm lint`: passed, 0 errors / 13 existing warnings outside changed files.
- `pnpm typecheck`: passed.
- `pnpm test`: passed, 159 files / 1,313 tests, including 33 new composition tests.
- `pnpm build`: passed with local-only TestEnv values injected by the wrapper below.
- `git diff --check`: passed.

Build command (does not print secrets or load `.env.local`):

```sh
node --input-type=module -e 'import { loadTestEnv } from "./tests/helpers/test-env.ts"; import { spawnSync } from "node:child_process"; const result = spawnSync("pnpm", ["build"], { stdio: "inherit", env: { ...process.env, ...loadTestEnv() } }); process.exit(result.status ?? 1);'
```

The new tests cover all 1–3 moment counts, all eight optional capability
combinations, absent/present narrative, target availability, media limits,
request guest absence/presence, nested immutability and current world mappings.
They also validate the real persisted DesignConfig schema against attempted
beats/sections/order/visibility/component/class injection and scan its source.

Integration/E2E and visual screenshots are not applicable to this contract-only
change: no database, RLS/RPC/Storage, browser journey, compiler selection,
renderer, CSS or persisted schema was changed. The full existing unit suite
includes renderer regressions. Contract-level omission is verified; visual
adoption and final DOM omission belong to #217.

No migration or draft regeneration is required for #214. No production action,
public release, remote CI result or deployment is claimed here.
