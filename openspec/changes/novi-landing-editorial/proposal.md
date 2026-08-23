# Proposal: novi-landing-editorial — Public Editorial Landing

## Intent

`/` is a 5-line redirect to `/admin/events`: the brand has no public face. Replace it with an editorial monochrome landing (ivory/near-black, Instrument Sans + punctual Instrument Serif italics) showcasing invitation universes — "la marca permanece, los eventos cambian".

**Declared visible changes**: (1) naming Instrument Sans `--font-sans` dissolves the latent self-reference cycle (`--font-sans: var(--font-sans)`, globals.css L10) that today invalidates base typography app-wide → base font switches from broken UA fallback to Instrument Sans, admin included (beneficial repair, stated like Step-1's theme fix). (2) Admin header "Inicio" now lands on the real landing instead of looping back to `/admin/events`. (3) `<html lang>` en→es.

Final product constants: NOVI spaced-uppercase wordmark (~0.42em, no icon); pure monochrome `#F7F4EE`/`#171717`/`#8A857C`/`#E3DDD1`, zero accent color; hero claim exactly **"Tu evento merece algo especial desde el principio."**

## Scope

### In Scope
1. **Route `/`** — rewrite `src/app/page.tsx` as static server-rendered landing with `export const metadata` (es_ES title/description/openGraph); no DB reads → cacheable.
2. **Fonts** (`layout.tsx`) — +Instrument Sans (`variable:"--font-sans"`, repairs cycle), +Instrument Serif under NEW `--font-instrument-serif` (+ `@theme inline --font-display` alias); −Geist (orphaned), −DM Sans (zero consumers verified); Geist Mono stays. NEVER reassign `--font-serif` (Playfair is load-bearing for 12 published editorial-calida usages).
3. **Tokens** — `.landing`-scoped block in globals.css defining the four brand constants locally (mirrors proven `.template-editorial-calida` wrapper pattern); zero `:root` edits.
4. **Components** (NEW `src/components/landing/`) — `Wordmark`, `HeroCollage` (4 hand-built minis in distinct universes, pure-CSS crossfade + own reduced-motion query, static kicker claim), `StorySteps` 01/02/03 (Cuéntanos→Creamos→Compártela), irregular `GalleryGrid`, `ClosingCta`. Server components; sole client import `<Reveal />`.
5. **Moodboard removal** — snapshot `public/moodboard.html` into this change folder, then delete it from `public/` (it is publicly served today).
6. `<html lang="es">`.

### Out of Scope
Global `:root` re-skin; admin re-skin (future change); any edit under `src/templates/**` (ADR-0002); `js-ready` on landing (global scroll-lock trap); JS interval caption-cycling hero (later upgrade); `html:has(.landing)` body paint (accept iOS overscroll flash in v1); admin auth wall; new dependencies; `(marketing)` route group.

## Capabilities

> Researched `openspec/specs/`: invitation-editor, event-management, invitation-template, public-invitation, template-editorial-calida, shared-primitives — none governs `/`.

### New Capabilities
- `public-landing`: route behavior of `/` (replaces redirect), static metadata, scoped brand-token contract (no global re-skin, no `--font-serif` collision, no `js-ready`), motion/reduced-motion requirements, section composition.

### Modified Capabilities
None. The font repair alters rendering, not any existing requirement; Playfair/`--font-serif` untouched so `template-editorial-calida` specs hold; `<Reveal />` reused unmodified.

## Approach

Exploration Approach 1: overwrite `page.tsx`; brand vars local to `.landing` root; hero crossfade ported verbatim from the validated moodboard CSS (7s swap keyframes; reduced-motion hides layer-b, freezes layer-a); minis are plain-JSX presentational compositions (no `InvitationConfig` coupling); one mounted `<Reveal />` + sprinkled `data-reveal`; port moodboard breakpoints (hero ≤860px, gallery ≤720px) + overflow guards.

**Delivery forecast**: net ≈490–770 lines > 400 budget. Decision needed before apply: Yes. Chained PRs recommended: Yes. 400-line budget risk: High. Candidate slices (final split decided in tasks, ask-always): PR1 foundations (fonts+tokens+shell+Reveal, ~120–160); PR2 hero collage+gallery (~250–350); PR3 story steps+CTA+moodboard deletion (~150–220). Two PRs viable if components stay lean.

## Affected Areas

| Area | Impact | Description |
|------|--------|-------------|
| `src/app/page.tsx` | Modified | redirect → landing composition (~5 → ~60–90 lines) |
| `src/app/layout.tsx` | Modified | font imports swap; `lang="es"` |
| `src/app/globals.css` | Modified | ADD `.landing` tokens + keyframes (+reduced-motion); template/reveal/scroll-lock blocks untouched |
| `src/components/landing/*` | New | ~6 files, ~390–600 lines total |
| `openspec/changes/novi-landing-editorial/moodboard-snapshot.html` | New | preserved decision artifact |
| `public/moodboard.html` | Removed | after snapshot |

## Risks

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| `--font-serif` reused for Instrument Serif → silently restyles all published invitations | Med (High if ignored) | distinct variable name; unit source-contract test |
| Token bleed into basic-event invitations via careless `:root` edits | Low | hard constraint: `.landing` block only; contract test asserts `:root` untouched |
| Horizontal overflow from rotated/absolute collage minis on mobile | Med | port moodboard breakpoints; `overflow-hidden`/inset margins |
| Scroll-lock regression if someone adds `js-ready` | Low | forbidden in scope; contract test greps landing dir |
| Moodboard deletion loses the only visual source of truth (file is untracked) | High if unsnapshotted | commit snapshot into change folder in the same slice as deletion |
| App-wide base-font shift surprises users | Low | declared visible change; visual pass on admin + both template renderers |

## Rollback Plan

Chained slices, each independently `git revert`-able; revert in reverse order (PR3→PR1). No DB migrations, env vars, or configs touched. Font/token revert restores the prior broken-but-stable UA-fallback status quo harmlessly. Moodboard restorable from the committed snapshot.

## Testing Strategy

strict_tdd=true; vitest-only (integration/E2E/jsdom absent). **Unit-testable (TDD)**: source-contract suite asserting (a) zero self-referencing custom properties in `globals.css`/font config, (b) `--font-serif` owned solely by the Playfair import, (c) no `js-ready` under `src/components/landing/`, (d) brand hexes appear only inside the `.landing` block, (e) `public/moodboard.html` absent. **Not unit-testable** — layout, crossfade timing, reveals, responsive breakpoints: verified by `pnpm lint && pnpm tsc --noEmit && pnpm build` plus manual visual pass against the snapshot (desktop/mobile, `prefers-reduced-motion`), including admin and one published invitation per renderer.

## Documentation Impact

### Architecture Docs
- [x] Update: delta spec `public-landing` merged into `openspec/specs/` at archive.

### ADR
- [x] Create ADR: "Scoped token injection for non-template surfaces (`.landing`)". Justification: ADR-0002 bans per-template stylesheet token blocks; the marketing surface needs a documented sibling category or every future reader asks why landing gets tokens and templates don't.

### Feature Documentation
- [x] No changes required.

### Other Documentation
- [ ] None beyond doc-review sweep for stale route descriptions (e.g., root README).

## Dependencies

None external. `next/font/google` build-time fetch already used for 4 families — no new risk class; no stack additions.

## Success Criteria

- [ ] `/` serves the static Spanish landing (exact hero claim, NOVI masthead) and is cacheable; admin reachable, visually intact
- [ ] Base typography renders Instrument Sans app-wide; zero self-referencing custom properties (contract test green)
- [ ] Published invitations pixel-unaffected: `--font-serif`=Playfair, `:root` untouched (contract tests green)
- [ ] Reduced-motion honored; no horizontal overflow ≤860/720px; no scroll lock
- [ ] Moodboard gone from `public/`, snapshot committed; suites + lint + tsc + build green
- [ ] Each PR slice ≤400 changed lines
