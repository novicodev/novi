# ADR-0002: Data-Only Registry + Per-Template Compose/themeVars Contract

**Status**: Accepted

**Date**: 2026-08-21

**Context**

The 2026-08-21 personalization audit found that declared truth ≠ runtime behavior for invitation templates:

- `config.theme` was **inert**: editorial tokens stored in DB were ignored because `globals.css` hardcoded every token under `.template-editorial-calida` (L133–147); basic's wrapper-injected `--invitation-primary/-secondary/-font` had zero consumers.
- Composition knowledge lived in the renderer as a hand-written switch; `renderOrder` arrays were declared in both templates but **never iterated**, and template ids were hardcoded at 9 sites outside `src/templates/**`.
- Two renderer entry points existed (canonical factory + compat re-export), violating ADR-0001's "we will NOT use two separate renderers".
- Latent CSS bug: self-referencing custom properties (`--font-serif: var(--font-serif)` in globals.css L143–144) form a cycle → guaranteed-invalid at computed-value time → Tailwind's `font-serif` utility silently fell back to inherited Geist Sans. The intended Playfair wiring (`next/font/google`, `variable: '--font-serif'` on `<html>`) was a no-op inside the template scope.

Constraints shaping the decision: `CreateEventButton.tsx` ("use client") imports `templateRegistry` directly, so registry data ships in the client bundle today and tomorrow; vitest runs node-env only (no jsdom), so only pure functions are unit-testable; the MVP forbids schema/jsonb changes; STEP-2 and AI-driven config edits need stable, machine-readable surfaces.

This decision **reverses the previously specced styling mechanism** (`invitation-template` mandated stylesheet-scoped tokens in `globals.css`) and records why before the delta specs merge over it.

**Decision**

Three coupled rules, effective with `personalizacion-step-1`:

1. **Registry stays data-only.** `templates/{id}/index.ts` exports labels, `renderOrder`, `defaultConfig`, `defaultTheme`, and `definitions` (editor-editable field data per the component-definitions spec) — never components or functions. Everything outside `src/templates/**` resolves ids, labels, options, seed configs, and editor definitions via registry exports (`getTemplate`, `DEFAULT_TEMPLATE_ID`). A static `TemplateIdSchema` (`z.enum`) remains the validation literal, guarded by a parity test asserting `Object.keys(templateRegistry) ≡ TemplateIdSchema.options`; drift fails `pnpm test`. The DB `CHECK (template IN (...))` stays the second line of defense and is updated only by a future migration.

2. **Composition lives in `templates/{id}/compose.tsx`, imported only by the renderer.** Each compose module exports `{ adapters: Record<SectionId, (ctx) => ReactNode>, wrap(children, config) }`. The renderer iterates the entry's `renderOrder` through the adapter map and applies `wrap()`, preserving RSC + client islands (adapters are plain functions returning elements from statically analyzable imports). Invariant pinned by test: `Object.keys(adapters)` deep-equals `renderOrder`.

3. **Theming is wrapper-injected CSS variables produced by one pure mapper.** `src/templates/themeVars.ts` maps theme tokens to custom properties via a per-template table with preference chains (`--brand`: brandPrimary ?? primaryColor; `--accent-gold`: accentGold ?? secondaryColor), falling back per token to the registry entry's `defaultTheme`, skipping emission when nothing resolves. `wrap()` injects the result onto the wrapper root; `globals.css` MUST NOT declare per-template token blocks (noise overlay, Reveal, scroll-lock rules stay). Basic adopts the mapper contract with an empty table and keeps reading `theme.*` inline in sections.

   **Font-cycle rule (do not regress):** a value containing `var(--x)` MUST NEVER be written into custom property `--x` on the same element — direct or indirect cycles invalidate the property subtree-wide and silently disable font utilities. Fonts map into the distinct `--invitation-font-*` slot family — `--invitation-font-family` plus the typography trio `--invitation-font-serif` / `--invitation-font-sans` / `--invitation-font-script` (astro-pattern-system), each resolved by a `firstNonNullish` preference chain — and the next/font-provided `--font-serif` / `--font-sans-editorial` definitions on `<html>` must inherit untouched (this is what re-enables Playfair). Runtime loading of the trio (Google Fonts OFL, config-driven per template) uses `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=…&display=swap">` emitted by an RSC `FontLinks` (React 19 head-hoisting) — non-blocking first paint, `display=swap`.

**Why (the non-obvious part)**

- Inert config was worse than absent config: users could type theme values that silently did nothing. Making stored values apply is a declared, intentional visible change.
- AI-readiness path: STEP-2 lets AI edit `config.theme` safely only if the render contract is deterministic — pure mapper, named fallbacks, no hidden hardcodes. The `--invitation-font-*` slots are now consumed by `editorial-calida-v1` (trio emitted at its wrapper; loaded at runtime via `FontLinks` with `display=swap`).
- Bundle boundary: component-carrying registries would drag all 14 section components into every admin page's client bundle via `CreateEventButton`. Data-only indexes keep that payload unchanged; sections load only where rendering happens (public RSC graph, editor preview graph).

