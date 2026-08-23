# Design: novi-landing-editorial

## Technical Approach

Static RSC landing at `/` replacing the 5-line redirect. Brand constants live as CSS custom props scoped to a `.landing` root div in `globals.css` (mirrors proven `.template-editorial-calida` wrapper pattern); zero `:root` edits. Fonts via `next/font/google` on `<html>`: Instrument Sans takes `--font-sans` (repairs the L10 self-reference cycle), Instrument Serif gets NEW `--font-instrument-serif` (+ `@theme inline --font-display` alias). Hero = pure-CSS two-layer crossfade ported verbatim from `public/moodboard.html`. Components under `src/components/landing/` are Server Components; sole client import is shared `<Reveal />` mounted once. **Expected client JS on `/`: only `<Reveal />`** (one IntersectionObserver, mounts nothing visually) — crossfade needs zero JS because the moodboard implementation is two absolutely-positioned static DOM layers with opposing `@keyframes` opacity loops (verified: moodboard.html L156–164).

## Architecture Decisions

### D1 · Hero crossfade mechanism (zero client islands)

| Opción | Tradeoff | Decisión |
|---|---|---|
| **Pure CSS 2-layer crossfade** | Fixed pair of universes, no per-state captions; SSR-safe, animates pre-hydration, reduced-motion = 1 media query, timing user-validated | **Elegida** |
| Client island `setInterval` N-universes | Dynamic captions; hydration+timer lifecycle (~60–100 lines), FOUC risk | Rechazada (out-of-scope upgrade path) |

Claim stays static ("la marca permanece" kicker); caption cycling deferred per proposal.

### D2 · Token scoping — `.landing` block

| Opción | Tradeoff | Decisión |
|---|---|---|
| Global `:root` re-skin ivory | Free tokens; **visibly regresses every published basic invitation** (`bg-background/text-muted-foreground`, exploration §C) | Rechazada |
| `(marketing)` route group + own layout | Symmetry; pure indirection today | Rechazada |
| **`.landing`-scoped custom props in globals.css** | One documented block; zero bleed; ADR-0003 records taxonomy | **Elegida** |

Exact property list (only hexes in the entire stylesheet live here):

```css
.landing {
  --ivory: #F7F4EE;
  --ink: #171717;
  --muted-warm: #8A857C;   /* NOT "--muted": must not shadow shadcn's --muted */
  --line: #E3DDD1;
}
```

