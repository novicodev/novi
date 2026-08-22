# Design: personalizacion-step-1 — Make Declared Truth Real

## Technical Approach

Strategy 3 (per-template compose modules) + one pure `themeVars` mapper. Renderer becomes a generic dispatch: resolve id → iterate `renderOrder` through the template's adapter map → apply `wrap()` injecting `themeVars(config.theme ?? defaultTheme)`. Registry stays data-only (`CreateEventButton` ships it client-side); composition moves to renderer-only `compose.tsx` modules. Compat wrapper deleted; unknown `/[slug]` → `notFound()`. Satisfies deltas: `invitation-template` (all ADDED/MODIFIED reqs), `template-editorial-calida` (wrapper-injected vars, Playfair fix, no leak to basic), `event-management` (unchanged behavior, `DEFAULT_TEMPLATE_ID`, parity guard).

## Architecture Decisions

### D1 — Font-cycle mitigation

**Choice**: Two layers. (1) Structural: delete globals.css L143–144 (`--font-serif: var(--font-serif)`, `--font-sans-editorial: var(--font-sans-editorial)`). Nothing replaces them — layout.tsx already binds both vars to `<html>` via `next/font` classes, so removing the cycles restores inheritance and `font-serif` utilities resolve to Playfair (spec scenario "Playfair applies"). Safe globally: both selectors are scoped to `.template-editorial-calida`; a cycling declaration is always invalid-at-computed-value-time, so deletion cannot change any non-editorial computed style. Keep `background:/color:` var-consuming rules and noise/Reveal/scroll-lock. (2) Mapper guard: values are never written into a var whose own name appears inside them (`value.includes("var("+name+")")` → skip emission).

