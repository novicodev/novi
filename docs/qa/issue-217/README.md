# Issue #217 renderer QA

- `composition-midnight-lilac-320.png`: narrow dark-palette composition.
- `composition-ivory-gold-1440.png`: wide light-palette composition.

Both frame cases passed at 320, 390, 768 and 1440 px, including keyboard
focus, overflow and reduced-motion checks. Semantic surface tests verify the
foreground/background, border and focus pairs for the registered palettes.

`pnpm test` passed (161 files, 1,328 tests). `pnpm typecheck` and `pnpm lint`
were run for this change. The publication E2E could not complete because the
existing local Supabase database lacked the `orders.confirmed_addons` column.
Applying its pending history then failed in the earlier
`20260930210138_standardized_production_onboarding.sql` migration. No database
reset was performed; publication-flow verification was outstanding at that time.

## Publication verification — 2026-10-13

Base commit: `f8d08f1d6c3b84eecf73ed71ea8613008cad6472` (`origin/main`).
An isolated worktree and a new local Supabase project, `novi-217-validation`,
were used. API: `http://127.0.0.1:55341`; database: `127.0.0.1:55342`.
Supabase CLI `2.109.1` applied all 69 repository migrations through
`20261009212707_advertising_consent.sql` from an empty local database.
The existing shared database and hosted Supabase were not modified.

The publication E2E now covers both compiler directions:

| Brief world | Registered layout | Palette |
| --- | --- | --- |
| `jardin_encantado` | `garden-editorial` | `sage-rose` |
| `noche_de_gala` | `portrait-ceremony` | `midnight-lilac` |

Each case generates through the admin UI, opens its preview, approves and
publishes. The test verifies matching draft/approved/published fingerprints,
the stored design tuple, and identical preview/public beat order, surfaces
and headings. It verifies grouped moments/countdown, venue/directions and
RSVP, absence of empty narrative frames, copied runtime asset paths, public
snapshot persistence after the private brief changes, and HTTP 404 for an
invalid published snapshot even when a legacy configuration exists.

Public-route screenshots were captured and visually inspected at 320, 390,
768 and 1440 px for both worlds. No text or CTA clipping, horizontal overflow
or residual narrative frame was observed. Keyboard Tab reaches directions,
then WhatsApp; the focused action has a visible solid outline. Captures use
reduced motion. Files: `publication-{world}-{width}.png` in this directory.
The existing frame tests also cover the light `ivory-gold` and dark
`midnight-lilac` palettes at the same four widths. Unit tests cover semantic
contrast pairs, optional-beat surface stability, two moments, no-media hero,
decoration fallback, asset isolation and renderer source boundaries.

### Commands and results

- `pnpm install --frozen-lockfile`: passed, no lockfile changes.
- `supabase start -x analytics,vector,studio,realtime,edge-runtime`: passed;
  CLI warned that `analytics` is not a valid exclude name, so analytics also
  started. Use `logflare` in place of `analytics` on this CLI version.
- `pnpm seed:admin`: passed against the isolated local stack.
- `pnpm test`: 177 files / 1,415 tests passed.
- `pnpm lint`: passed, 0 errors / 13 existing warnings.
- `pnpm typecheck`: passed.
- `pnpm test:e2e e2e/shared-runtime-publication.spec.ts e2e/composition-frames.spec.ts --workers=1 --retries=0`:
  4 tests passed, including a fresh `pnpm build` and `pnpm start` on port 3100.
- `git diff --check`: passed.

### Evidence limits

This is local Chromium evidence on a production build, not production or
Vercel browser evidence. The Storage fixture is a 1-pixel PNG; the black hero
in these screenshots is that fixture, not a failed asset request. These
captures verify composition and readable copy, not real-photo crop quality.
They are review artifacts, not pixel-diff snapshot assertions; countdown
values vary with execution time. This does not establish Astro parity or
resolve the direction-diversity work in #181/#278. No new visual-world/layout
mapping, renderer behavior, database migration or environment setting is
introduced by this validation change.
