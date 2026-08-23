# Exploration: novi-landing-editorial

> Read-only grounding investigation for replacing the `/` redirect with a public
> creative-contemporary gallery landing (ivory/near-black monochrome, Instrument
> Sans + Instrument Serif italic accents). All findings verified against source
> and the dev build output on 2026-08-22. Product decisions (palette, typography,
> hero claim, section list, NO accent color) are FINAL constraints from the user.

## Current State

### A. Route `/` and admin reachability

- `src/app/page.tsx` is a **5-line file**: `redirect("/admin/events")`. Replacing
  its content with the landing is the whole route change — no path moves needed.
- `middleware.ts` lives at the **repo root** (not `src/middleware.ts`) and only
  refreshes the Supabase session (`src/lib/supabase/middleware.ts` L4-38: no
  auth gate, no redirects). Nothing intercepts `/`; admin is currently
  unprotected at all (no login wall anywhere — noted, out of scope).
- Route groups already exist exactly as expected:
  - `src/app/(admin)/layout.tsx` — group shell: sticky header ("Novi · Admin"
    wordmark, nav links "Eventos" → `/admin/events`, "Inicio" → `/`) wrapped in
    `bg-zinc-50` / white header. All colors are **hardcoded Tailwind zinc
    utilities — zero `:root` token consumers**.
  - `src/app/(admin)/admin/layout.tsx` — sidebar shell, also hardcoded zinc.
- Behavior change to note: today the header's "Inicio" link redirects straight
  back to `/admin/events`. After this change it lands on the public landing
  (desirable; proposal just states it).
- There is **no `not-found.tsx`** in `src/app/` (Next default is used). The
  `[slug]` catch-all coexists fine with `/` — a route group is NOT required;
  `src/app/page.tsx` can host the landing directly since the root layout already
  provides fonts/body chrome.

### B. Fonts — current setup and a LATENT BUG (verified in build output)

`src/app/layout.tsx` loads four families via `next/font/google` onto `<html>`:

| Import | Variable | Real consumers |
|---|---|---|
| `Geist` | `--font-geist-sans` | none in markup (only the literal string `"var(--font-geist-sans)"` as basic template's `theme.fontFamily` value, `src/templates/basic-event-v1/theme.ts` L4) |
| `Geist_Mono` | `--font-geist-mono` | `globals.css` L11 (`@theme inline { --font-mono }`) |
| `Playfair_Display` | `--font-serif` | **12 `font-serif` utility usages** across `editorial-calida-v1` sections (Hero/Intro/Reserve/Location/RSVP/PhotoShare/Footer) + shared `Countdown.tsx` L98 + `GuestGreeting.tsx` L35 |
| `DM_Sans` | `--font-sans-editorial` | **zero consumers anywhere** (only `themeVars.test.ts` asserts fonts are never *written into* that name) |

**Latent bug discovered (same disease ADR-0002 cured, one layer up):**
`globals.css` L10 declares inside `@theme inline`: `--font-sans: var(--font-sans);`
Tailwind v4 emits this verbatim into `@layer theme { :root, :host { --font-sans:
var(--font-sans) } }` — verified in the compiled dev CSS
(`.next/dev/static/chunks/src_app_globals_css_*.css` L98). A custom property
referencing itself is a **CSS cycle → guaranteed-invalid document-wide**.
Consequences today:

- `html { font-family: var(--font-sans) }` (compiled L471) and the `.font-sans`
  utility (L1388) are invalid-at-computed-value-time → base typography falls
  back to the **UA default font**, app-wide. Geist is downloaded but effectively
  unused. `--default-font-family` cycles identically (L170), and `--font-heading`
  (globals.css L12) chains through the same broken var.

**Repair path (free with this change):** naming Instrument Sans
`variable: "--font-sans"` makes `next/font` inject an **unlayered** class rule
on `<html>`; unlayered rules beat `@layer theme`, so the real font stack wins,
the cycle dissolves everywhere, and the existing `html { @apply font-sans }`
chain lights up. Declared visible change: the whole app (admin included)
switches from broken-UA-fallback to Instrument Sans.

**Instrument Serif must NOT reuse `--font-serif`:** that variable is Playfair's
and is load-bearing for every published `editorial-calida-v1` invitation
(12 usages above). Swapping the family under the same name would silently restyle
live events — regression against the editorial spec. Add a distinct variable,
e.g. `Instrument_Serif({ variable: "--font-instrument-serif" })`, plus an
`@theme inline` alias (e.g. `--font-display: var(--font-instrument-serif)`) so a
`font-display italic` utility exists. This honors ADR-0002's font-cycle rule:
fonts live on `<html>`, never redeclared in stylesheets, never written into a
same-name custom property.

### C. Tokens — exact map and bleed analysis

`:root` (globals.css L51-84) is stock shadcn neutral oklch. The ivory palette
(from `public/moodboard.html`, the decision artifact): `#F7F4EE` ivory bg,
`#171717` ink, `#8A857C` warm gray, `#E3DDD1` line.

If `:root` were re-skinned globally, the blast radius is asymmetric:

| Surface | Consumes tokens? | Effect of global re-skin |
|---|---|---|
| Admin pages | **No** (hardcoded zinc utilities; only shadcn `ui/button.tsx` variants read `bg-primary/bg-muted/border-ring`) | Subtle button/border warmth only |
| `basic-event-v1` public invitations | **Yes, heavily** — compose wrap is `bg-background text-foreground` (basic/compose.tsx L38); sections use `text-muted-foreground`, `bg-card`, `bg-primary`, `border`, `ring-ring` (21 matches in `src/components/invitations/sections/*`) | **Every published basic invitation visibly changes** (white→ivory cards, warm gray text) — a product-visible regression nobody asked for |
| `editorial-calida-v1` public invitations | Shielded — wrapper paints `background: var(--bg-primary)` and text via injected `--text-main/--text-muted` (compose.tsx L49-56 + globals.css L137-140) | Near-none |

**Recommended scoping (Option B below):** a `.landing` block in `globals.css`
defining the four brand constants as local custom props on the landing root div
(`--ivory/--ink/--muted-warm/--line` or overriding the shadcn names locally).
This mirrors the proven `.template-editorial-calida` wrapper pattern and keeps
ADR-0002's spirit (scoped injection; no global re-skin; the rule bans
per-*template* token blocks, a marketing scope is a distinct, documentable
category). Precedent for body-level effects exists at L154-167
(`html:has(.template-editorial-calida) body::before`), so an optional
`html:has(.landing) { background: … }` can kill the iOS rubber-band white flash
if desired. Blocks that MUST remain untouched: `.template-editorial-calida`
(+`::before` noise + `html:has` fallback, L132-167), `[data-reveal]` rules
(L169-189), scroll-lock `html.js-ready body:not(.is-open)` (L191-198).

### D. Motion primitives

- `Reveal.tsx` (`src/invitations/shared/components/Reveal.tsx`) is a **client
  island that mounts nothing visually**: one IntersectionObserver over ALL
  `[data-reveal]` nodes in the document, adds `.is-visible`, marks everything
  visible immediately under `prefers-reduced-motion`. Its CSS (globals.css
  L169-189) is **global, not template-scoped**, with its own reduced-motion
  media query. Landing can mount `<Reveal />` once in its root and sprinkle
  `data-reveal` freely — zero new reveal code.
- Scroll-lock is safe-by-default: the `js-ready` class is added ONLY by the
  editorial template's `Hero.tsx` (L18-21). The landing simply must never add
  `js-ready` (doing so would globally lock scrolling).

**Hero cycling — two approaches compared:**

1. **Pure CSS crossfade between two static collage layers** (already prototyped
   in `public/moodboard.html`: two absolutely-stacked mini-collages, `swap` /
   `swapBack` opacity keyframes, 7s ease-in-out infinite; reduced-motion hides
   layer-b and freezes layer-a).
   - Pros: server-renderable, zero JS/hydration cost, animates before JS loads,
     reduced-motion is one media query, timing/robustness already validated by
     the user-approved moodboard, ~0 runtime risk.
   - Cons: fixed universe count per layer pair; caption text cannot change per
     state; timing baked into CSS.
   - Effort: Low
2. **Client island with `setInterval` + state index**, crossfading N universes.
   - Pros: arbitrary N, dynamic captions per event type, pausable/testable.
   - Cons: hydration + timer lifecycle code (~60-100 lines), hand-rolled
     reduced-motion guard, flash-of-unstyled-state before hydration, more
     surface for bugs.
   - Effort: Medium

