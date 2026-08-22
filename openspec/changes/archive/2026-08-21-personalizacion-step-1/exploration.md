# Exploration: personalizacion-step-1 — "make declared truth real"

> Read-only grounding investigation for P0 Step 1: connect editorial config.theme → CSS
> vars, make renderer data-driven over renderOrder, registry-everywhere, unify renderer +
> unknown→404. All findings verified against source 2026-08-21.

## Current State

### A. Theme connection mechanics

**Editorial CSS vars consumed by sections** (`src/templates/editorial-calida-v1/sections/*.tsx`,
68 matches, **8 distinct names**):

| Var | Consumers |
|---|---|
| `--bg-primary` | Hero, Location, PhotoShare (+ ring-offset in Hero) |
| `--bg-surface` | Reserve, Location, PhotoShare, RSVP (+ ring-offset RSVP) |
| `--text-main` | Intro, Location, PhotoShare, Reserve, Hero, Footer, RSVP + shared Countdown variant="editorial" |
| `--text-muted` | every section |
| `--brand` | Hero overlay, Footer overlay, PhotoShare share-button — **sections use `--brand`, NOT `--brand-primary`** |
| `--accent-gold` | all sections + Countdown editorial separators |
| `--accent-burgundy` | PhotoShare only |
| `--accent-pink` | PhotoShare only |