**Pathological default behavior**: `fontFamily: "var(--font-serif)"` maps to the distinct name `--invitation-font-family` (never `--font-serif`). User sees: serif headings in Playfair via the corrected `<html>` → inheritance → `font-serif` utility chain; repointing/shadowing `--font-serif` at wrapper level would recreate the cycle indirectly, so it is never done. `--invitation-font-family` is a declared-but-unconsumed contract slot in Step 1 (consumption lands with template #3 / STEP-2 section work) — deliberate: the change's purpose is a stable surface for AI config edits; basic keeps its working inline consumption (`Hero.tsx` L20).

**Alternatives rejected**:
| Option | Why rejected |
|---|---|
| Sanitization pass rewriting/stripping `var()` refs | Mutates user data silently; string surgery on arbitrary font stacks is fragile; doesn't fix the pre-existing stylesheet cycles |
| Repoint `--font-serif: var(--invitation-font-family,…)` | Indirect cycle with the pathological default (`--invitation-font-family` contains `var(--font-serif)`) |
| Omit font mapping entirely | Leaves spec scenario unimplemented; loses the forward contract |

### D2 — themeVars mapping table

**Choice**: Pure leaf module `src/templates/themeVars.ts`, table-driven. Defaults come from each registry entry's `defaultTheme` (passed in, keeping the mapper dependency-free).

```ts
export type ThemeTokens = NonNullable<InvitationConfig["theme"]>;        // 11 nullable tokens
export type ThemeVarTable = Readonly<Record<string, readonly (keyof ThemeTokens)[]>>;

export const EDITORIAL_THEME_VARS: ThemeVarTable = {
  "--bg-primary":      ["bgPrimary"],
  "--bg-surface":      ["bgSurface"],
  "--text-main":       ["textMain"],
  "--text-muted":      ["textMuted"],
  "--brand":           ["brandPrimary", "primaryColor"],
  "--accent-gold":     ["accentGold", "secondaryColor"],
  "--accent-burgundy": ["accentBurgundy"],
  "--accent-pink":     ["accentPink"],
  "--invitation-font-family": ["fontFamily"],   // NEVER --font-serif (D1)
};

export function themeVars(
  theme: ThemeTokens | null | undefined,
  defaults: Partial<ThemeTokens>,
  table: ThemeVarTable,
): React.CSSProperties;
```

Resolution per entry: first non-nullish token in the chain → else first non-nullish default → else **skip emission**. Deterministic, builds a fresh object (no mutation), unit-testable in vitest node env.

| Token(s) | Var emitted | Consumers |
|---|---|---|
| bgPrimary | `--bg-primary` | Hero, Location, PhotoShare |
| bgSurface | `--bg-surface` | Reserve, Location, PhotoShare, RSVP |
| textMain | `--text-main` | 7 sections + Countdown editorial |
| textMuted | `--text-muted` | every section |
| brandPrimary ?? primaryColor | `--brand` | Hero/Footer overlay, PhotoShare button |
| accentGold ?? secondaryColor | `--accent-gold` | all sections + Countdown separators |
| accentBurgundy | `--accent-burgundy` | PhotoShare |
| accentPink | `--accent-pink` | PhotoShare |
| fontFamily | `--invitation-font-family` | none yet (contract slot, D1) |

**Duplication resolution**: `accentGold ≡ secondaryColor` (both #D4AF37 today) and `brandPrimary ≡ primaryColor` (both #4A5D36) collapse to **one consumed var with a preference chain**: specific editorial token first, generic legacy token as fallback. Future divergence is deterministic (specific wins; setting only the legacy token still works). Rejected: emitting duplicate dead aliases (`--brand-primary`) like the old stylesheet — recreates the decorative-var antithesis of this change. Collapsing schema tokens is forbidden (frozen `InvitationConfigSchema`).

**Basic**: adopts the *mapper contract*, not the vars — its table is `{}`, `wrap()` injects nothing, sections keep reading `config.theme` inline (spec scenario "No leak to basic"; zero section-file churn). Dead `--invitation-primary/-secondary/-font` injections are deleted outright. Single contract = shared mapper + naming conventions + reserved font slot; per-template tables opt in. Template #3 recipe: declare its table in `compose.tsx`.

### D3 — Compose module split & dependency direction

**Choice**: `templates/{id}/compose.tsx` exports `{ adapters: Record<SectionId, (ctx: ComposeCtx) => ReactNode>, wrap(children, config) }`. `index.ts` stays data-only (labels/renderOrder/defaultConfig/defaultTheme); `registry.ts` imports indexes only. The renderer owns a statically-analyzable `Record<TemplateId, TemplateCompose>` — the ONLY importer of compose modules. Direction: `renderer → compose/{id} → sections → shared/*`; `registry ← index ← config/theme` (types only from validation). No runtime cycle (old compat-wrapper cycle dies with the file). Editor preview pulls sections client-side exactly as today.

**Alternatives rejected**: adapters inside `index.ts` (bloats client bundle via `CreateEventButton`'s registry import); uniform `SectionProps={config,id,preview}` across 14 sections (+150 lines, couples sections to whole config); component+propMapper pairs (structure without payoff).

### Other decisions

| Topic | Choice | Rationale / rejected alternative |
|---|---|---|
| Convenience `InvitationRenderer` component | Deleted; canonical module exports only `getRenderer`. `EditorClientWrapper` calls `getRenderer(eventMeta.template)` directly, renders null when null | Strict null semantics everywhere; no hidden basic-default. Rejected: strict convenience component (extra surface for one call site) |
| `getTemplate` typing | Returns `(typeof templateRegistry)[TemplateId] \| null` instead of `unknown` | Callers need `.defaultConfig`/`.name`; union exposes common fields |
| Display names | Registry `name` becomes user-facing ("Básico", "Editorial Cálida"); all admin surfaces read it | Today's hardcoded Spanish labels preserved verbatim; rejected: shipping "Basic Event" (visible English regression) |
| `DEFAULT_TEMPLATE_ID` | Exported from `lib/validation/event.ts`; feeds `CreateEventInputSchema.default(...)` and `CreateEventButton` initial state | Spec mandate; keeps literal inference (static enum kept, no dynamic derivation) |
| `isValidTemplateId` | Untouched, unwired | Per event-management delta (dead code, documented as such) |

## Data Flow

Public render (`[slug]`):

```mermaid
sequenceDiagram
    participant P as /[slug]/page.tsx (RSC)
    participant R as getRenderer
    participant C as compose/{templateId}
    participant S as Sections (RSC + islands)
    P->>P: Supabase fetch published row, Zod safeParse
    P->>R: getRenderer(row.template)
    alt unknown/null id
        R-->>P: null → notFound()
    else known id
        R->>C: COMPOSES[id]
        R->>C: wrap( renderOrder.map(id => adapters[id]({config, preview})) , config)
        C->>C: themeVars(config.theme ?? defaultTheme, EDITORIAL_TABLE)
        C->>S: themed wrapper div.template-editorial-calida > sections
        S-->>P: tree; islands hydrate client-side
    end
```

Editor preview: `EditorClientWrapper` ("use client", Zustand `config`) → `getRenderer(eventMeta.template)` → same compose path with `preview: true` → re-renders on `updateSection`. Identical graph, CSR context — guaranteed public/preview parity.

## File Changes

| File | Action | Description |
|------|--------|-------------|
| `src/templates/themeVars.ts` | Create | Pure token→CSS-var mapper + `EDITORIAL_THEME_VARS` (D1/D2) |
| `src/templates/themeVars.test.ts` | Create | Mapper units incl. font-cycle + collision-guard cases |
| `src/templates/basic-event-v1/compose.tsx` | Create | 7 adapters + `wrap()` (no custom props) |
| `src/templates/editorial-calida-v1/compose.tsx` | Create | 7 adapters + `wrap()` with `themeVars` injection |
| `src/invitations/renderer/InvitationRenderer.tsx` | Modify | Generic dispatch over registry+composes; delete switch/convenience/section imports |
| `src/components/invitations/InvitationRenderer.tsx` | Delete | Compat wrapper (single consumer repointed) |
| `src/app/globals.css` | Modify | Remove token block L133–144 (keep background/color rules, noise, Reveal) |
| `src/app/[slug]/page.tsx` | Modify | Delete basic-fallback block; `if (!Renderer) notFound()` |
| `src/lib/validation/event.ts` | Modify | Export `DEFAULT_TEMPLATE_ID` |
| `src/lib/actions/events.ts` | Modify | `getTemplate(t)?.defaultConfig ?? basicDefaultConfig` |
| `src/app/(admin)/admin/events/[id]/edit/page.tsx` | Modify | Same seed lookup |
| `src/app/(admin)/admin/events/page.tsx` | Modify | Label via `getTemplate()?.name` |
| `src/app/(admin)/admin/events/CreateEventButton.tsx` | Modify | Options/labels/default from registry |
| `src/app/(admin)/admin/events/[id]/edit/EditorClientWrapper.tsx` | Modify | Import canonical `getRenderer`; strict-null preview |
| `src/templates/basic-event-v1/index.ts`, `editorial-calida-v1/index.ts` | Modify | Comment accuracy only (data-only contract intact) |
| `src/templates/registry.test.ts` | Create | Enum↔registry parity + adapters≡renderOrder invariant |

~18 files (13 modified/new + 2 comments + 3 test files, 1 delete). Above the ~13-file estimate but every extra item is a ≤6-line edit or test; line count stays ≈250–320 → single PR holds.

## Interfaces / Contracts

```ts
// invitations/renderer
export function getRenderer(id: string | null | undefined): React.FC<{ config: InvitationConfig; preview?: boolean }> | null;

// templates/{id}/compose.tsx
export type ComposeCtx = { config: InvitationConfig; preview?: boolean };
export type TemplateCompose = {
  adapters: Record<SectionId, (ctx: ComposeCtx) => React.ReactNode>;
  wrap: (children: React.ReactNode, config: InvitationConfig) => React.ReactNode;
};
```

Invariants pinned by tests: `Object.keys(adapters)` deep-equals `renderOrder` (per template); `Object.keys(templateRegistry)` ≡ `TemplateIdSchema.options`; `themeVars` purity + null-fallback + no self-referencing emission.

## Testing Strategy

| Layer | What | How |
|-------|------|-----|
| Unit (vitest, node) | themeVars: defaults path equals current hexes; null/absent → defaultTheme; chains (`accentGold ?? secondaryColor`); purity/no-mutation; `fontFamily="var(--font-serif)"` never yields `--font-serif`; synthetic collision-guard case | `themeVars.test.ts` |
| Unit | getRenderer null contract (existing suite survives); parity; adapters≡renderOrder | `InvitationRenderer.test.ts`, `registry.test.ts` |
| Build gate | Visual/CSS application (untestable without jsdom): lint + tsc + build; defaults-path visual equality argued from verified hex identity | `pnpm lint/build` |

## Migration / Rollout

No migration, flags, or schema/jsonb changes. Rollback = single-PR revert. Intentional visible deltas (documented in proposal/specs): stored editorial themes now apply; Playfair activates; admin labels sourced from registry names.

## Open Questions

- None blocking. Verify-phase watchpoint: confirm Playfair (not Tailwind's default serif) wins the cascade once cycles are removed — next/font class on `<html>` vs `@theme` defaults; asserted by spec scenario, checked visually at build gate.
