# Issue 215: RSVP CSS smoke

Chromium screenshots use a synthetic RSVP section matching production markup,
the production Shared Runtime stylesheet and resolved shipped palette tokens.
No client identity, media, database or publication is involved. This verifies the
CSS correction, not full-page hero/composition accessibility or a public rollout.

For ivory-gold, sage-rose and midnight-lilac at 390/1440px, `*-before.png` shows
CSS frozen from main `387adc1`, and `*-after.png` shows keyboard focus after the
correction. Differences are the validated onAction foreground and visible focus
outline. Hover/active add underline; computed colors and border/focus ratios are
asserted in the browser. Fonts use local fallbacks, without external font loading.

Inspected light desktop and light/dark mobile captures: readable labels, no
horizontal overflow in this fixture, and a clearly separated focus outline.
The invalid historical override is tested by rejection in unit tests and is not
presented as a valid shipped palette in these screenshots.

Run `pnpm exec playwright test --config tests/browser/semantic-surfaces.config.ts`.
The config runs only this fixture and needs no Supabase or app server. Current
full-page `nth-of-type` adoption/removal remains #217 as assigned by #215.