**Consequences**

- Positive: one renderer (ADR-0001 conformance restored); adding UI surfaces (admin lists, create dialog) cannot drift from templates; theming testable as a pure function; Playfair actually renders.
- Positive: unknown template id ⇒ strict `null` ⇒ `/[slug]` returns 404 instead of silently rendering basic.
- Negative: editorial rows whose stored themes differ from defaults visibly change appearance (intended); admin display names now come from registry data (kept Spanish to preserve current labels).
- Negative: one indirection layer (adapter map) between renderer and sections; contributors must touch two files to add a section (`renderOrder` + adapter).
- Neutral: byte-level DOM diff on the editorial wrapper gains an inline `style` of injected vars by design; element tree/classes stay identical on the defaults path.

**Template #3 recipe** (e.g. `template-elegante-v1`)

1. Create `src/templates/<id>/` with `config.ts` (`defaultConfig` + `renderOrder` + `SectionId`), `theme.ts` (`defaultTheme`), `definitions.ts` (editor surface as pure data — types from `src/lib/editor/definitions.ts`, labels/controls/fallbackKeys; the definitions completeness test enforces schema coverage), `sections/*`, data-only `index.ts` exposing `definitions`.
2. Add `compose.tsx`: one adapter per `SectionId` + `wrap()` declaring its own `ThemeVarTable` (fonts into the `--invitation-font-*` slots; the trio's defaults live in the template's `theme.ts`).
3. Register the entry in `templates/registry.ts`; add the id to `TemplateIdSchema` and export any new default. Parity test enforces sync.
4. Ship a migration updating the `events.template` CHECK constraint **pre-rows — same change for the demo, later for future templates** — code-side keys must match it (parity test guards code; CHECK guards data).
5. Renderer **logic** needs zero changes: dispatch is generic over the registry + static compose record; registration means exactly **one `COMPOSES` line** added to the renderer's static record. The only genuinely automatic pick-ups are the parity guard (enum ↔ registry) and the registration-economy check (entry `.definitions` ≡ module import); the remaining guards need scoped syncs — `definitions.test.ts` (TEMPLATE_IDS + `loadDefs` branch + exemption sets), `registry.test.ts` (local COMPOSES map) and `source-contracts.test.ts` (case-6 pin) — guards, not editor/renderer logic.

**Recorded follow-ups (intentionally deferred, do not silently drop)**

- `musicUrl` control: consumed by `editorial-calida-v1`'s `music` section (shared `MusicPlayer`) — the v1 dead-surface exemption is lifted; basic/elegante keep a per-template exemption ("not consumed by this template's renderOrder").
- `imageList` control type: future extension for galleries expressed as list-of-URL fields; until then galleries stay bespoke panels (Storage upload + reorder + limit-12).

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Keep stylesheet tokens, generate CSS at runtime | No wrapper style attr | Server-side stylesheet generation per event = SSR complexity/caching; still not config-reactive in preview | Doesn't fix inertness cleanly |
| Sanitize/rewrite `var()` refs in incoming values | Keeps single var namespace | Silent mutation of user strings; fragile string surgery; leaves stylesheet cycles unfixed | Guard-by-distinct-name is deterministic |
| Adapters inside `index.ts` | One file per template | Client bundle grows (registry ships via CreateEventButton) | Violates bundle boundary |
| Uniform `SectionProps={config, sectionId, preview}` on all 14 sections | Simplest renderer loop | Rewrites 14 files (~+150 lines); couples sections to whole-config type | Blows PR budget; no payoff yet |
| Component + propMapper pairs | Typed Component refs | Extra structure, same effect as adapters | Indirection without benefit |
| Derive `TemplateIdSchema` from registry keys | Single source at type level | `as [TemplateId, ...]` cast; couples validation module imports to section components | Static enum + parity test achieves drift protection free |

**Related**

- ADR-0001: `docs/adr/0001-jsonb-dual-rsc-zustand.md` (dual jsonb + single renderer invariant this ADR restores)
- ADR-0003: `docs/adr/0003-scoped-token-injection-non-template-surfaces.md` (sibling scope taxonomy — named non-template surface blocks like `.landing`; inherits this ADR's font-cycle rule, both scopes forbidden from `:root`)
- ADR-0004: `docs/adr/0004-private-first-intake-separated-from-events.md` (public request intake is separate from invitation production data)
- Change: `openspec/changes/personalizacion-step-1/` (proposal.md, exploration.md §A–§C, design.md D1–D3, doc-review-report.md gap #2)
- Delta specs merged at archive: `openspec/specs/invitation-template`, `openspec/specs/template-editorial-calida`
- Implementation anchors: `src/templates/themeVars.ts`, `src/templates/*/compose.tsx`, `src/invitations/renderer/InvitationRenderer.tsx`