Plus consumption rules and animation helpers, all `.landing`-prefixed: `.landing { background: var(--ivory); color: var(--ink); }`; `@keyframes landing-swap` / `landing-swap-back` (**prefixed names** — keyframes are document-global; moodboard's `swap/swapBack` are too generic); `.landing .hero-layer-b { opacity:0; animation: landing-swap 7s infinite ease-in-out }`, `.landing .hero-layer-a { animation: landing-swap-back … }`; `@media (prefers-reduced-motion: reduce)` → hide layer-b, freeze layer-a (moodboard pattern verbatim). All structural styling = Tailwind utilities referencing the vars (`bg-[var(--ivory)]`, `text-[var(--muted-warm)]`, `tracking-[0.42em]`, arbitrary-property `[-webkit-text-stroke:1.5px_var(--ink)]` for outlined step numerals) so globals additions stay ~50–70 lines. Root shadcn tokens untouched. Untouchable neighbors: `.template-editorial-calida*` (L132–167), `[data-reveal]` (L169–189), scroll-lock (L191–198). No `html:has(.landing)` body paint (accepted iOS overscroll flash, out-of-scope v1).

### D3 · Font loading + cycle repair mechanics

| Opción | Tradeoff | Decisión |
|---|---|---|
| Keep L10 `--font-sans: var(--font-sans)`, rely on cascade (unlayered next/font class beats `@layer theme`) | Renders correctly but literal self-reference remains → fails contract test (a), keeps the trap readable | Rechazada |
| Reuse `--font-serif` for Instrument Serif | Silent restyle of all published editorial-calida invitations (12 usages) | Rechazada |
| **Instrument_Sans `variable:"--font-sans"` + DELETE globals L10** | Tailwind v4 default `--font-sans` theme key remains; next/font's unlayered class on `<html>` wins cascade → resolved value = Instrument stack, inherited document-wide; source has zero self-references | **Elegida** |

`layout.tsx`: −`Geist` −`DM_Sans`; +`Instrument_Sans({ variable:"--font-sans", weight:["400","500","600","700"], display:"swap" })`; +`Instrument_Serif({ variable:"--font-instrument-serif", weight:"400", style:["italic"], display:"swap" })`; keep `Geist_Mono` (feeds `--font-mono` L11). `@theme inline`: add `--font-display: var(--font-instrument-serif)` → `font-display italic` utility for punctual serif words. `--font-heading` (L12) chains to the repaired value untouched.

**Dangling Geist literals (declared, not discovered):**
- `src/templates/basic-event-v1/theme.ts` L4 `"var(--font-geist-sans)"` → **KEEP AS-IS.** Registry DATA under `src/templates/**` is out-of-scope (proposal; ADR-0002 boundary). Replacing/deleting would either change default-font invitations' runtime visuals (violates "no runtime visual change beyond declared") or churn `ThemeConfig`. Post-change behavior: var unresolved → declaration invalid-at-computed-value-time → `font-family` inherits (= Instrument Sans app-wide, subsumed by the declared base-font repair). Delta spec `public-landing` declares this dangling-by-design.
- Editor placeholder `EditorClientWrapper.tsx` L654 `placeholder="var(--font-geist-sans)"` (admin chrome, NOT templates/) → **FIX**: `placeholder="Georgia, serif"` (valid neutral example, no dead var). Cosmetic admin copy change, declared below; assigned PR3.

### D4 · Component architecture

| Opción | Tradeoff | Decisión |
|---|---|---|
| Import template sections for minis | Violates ADR-0002 rule 1/2 (registry data-only; compose only by renderer); couples decoration to `InvitationConfig` | Rechazada |
| **Hand-built presentational JSX under `src/components/landing/`** | Duplicates ~80–140 lines of mini markup; zero coupling, zero bundle bleed | **Elegida** |

Files (all Server Components, zero `"use client"`):

| File | Contents |
|---|---|
| `Wordmark.tsx` | "NOVI" uppercase sans, 700, tracking ≈0.42em + compensating margin, no icon |
| `HeroCollage.tsx` | Grid 1.15fr/0.85fr (collapses ≤860px, moodboard breakpoint); claim **verbatim** "Tu evento merece algo especial desde el principio." (serif italic accent on "algo especial"); `hero-layer-a/b` divs with absolutely-positioned rotated minis; `overflow-hidden` guards |
| `minis.tsx` | 4 universe compositions (editorial/XV/foto/minimal) — plain JSX + vars |
| `StorySteps.tsx` | 01/02/03 alternating grid (`auto 1fr` / flipped `.alt` order), outlined numerals, NO cards/borders-boxes; Cuéntanos→Creamos→Compártela |
| `GalleryGrid.tsx` | 12-col uneven spans (5·2rows /4/3/3/4/5), collapse span-12 ≤720px; cells recolored **monochrome gradients from the four vars** (moodboard's pink/orange/olive cell fills are superseded by the no-accent verdict — structure ports, color adapts) |
| `ClosingCta.tsx` | Ink pill CTA → `/admin/events`, closing line |

### D5 · Page assembly

`src/app/page.tsx`: static RSC, `export const metadata` (es_ES title/description/openGraph; overrides root metadata for `/`; no DB reads → fully cacheable). `<html lang="es">` (layout). Section order inside `<div className="landing overflow-x-hidden">`: Wordmark header → HeroCollage → StorySteps → GalleryGrid → ClosingCta. `<Reveal />` mounted once at root; sprinkle `data-reveal` per section. **Landing-safe usage constraint: NEVER add `js-ready`** (globals L192–198 would globally lock scroll; that class belongs to editorial Hero alone). Accepted tradeoff (existing global pattern): `[data-reveal]` starts `opacity:0` until JS runs — same progressive-enhancement posture invitations already ship.

## Flows

Request/render (composition flow):

```
GET / → middleware(session refresh only) → page.tsx RSC (static, cacheable)
  → Wordmark → HeroCollage(layer-a+layer-b markup) → StorySteps → GalleryGrid → ClosingCta
  → HTML ships; CSS keyframes animate immediately, zero JS
  → hydrate: <Reveal /> observes [data-reveal] → .is-visible
```

Hero crossfade lifecycle:

```
loop 7s ease-in-out:
  t 0–45%   layer-a opacity 1   layer-b opacity 0   (universes set A visible)
  t 55–95%  layer-a opacity 0   layer-b opacity 1   (crossfade done, set B)
  t 100%    back to A
prefers-reduced-motion: reduce → layer-b display:none, layer-a animation:none (static set A)
```

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `src/app/page.tsx` | Modify | redirect → landing composition + metadata (~5 → ~70) |
| `src/app/layout.tsx` | Modify | font swap (−Geist −DM Sans, +Instrument×2), `lang="es"` |
| `src/app/globals.css` | Modify | DELETE L10; ADD `.landing` tokens + prefixed keyframes + reduced-motion (~50–70 lines); neighbors untouched |
| `src/components/landing/{Wordmark,HeroCollage,minis,StorySteps,GalleryGrid,ClosingCta}.tsx` | Create | ~390–600 lines total |
| `src/components/landing/source-contracts.test.ts` | Create | contract suite (below) |
| `docs/adr/0003-scoped-token-injection-non-template-surfaces.md` | Create | outline below; lands PR1 |
| `src/app/(admin)/admin/events/[id]/edit/EditorClientWrapper.tsx` | Modify | L654 placeholder → `"Georgia, serif"` (PR3) |
| `openspec/changes/novi-landing-editorial/assets/moodboard-snapshot.html` | Create | committed snapshot (PR3, same slice as deletion) |
| `public/moodboard.html` | Delete | after snapshot (PR3) |
| `README.md` | Modify | routing tree + Core-Decisions bullets (doc-review items 1,3) |

## Source-Contract Test Suite (vitest, strict TDD)

Location `src/components/landing/source-contracts.test.ts`; node `fs` reads relative to repo root. RED first (cases 1–4 fail today), GREEN after implementation.

| # | Case | Assertion |
|---|------|-----------|
| 1 | No self-referencing custom props | Scan every `--x:` declaration in `globals.css`: regex `--([\w-]+)\s*:[^;]*var\(\s*--\1\s*\)` → zero matches (fails on L10 today) |
| 2a | `--font-serif` ownership | `layout.tsx` contains exactly ONE `variable: "--font-serif"` (Playfair); `globals.css` contains zero `--font-serif:` declarations |
| 2b | Instrument Serif isolation | `variable: "--font-instrument-serif"` appears exactly once (layout.tsx), never reassigned anywhere |
| 3 | No js-ready on landing | String `js-ready` absent from all files under `src/components/landing/` and from `page.tsx` |
| 4 | Hex confined to `.landing` | Every raw hex literal in `globals.css` lies inside the `.landing {…}` block region (brace-depth scan); ≥4 found inside, 0 outside (noise SVG uses `%23`, oklch isn't hex — viable today) |
| 5 | Moodboard absent | `!exists("public/moodboard.html")`; snapshot present at change-folder path OR archived `openspec/changes/archive/*novi-landing-editorial*` path (archive-proof glob) |
| 6 | TemplateIdSchema untouched | Runtime import `TemplateIdSchema.options` deep-equals `["basic-event-v1","editorial-calida-v1"]` |
| 7 | Landing purity | Zero `"use client"` directives under `src/components/landing/**` |

Not unit-testable (layout/timing/breakpoints/reveals): `pnpm lint && pnpm tsc --noEmit && pnpm build` + manual visual pass vs snapshot (desktop/mobile ≤860/720px, reduced-motion), incl. admin + one published invitation per renderer.

## ADR-0003 Outline ("Scoped token injection for non-template surfaces")

`docs/adr/0003-scoped-token-injection-non-template-surfaces.md` — Status Accepted. **Context**: brand surface at `/`; global re-skin visibly regresses published basic invitations (exploration §C bleed table); ADR-0002 bans per-*template* stylesheet blocks and its rationale (stored config going inert) doesn't transfer to marketing surfaces. **Decision**: taxonomy — allowed scopes are (a) wrapper-injected template themes (ADR-0002) and (b) named non-template surface blocks (this ADR: `.landing`); both forbidden from `:root`. Restates font-var ownership post-cleanup: `--font-sans`=Instrument Sans, `--font-instrument-serif`=Instrument Serif italic (distinct from Playfair's `--font-serif`), `--font-display` alias, `--font-geist-sans`/`--font-sans-editorial` cease to exist. Excludes `js-ready`; notes `html:has()` precedent (editorial noise fallback) without adopting it for v1. Alternatives rejected: `:root` re-skin (regression), route group (indirection). **Consequences**: basic/admin pixel-stable except declared base-font repair; hex confinement enforced by contract test. **Related**: ADR-0002 (inherits its font-cycle rule; gains one-line cross-ref back), ADR-0001 (n/a).

## Migration / Rollout (PR slicing)

No DB migrations/env/configs. Chained slices, revert reverse-order (PR3→PR1), each independently revertible; font/token revert restores broken-but-stable UA-fallback harmlessly; moodboard restorable from snapshot. **Slicing viability CONFIRMED with ordering constraints**: (1) contract suite + L10 deletion + font swap must co-land in PR1 or tests stay red; (2) `.landing` token block must precede any component (PR1→PR2) or hex test has nothing to confine to; (3) snapshot commit and `public/moodboard.html` deletion same slice (PR3); (4) ADR-0003 + README decisions bullet ride PR1 (doc-review timing). Slices: **PR1** fonts+tokens+shell(Wordmark+claim)+Reveal+ADR+contracts (~120–160) / **PR2** HeroCollage+minis+GalleryGrid (~250–350) / **PR3** StorySteps+ClosingCta+snapshot+deletion+placeholder fix+README tree (~150–220). Coupling forcing different slicing: none identified; contingency — if PR2 exceeds budget, split minis.tsx into its own slice between PR2 parts (tasks decides final split, ask-always).

## Declared Visible Changes

1. **App-wide base font**: UA-fallback → Instrument Sans everywhere (admin included) — beneficial repair of the invalid `--font-sans` cycle; stated like Step-1's theme fix. Includes default-font basic invitations inheriting instead of resolving dead `--font-geist-sans`.
2. **Admin header "Inicio"** lands on the real landing (was redirect loop).
3. **`<html lang>`** en → es.
4. Minor: admin editor "Fuente" input placeholder text changes to `"Georgia, serif"`.

## Open Questions

- None blocking. Deferred to tasks: final 2-vs-3 PR split confirmation (ask-always); CTA label copy ("Crear mi invitación") confirm at apply.
