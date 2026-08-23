# ADR-0003: Scoped Token Injection for Non-Template Surfaces

**Status**: Accepted

**Date**: 2026-08-22

**Context**

The brand had no public face: `/` was a 5-line redirect to `/admin/events`.
`novi-landing-editorial` replaces it with an editorial monochrome landing whose
brand constants (ivory `#F7F4EE`, ink `#171717`, warm gray, hairline) must live
somewhere in CSS. Two prior facts constrain the choice:

- A global `:root` re-skin visibly regresses every published invitation:
  shadcn tokens (`--background`, `--muted-foreground`, …) feed admin chrome and
  both template renderers; repainting them ivory bleeds the brand into surfaces
  that never opted in (exploration §C bleed analysis).
- ADR-0002 bans per-template stylesheet token blocks in `globals.css` because
  they made stored `config.theme` silently inert. That rationale does NOT
  transfer here: the landing has no stored config to go inert — its constants
  are static brand identity, not user-editable theme state. Reading ADR-0002's
  ban as covering `.landing` would be over-broad; leaving the asymmetry
  undocumented invites every future reader to ask why the landing gets tokens
  and templates don't.

**Decision**

Token scopes form a closed taxonomy; both members are forbidden from `:root`:

1. **Wrapper-injected template themes** (ADR-0002) — runtime `themeVars()` on
   the renderer wrapper, driven by stored config. For templates only.
2. **Named non-template surface blocks** (this ADR) — one documented custom
   property block per marketing/brand surface in `globals.css`, scoped to the
   surface's root class. First member: `.landing { --ivory / --ink /
   --muted-warm / --line }` plus its background/color consumption rules.

The warm gray is deliberately named `--muted-warm`, never `--muted`, so it can
never shadow shadcn's token.

Enforcement is mechanical: every raw hex literal in `globals.css` MUST sit
inside the `.landing` block (≥4 inside, 0 outside — brace-depth scan) and zero
self-referencing custom properties may exist anywhere in the file. Both rules
run as source-contract tests (`src/components/landing/source-contracts.test.ts`)
that fail `pnpm test` on drift. Landing animation helpers must use `landing-*`
prefixed keyframe names (keyframes are document-global) and stay hexless. The
editorial Hero scroll-lock gate class is excluded from landing sources by
contract. The `html:has(.landing)` body-paint precedent exists (editorial noise
fallback) but is not adopted for v1 — an iOS overscroll flash is accepted over
a second paint path.

**Font-variable ownership (post `novi-landing-editorial` cleanup)**

Restating so nobody hunts for removed names:

| Variable | Owner | Notes |
|---|---|---|
| `--font-sans` | `Instrument_Sans` on `<html>` | Repairs the former self-referencing cycle; base font app-wide |
| `--font-serif` | `Playfair_Display` only | Load-bearing for published editorial invitations — never reassigned |
| `--font-instrument-serif` | `Instrument_Serif` italic | New name; isolated from Playfair by contract test |
| `--font-display` | `@theme inline` alias → Instrument Serif | Punctual serif utilities |
| `--font-mono` | `Geist_Mono` via its variable | Unchanged |
| `--font-geist-sans`, `--font-sans-editorial` | — | Cease to exist; no consumer may reference them |

**Consequences**

- Positive: basic invitations and admin stay pixel-stable except the declared,
  beneficial base-font repair (UA fallback → Instrument Sans app-wide).
- Positive: hex confinement and scope purity are enforced by tests, not review.
- Negative: a second token taxonomy to know about; contributors must pick the
  right scope category before adding constants (this document is the map).

**Alternatives Considered**

| Alternative | Why Rejected |
|---|---|
| Global `:root` re-skin | Visibly regresses published invitations (bleed analysis) |
| `(marketing)` route group + own layout | Pure indirection today; one surface doesn't justify a route-group split |
| Amend ADR-0002 with an exception | Reads as exception carved into an Accepted ADR; blurs why the ban existed |

**Related**

- ADR-0002: `docs/adr/0002-data-only-registry-compose-themevars.md`
  (sibling scope category; this ADR inherits its font-cycle rule and gains a
  cross-reference back)
- ADR-0001: n/a (no jsonb/renderer impact)
- Change: `openspec/changes/archive/2026-08-23-novi-landing-editorial/` (design.md D2/D3; archived 2026-08-23)
