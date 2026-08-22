# Proposal: personalizacion-step-1 — Make Declared Truth Real

## Intent

Audit (2026-08-21): declared ≠ runtime — editorial ignores `config.theme` (globals.css hardcodes tokens), basic wrapper vars dead, `renderOrder` never iterated, ids hardcoded at 9 sites, dual renderers. Unblocks STEP-2 + AI config edits.

**Declared visible change**: previously-ignored stored editorial theme tokens now apply (delta ≈ 0: no UI ever set them; only hand-edited rows shift). Fonts may visibly change: self-reference cycle (`--font-serif`) silently disabled Playfair; fix re-enables it. Backward compatible: no schema change; blobs render identically (hexes pre-verified equal).

## Scope

### In Scope
1. **Theme connection** — pure `themeVars(theme)` mapper (`src/templates/themeVars.ts`), `?? defaultTheme` fallbacks applied per-template via `wrap()`; globals.css keeps noise/Reveal/scroll-lock; MUST avoid same-name var self-injection (font-cycle trap).
2. **Data-driven composition** — renderer loops `renderOrder` via per-template adapter map + `wrap()` (byte-identical markup); compose module renderer-only; registry stays component-free (CreateEventButton ships registry client-side).
3. **Registry-everywhere** — 9 touchpoints (exploration §C) via `getTemplate`; export `DEFAULT_TEMPLATE_ID`; static `TemplateIdSchema` + registry parity test; DB CHECK untouched.
4. **Renderer unification** — delete compat wrapper; repoint `EditorClientWrapper`; `[slug]` unknown → `notFound()`.

### Out of Scope
Definitions layer; dynamic editor forms; UI for intro/photoShare/musicUrl/theme; layout.order; Countdown variants; overrides; moving basic sections (P1); migrations; new deps.

## Capabilities

New capabilities: none.

Modified:
- `invitation-template`: styling contract → runtime CSS-var generation from `config.theme`; registry drives labels/options/defaultConfig/`DEFAULT_TEMPLATE_ID` + parity test; factory renderOrder-driven, compat removed, null→caller-decides.
- `template-editorial-calida`: vars wrapper-injected not stylesheet; drop dead `--invitation-primary` ref; fonts scenario reflects working Playfair.

No deltas needed: `public-invitation` (unknown→404 already required), `event-management`, `invitation-editor`, `shared-primitives`.

## Approach

Strategy 3: per-template adapter Record + `wrap()`; statically imported (RSC/islands intact); themeVars module; lookups via `getTemplate`.

## Affected Areas

Modified: renderer; new `templates/*/compose.tsx`, `index.ts` ×2, `templates/themeVars.ts`(+test); `globals.css`; `[slug]/page.tsx`; `lib/actions/events.ts`; admin list/edit pages; `CreateEventButton`; `EditorClientWrapper`; `lib/validation/event.ts`. Deleted: compat `components/invitations/InvitationRenderer.tsx`.

~13 files / ~250–320 lines < 400 → single PR (ask-always holds). No new stack additions.

## Risks

- globals.css token regression (Low-Med) — hex equality pre-verified; lint+tsc+build gate.
- Naive fontFamily map recreates cycle (Med) — sanitize `var()` refs/distinct names; unit cases.
- Bundle growth via component-carrying registry (Low) — compose split keeps it data-only.

## Rollback Plan

Single-PR `git revert`; no migration/flags; DB/configs untouched.

## Testing Strategy

Vitest unit (TDD): themeVars mapper incl. font-cycle cases; getRenderer null contract; adapters-keys ≡ `renderOrder` invariant; TemplateIdSchema↔registry parity; label/defaultConfig lookups. Untestable without integration layers/jsdom: real CSS application/visual output — verify compensates via lint+tsc+build.

## Documentation Impact

- [ ] Architecture docs: delta specs merged at archive.
- [x] ADR, feature docs, other: none required.
- [ ] Apply-phase doc fixes (doc-review gap #1, approved): root `README.md` ~L67 and `features/invitations/README.md` ~L32 reference the deleted compat wrapper — one-line updates each; fold into tasks.md.
- [ ] ADR-0002 "data-only registry + per-template compose/themeVars contract" written during design/apply (rationale: doc-review-report.md; amendment B approved 2026-08-21).

## Success Criteria

- Rendering derives from `config.theme`; defaults match current visuals
- Playfair applies; zero self-referencing custom properties
- Zero hardcoded ids outside `src/templates/`; unknown `/[slug]` → 404
- Suites + build green; markup byte-identical