`globals.css` L133-147 hardcodes all of them under `.template-editorial-calida`
(#f7f5f0 / #ffffff / #3b2e2b / #6e5a44 / #4a5d36 / #d4af37 / #6b1d2f / #f8e2e2)
plus `background:`/`color:` rules. It also declares `--brand-primary` which NO section consumes.

**NEW FINDING — basic's injected vars are also dead**: `BasicEventRenderer`
(`src/invitations/renderer/InvitationRenderer.tsx` L56-60) injects
`--invitation-primary/-secondary/-font` onto its wrapper with `?? "#111827"` etc., but a repo-wide
grep shows those three vars have **zero consumers** — no section, no CSS rule. Basic actually
consumes `config.theme` via **inline styles inside sections only**
(e.g. `Hero.tsx` L16-22 `backgroundColor: theme.primaryColor ?? "#111827"`).
So today BOTH mechanisms are disconnected: editorial ignores config.theme entirely;
basic reads it ad-hoc per-section and its wrapper vars are decorative.

**Font cycle gotcha (latent bug)**: globals.css L143-144 declare
`--font-serif: var(--font-serif);` and `--font-sans-editorial: var(--font-sans-editorial);`
— self-referencing custom properties are a CSS cycle → guaranteed-invalid on that subtree.
Consequence: Tailwind's `font-serif` utility inside `.template-editorial-calida` resolves to
nothing and falls back to *inherited* font-family (Geist Sans from `<html>`). The intended
Playfair wiring is broken/no-op today. Critical for design: `defaultTheme.fontFamily` is the
literal string `"var(--font-serif)"`; mapping fontFamily → `--font-serif` on the same element
would recreate the identical cycle. Design must inject fonts into differently-named vars or
sanitize `var()` reference values.

**Where unified generation should live**: one pure function
`(theme: InvitationConfig["theme"]) => React.CSSProperties` producing ALL token vars with
null-coalescing defaults (pattern already proven in BasicEventRenderer L57-59; editorial
defaults come from `defaultTheme`). Candidate location: `src/templates/themeVars.ts` (leaf module,
imports nothing but types) so both renderer wrappers consume it. Mapping needs decisions:
`brandPrimary → --brand` (and drop/keep unused `--brand-primary`); `accentGold` vs duplicate
`secondaryColor` (#D4AF37 both — dedupe or fallback chain); `primaryColor → --brand?`;
fontFamily handling per gotcha above. Keep noise-overlay / Reveal / scroll-lock CSS in
globals.css — only the token block moves.

**SSR/hydration**: `InvitationRenderer.tsx` has NO `"use client"` → shared component compiled
into BOTH graphs: RSC on `/[slug]` (async server page), CSR inside editor preview
(`EditorClientWrapper.tsx` is `"use client"` L1). This works today and survives the refactor as
long as component/adapters maps stay statically analyzable imports (no dynamic require).
Inline style objects with custom props are plain `{[k: string]: string}` — serializable across
the RSC boundary; React supports custom properties in style objects in both graphs.
Client islands stay islands: basic Countdown/Gallery/RSVP + editorial Hero/Footer are
`"use client"`; editorial Intro/Reserve/RSVP/Location wrap client islands (GuestGreeting,
Countdown, WhatsAppRSVP, MapEmbed) in Suspense from RSC context.

**color-mix()/opacity modifiers**: usages tied to these vars —
`border-[var(--accent-gold)]/20`, `/30`, `/10` rings, `bg-[var(--brand)]/90`,
`opacity-[0.08]` overlays, `bg-[color-mix(in_srgb,var(--bg-primary)_82%,transparent)]`
(Hero L54), inline `color-mix(in srgb, var(--text-main) 78%, transparent)` (Footer L66).
Tailwind opacity modifiers compile to `color-mix(in oklab, var(--x) N%, transparent)` — resolved
at computed-value time against whatever ancestor defines the var, so runtime injection is
equivalent to stylesheet definition. No breakage expected; only failure mode is an undefined var
(falls back toward transparent/initial), prevented by `??` defaults in the mapper.

### B. Data-driven composition constraints

**Props signature catalogue (14 sections)**:

BASIC (`src/components/invitations/sections/*`):
| Section | Props | Client |
|---|---|---|
| Hero | `{hero, event, theme}` | no |
| Countdown | `{countdown, eventDate}` (own interval hook, NOT shared useCountdown) | yes |
| EventInfo | `{event}` | no |
| Gallery | `{gallery}` | yes |
| Location | `{location}` | no |
| RSVP | `{rsvp, preview?}` | yes |
| Footer | `{event}` | no |

EDITORIAL (`src/templates/editorial-calida-v1/sections/*`):
| Section | Props | Client |
|---|---|---|
| Hero | `{hero, event}` | yes (scroll-gate effects) |
| Intro | `{intro?}` | no (Suspense→GuestGreeting) |
| Reserve | `{event, countdown}` | no (Suspense→shared Countdown) |
| Location | `{location?}` | no (MapEmbed island) |
| RSVP | `{rsvp}` — **no preview prop** | no (Suspense→WhatsAppRSVP) |
| PhotoShare | `{photoShare?, gallery?, eventName?}` | no |
| Footer | `{event, hero?}` | yes (IntersectionObserver) |

Heterogeneity: every prop is `config[section]`, `config.event.*`, `preview`, or a derived combo
(PhotoShare's eventName). No section takes arbitrary inputs — good news for uniform passing.

**Strategies compared**:

1. **Whole-config slice per section** (`config[id]`) — insufficient alone: Countdown needs
   `eventDate`, PhotoShare needs derived `eventName`, basic Hero needs `theme`, RSVP needs
   `preview`. Effort Low, doesn't fit.
2. **Standardize SectionProps = {config, sectionId, preview}** — rewrite all 14 signatures.
   Uniform, cleanest long-term, but touches 14 files and couples every section to full-config
   type. Effort Medium-High.
3. **Per-template adapter map** — template exports
   `Record<SectionId, (ctx) => ReactNode>` render functions (adapters keep exact current JSX
   calls). Renderer loops `template.renderOrder.map(id => adapters[id]({config, preview}))`.
   Zero changes to section components; composition knowledge stays in the template folder;
   pure/testable. Effort Low.
4. **Component map + prop-mapper pairs** `{Component, props(ctx)}` — middle ground, slightly more
   structure than needed.

**Recommendation: Strategy 3** (adapter/render-function map per template). Rationale: smallest
diff (2 index files instead of 14 section files), preserves byte-identical current markup,
RSC/client boundary untouched (adapters are plain functions returning elements, statically
imported), and renderOrder finally drives iteration exactly as both config.ts comments claim.
Wrapper differences solved by extending each template entry with a `wrap(children, config)`
function: editorial wraps with `className="template-editorial-calida"` + `<Reveal/>` +
`div#invitation-content`; basic wraps with the var style object + `bg-background text-foreground`.

**Renderer test pins** (`src/invitations/renderer/InvitationRenderer.test.ts`): asserts
getRenderer returns non-null function for both ids; null for null/undefined/""/unknown/"basic-event-v2".
These survive the refactor IF getRenderer keeps its contract. No test pins the basic-fallback
behavior (that lives untested in `[slug]/page.tsx`). Theme/intro/photoShare/publishable describe
blocks test validation schemas only — unaffected. New invariant worth adding:
per-template `Object.keys(adapters)` deep-equals `renderOrder` (catches drift when adding sections).

**Where the section map lives**: upgrade `templates/*/index.ts`. Today they export string-label
maps (`sections: {hero: "Hero", ...}`) — replace with adapter/component Record keyed by the same
SectionIds. Circular import risk assessed: `registry ← index ← sections ← shared/{components,hooks}`;
sections import `@/lib/validation/invitation` **type-only** (erased at runtime); renderer currently
comments "import directly to avoid cycle with compat wrapper" — that old cycle dies with the compat
wrapper. After refactor renderer imports ONLY registry. **No runtime cycle exists.**
Bundle caveat: `CreateEventButton.tsx` ("use client") imports `templateRegistry` directly today, so
registry data already ships client-side; adding component imports makes that client bundle include
all section components. Acceptable for this app's size, but if unwanted, put adapters in a sibling
`templates/*/compose.tsx` imported ONLY by the renderer, leaving index.ts as pure data.

### C. Registry-everywhere inventory (complete enumeration)

Hardcoded ids / direct template imports OUTSIDE `templates/*` themselves:

| # | File:Lines | Today | Registry-driven replacement |
|---|---|---|---|
| 1 | `src/lib/validation/event.ts` L4 | `z.enum(["basic-event-v1","editorial-calida-v1"])` | KEEP static enum + add vitest parity test vs `Object.keys(templateRegistry)` (see below); L21 default → exported `DEFAULT_TEMPLATE_ID` const |
| 2 | `src/lib/actions/events.ts` L10-11, L41-42 | imports both defaultConfigs; ternary | `getTemplate(template)?.defaultConfig ?? basicDefaultConfig` (schema guarantees known id; keep defensive fallback) |
| 3 | `src/app/(admin)/admin/events/[id]/edit/page.tsx` L4-5, L42-43 | same ternary for corrupt-draft seed | same lookup |
| 4 | `src/app/(admin)/admin/events/CreateEventButton.tsx` L8-11, L21 | hardcoded TEMPLATE_OPTIONS labels + useState default | derive from `Object.values(templateRegistry)` ({id, name}); default from DEFAULT_TEMPLATE_ID |
| 5 | `src/app/(admin)/admin/events/page.tsx` L105-107 | label ternary | `getTemplate(ev.template)?.name ?? ev.template` |
| 6 | `src/app/(admin)/admin/events/[id]/edit/EditorClientWrapper.tsx` L253-254 | label ternary | same lookup (L666 passes template through unchanged — fine) |
| 7 | `src/app/[slug]/page.tsx` L100 | `getRenderer("basic-event-v1")` fallback block | delete block; `if (!Renderer) notFound()` |
| 8 | `src/invitations/renderer/InvitationRenderer.tsx` L88-95 switch, L106 `?? "basic-event-v1"` | hand switch + basic default | generic dispatch over registry; strict convenience (see D) |
| 9 | `src/components/invitations/InvitationRenderer.tsx` | whole file | DELETE |
| 10 | Tests (`InvitationRenderer.test.ts`, `invitation.test.ts`) | id strings/defaultConfig imports | assertions remain valid; optionally add parity tests |

DB note confirmed: CHECK constraint lives in migrations 20260820000001/000002/000003
(`template IN ('basic-event-v1','editorial-calida-v1')`). **Stays as-is this change** — no migration;
code-side keys must continue matching it (parity test guards).

Dead code discovered: `getTemplate()` and `isValidTemplateId()` (registry.ts L20-26) are exported
but referenced NOWHERE today. Step 1 gives getTemplate its first real consumers.

**TemplateIdSchema derivation vs cycles**: runtime chain would be
`validation/event.ts → templates/registry → templates/*/index → */config → (type-only invitation)`.
No cycle. BUT deriving z.enum dynamically requires an `as [TemplateId, ...TemplateId[]]` cast and
couples the validation module to the full template graph — any future client-side importer of
`validation/event.ts` would pull section components into its bundle. Recommended: static enum kept
as-is + **drift-guard parity test** (asserts Object.keys(templateRegistry) === TemplateIdSchema.options).
Zero risk, keeps literal inference, single-source drift protection without import coupling.

### D. Renderer unification + 404

Importers today:
- Canonical `@/invitations/renderer/InvitationRenderer`: `[slug]/page.tsx` ({getRenderer});
  its own test file. 
- Compat `@/components/invitations/InvitationRenderer`: `EditorClientWrapper.tsx` L9 — the ONLY
  consumer (compat merely re-delegates to factory; both apply `templateId ?? "basic-event-v1"`).

Winning semantics: **null → caller decides**. Keep `getRenderer(id|null|undefined) → FC|null`.
The convenience `InvitationRenderer` component should either be deleted or made STRICT
(no basic-default; renders null for unknown — callers who need 404 call getRenderer themselves).
What breaks if compat file is deleted: exactly one import line (EditorClientWrapper L9 → repoint
to canonical path). Nothing else.

`[slug]/page.tsx` L94-105: currently `if (!Renderer)` → try basic fallback → else notFound().
Replacement flow: `const Renderer = getRenderer(templateId); if (!Renderer) notFound(); return <Renderer …/>`.
generateMetadata untouched. EditorClientWrapper passes `eventMeta.template` straight through
(no `?? "basic-event-v1"` there — the audit hint was imprecise; the defaulting lived inside the two
wrapper components being deleted). Post-change, an impossible-per-CHECK unknown template in the
editor renders empty preview silently — acceptable; optional hardening: edit page could
notFound() early on invalid template (out of minimal scope).

### E. Risks / constraints for design

- **No DB/schema change**: draft_config/published_config jsonb shapes untouched; theme tokens
  already nullable in Zod; zero migration required.
- **Intentional visible behavior change**: rows whose stored editorial theme tokens differ from
  defaults will change appearance (today hardcode wins; after fix stored values win). That IS the
  fix — but design/spec must state it explicitly. Same for theme fields users could already type
  in the editor (e.g. "Fuente" input, EditorClientWrapper L643-652) that silently did nothing.
- **Font-cycle trap** (see A): fontFamily mapping must not write `var(--font-serif)` into
  `--font-serif` on the same element.
- **Vitest env is node, no jsdom** (vitest.config.ts): actual CSS-var application/visual output is
  UNTESTABLE at unit level. Testable pure surfaces: themeVars mapper, getTemplate/getRenderer null
  contract, registry↔enum parity, per-template adapters-keys===renderOrder invariant, label lookups.
- **Blast radius sanity check**: ~13 modified/new files (renderer, 2 template indexes, themeVars
  helper + test, globals.css, [slug] page, events action, edit page, events list page,
  CreateEventButton, EditorClientWrapper, validation/event.ts, renderer test) + 1 deleted
  (compat wrapper). Estimated ≈220-320 changed lines → fits ONE PR under the 400-line budget
  (risk: Low-Medium). The ~10-file estimate was slightly optimistic; line budget holds comfortably.

## Affected Areas

- `src/invitations/renderer/InvitationRenderer.tsx` — core rewrite: generic loop + wrappers
- `src/templates/basic-event-v1/index.ts`, `src/templates/editorial-calida-v1/index.ts` — adapter maps + wrap()
- NEW `src/templates/themeVars.ts` (+ `.test.ts`) — unified token→CSS-var mapper
- `src/app/globals.css` — remove hardcoded token block (keep noise/Reveal/scroll-lock)
- `src/components/invitations/InvitationRenderer.tsx` — DELETE
- `src/app/[slug]/page.tsx` — unknown→notFound()
- `src/lib/actions/events.ts`, `src/app/(admin)/admin/events/[id]/edit/page.tsx` — defaultConfig via registry
- `src/app/(admin)/admin/events/page.tsx`, `CreateEventButton.tsx`, `EditorClientWrapper.tsx` — labels/options via registry
- `src/lib/validation/event.ts` — DEFAULT_TEMPLATE_ID (+ parity test elsewhere)

## Approaches

1. **Adapter-function map per template (Strategy 3)** — recommended above.
   - Pros: smallest diff; markup preserved exactly; no section churn; template-local knowledge;
     pure/testable; kills both dead-metadata problems (renderOrder iterated, theme vars injected).
   - Cons: introduces one indirection layer (ctx → element); less "standardized" than uniform props.
   - Effort: Low

2. **Uniform SectionProps={config, sectionId, preview}** across all 14 sections.
   - Pros: most uniform API; simplest possible renderer loop.
   - Cons: touches 14 files (~+150 lines); couples sections to whole config; bigger PR.
   - Effort: Medium-High

3. **Component+propMapper pairs** — compromise.
   - Pros: typed Component references retained.
   - Cons: extra structure without clear payoff over (1).
   - Effort: Low-Medium

## Recommendation

Approach 1 + unified `themeVars` mapper applied by each template's `wrap()`, registry-driven
lookups everywhere per table C, compat wrapper deleted, `[slug]` unknown→notFound(),
static TemplateIdSchema kept with parity drift-guard test. Fits single PR ≤400 lines.

## Risks

- Editorial rows with customized-but-ignored theme tokens will visibly change appearance
  (intended fix; must be called out in proposal/spec).
- Font-family self-reference cycle if mapping is naive (documented mitigation required).
- Client bundle growth if CreateEventButton keeps importing a registry that now carries
  component/adapters (mitigation: compose module split if desired).
- Visual regression risk concentrated in globals.css removal — mitigate with explicit
  default-equality check (hardcoded hexes == defaultTheme values, verified identical here).

## Ready for Proposal

Yes — scope is verified end-to-end, replacement strategies enumerated per touchpoint, blast
radius measured (≈13 files, ≈250-320 lines, single-PR viable). Orchestrator should tell the user:
Step 1 is implementable as scoped; the only product-visible change is stored-theme values now
actually applying to editorial invitations.