**Recommendation: Approach 1** for launch ("la marca permanece, los eventos
cambian" works as a static kicker caption while the collage breathes behind it);
upgrade to Approach 2 later only if per-universe captions become a requirement.

### E. Moodboard artifact

`public/moodboard.html` (untracked, 415 lines / ~22 KB) encodes every decided
constant: palette hexes, Instrument Sans/Serif roles, spaced-uppercase NOVI
masthead, the hero claim wording, story-step layouts (outlined numerals,
alternating alignment), irregular 12-col gallery spans (collapse to full-width
≤720px), AND the working hero-crossfade CSS. It is **publicly served** at
`/moodboard.html` today. It should be treated as the visual source of truth for
proposal/design and flagged for DELETION in scope once implemented.

## Investigation Answers (per point)

1. **Route replacement** — overwrite `src/app/page.tsx`; no `(marketing)` group
   needed (single route; root layout suffices). Admin untouched and reachable.
2. **Fonts** — add `Instrument_Sans` (variable `--font-sans`, replaces Geist —
   repairs the latent cycle, see §B) + `Instrument_Serif` (NEW variable
   `--font-instrument-serif`, never `--font-serif`). Optional cleanups: remove
   unused `DM_Sans`; keep `Geist_Mono`.
3. **Tokens** — do NOT edit `:root`; define `.landing`-scoped brand vars
   (§C). Verified admin has zero token coupling; basic invitations do (would
   regress); editorial is shielded. Public invitations inherit body bg but all
   three renderers paint their own opaque backgrounds, so a scoped approach
   changes nothing for them.
4. **Motion** — reuse `<Reveal />` + `data-reveal` as-is; hero cycle = CSS
   crossfade (Approach 1); never touch `js-ready`.
5. **Invitation minis** — hand-built presentational compositions in a NEW
   `src/components/landing/` directory. Reusing `src/templates/**` is rejected:
   ADR-0002 rule 1 (registry data-only) and rule 2 (compose imported ONLY by
   the renderer) mean any marketing import of section components would either
   violate the bundle-boundary rationale or couple decorative minis to
   `InvitationConfig` shapes they don't need. Static mini-cards are plain JSX +
   the moodboard's CSS patterns.
6. **SEO/metadata** — static `export const metadata` on the page (es_ES title/
   description/openGraph); no `generateMetadata` needed (no DB reads on `/`),
   so `/` becomes fully cacheable/static. Minor: root `<html lang="en">`
   mismatches the Spanish site (fix candidate within scope). Delete
   `public/moodboard.html` in this change.
7. **Footprint** — see estimate below; **exceeds the 400-line single-PR
   budget** → tasks phase should forecast chained PRs.

## Affected Areas

- `src/app/page.tsx` — replace redirect with landing composition (~5 → ~60-90 lines)
- `src/app/layout.tsx` — font imports: −Geist/−DM Sans(optional), +Instrument Sans(`--font-sans`) +Instrument Serif(`--font-instrument-serif`)
- `src/app/globals.css` — ADD `.landing` token block + hero crossfade keyframes (+reduced-motion); existing template/reveal/scroll-lock blocks untouched
- `src/components/landing/*` (NEW) — `Wordmark`, `HeroCollage`, mini-card universes, `StorySteps`, `GalleryGrid`, `ClosingCta` (server components; `<Reveal/>` is the only client import)
- `public/moodboard.html` — DELETE (temporary decision artifact)

## Approaches

1. **Scoped-token landing (recommended)** — `.landing` CSS scope + CSS-only hero
   cycle + hand-built minis + reused `<Reveal />`.
   - Pros: zero bleed into admin/templates/public invitations; repairs the
     latent `--font-sans` bug as a side effect; smallest motion risk; follows
     established wrapper pattern.
   - Cons: landing-specific CSS block in globals.css needs a doc-review note
     (distinct from banned per-template token blocks).
   - Effort: Low-Medium
2. **Global `:root` re-skin to ivory** — change shadcn tokens at the root.
   - Pros: landing gets tokens "for free"; thematically "the brand IS the frame".
   - Cons: **visibly restyles every published basic-event invitation** and
     subtly shifts admin shadcn surfaces — undeclared product regression; also
     leaves the `--font-sans` cycle unfixed unless fonts are touched anyway.
   - Effort: Medium (regression testing across templates)
3. **`(marketing)` route group + separate landing layout** — same visuals,
   more structure.
   - Pros: symmetric with `(admin)`, ready for future marketing subroutes.
   - Cons: pure indirection today; moves `page.tsx` for no functional gain.
   - Effort: Low, wasted now / cheap later (can migrate when a second
     marketing route appears)

## Recommendation

Approach 1. Fonts: Instrument Sans → `--font-sans` (repairs cycle), Instrument
Serif → new distinct var, delete dead DM Sans, keep Geist Mono. Tokens scoped to
`.landing`. Motion: reuse `<Reveal />`; CSS-only hero crossfade as prototyped in
the moodboard. Minis: static compositions under `src/components/landing/`.
Metadata: static `export const metadata`; delete the moodboard in-scope.

## Rough Footprint Estimate (vs 400-line review budget)

| Item | Est. lines |
|---|---|
| `layout.tsx` font swap | ±10 |
| `globals.css` additions (tokens + keyframes + reduced-motion) | +45-70 |
| `page.tsx` rewrite | +55-90 / −5 |
| `components/landing/` (hero collage 120-180, story 70-100, gallery 60-90, CTA/footer 40-60, minis 80-140, wordmark/nav 20-30) | +390-600 |
| `moodboard.html` deleted | −415 |
| **Net additions** | **≈ 490-770** |

Single-PR budget is 400 → does NOT fit alone. Suggested chain (tasks phase
decides, strategy=ask-always): **PR1** foundations (fonts + tokens + page shell
+ Reveal wiring, ~120-160 lines), **PR2** hero collage + gallery (~250-350),
**PR3** story steps + closing CTA + moodboard deletion (~150-220). Two PRs
viable if components stay lean.

## Constraints & Risks

- **Font-var collision regression (High if ignored):** reusing `--font-serif`
  for Instrument Serif would silently restyle all published editorial-calida
  invitations. Mitigation: distinct variable name (ADR-0002 font-cycle rule).
- **Declared visible change:** fixing `--font-sans` changes the entire app's
  base font from broken-UA-fallback to Instrument Sans (positive repair, but
  must be stated in the proposal like the Step-1 theme fix was).
- **Token bleed:** global `:root` edits would visibly change live basic
  invitations. Hard constraint: scoped `.landing` block only.
- **Scroll-lock trap:** adding `html.js-ready` anywhere on the landing locks
  page scroll globally (globals.css L192-198). Editorial Hero owns that class.
- **Mobile asymmetry:** rotated/absolutely-positioned collage minis can cause
  horizontal overflow — sections need `overflow-hidden` / inset margins; the
  moodboard already collapses hero grid ≤860px and gallery spans ≤720px — port
  those breakpoints.
- **Reduced motion:** hero crossfade must ship its own media query (moodboard
  pattern); `<Reveal />` covers reveals.
- **Build-time network:** `next/font/google` fetches fonts at build (already
  true for 4 families today — no new risk class, worth noting for CI).
- Minor: `<html lang="en">` vs Spanish content; admin "Inicio" link behavior
  changes from redirect-loop to real landing.

## Open Questions for Proposal Phase

1. Remove unused `DM_Sans` import in the same change? (recommended: yes — zero
   consumers verified)
2. Paint `body` ivory under the landing via `html:has(.landing)` to avoid the
   iOS overscroll white flash, or accept the flash? (recommend: accept for v1)
3. Switch `<html lang>` to `"es"` inside this scope or defer?
4. Confirm PR split (2 vs 3 chained PRs) with the user during tasks planning.

## Ready for Proposal

Yes — all seven investigation points resolved against real source and build
output; the latent `--font-sans` cycle is the one significant discovery beyond
the brief (it converts a styling task into a small, beneficial repair that the
proposal must declare). Orchestrator should tell the user: the landing is fully
implementable within existing conventions; expect a chained-PR forecast because
new presentational code alone exceeds the 400-line budget; and the app-wide
base font will visibly change (repair) alongside the new landing.
