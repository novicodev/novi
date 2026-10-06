# Issue #217 renderer QA

- `composition-midnight-lilac-320.png`: narrow dark-palette composition.
- `composition-ivory-gold-1440.png`: wide light-palette composition.

Both frame cases passed at 320, 390, 768 and 1440 px, including keyboard
focus, overflow and reduced-motion checks. Semantic surface tests verify the
foreground/background, border and focus pairs for the registered palettes.

`pnpm test` passed (161 files, 1,328 tests). `pnpm typecheck` and `pnpm lint`
were run for this change. The publication E2E could not complete because the
existing local Supabase database lacks the `orders.confirmed_addons` column.
Applying its pending history then failed in the earlier
`20260930210138_standardized_production_onboarding.sql` migration. No database
reset was performed; publication-flow verification remains outstanding.
