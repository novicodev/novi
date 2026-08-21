# Tasks: personalizacion-step-1 — Make Declared Truth Real

Legend: **[P]** PURE refactor (no behavior change) · **[B]** behavior-changing. Δ = est. changed lines (add+del).

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~450–540 gross (≈330–380 production, ≈130–150 tests) |
| 400-line budget risk | Medium |
| Chained PRs recommended | Yes |
| Suggested split | PR 1 = Phases 1–2 (additive) → PR 2 = Phases 3–8 (activation) |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

```text
Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: Medium
```

Honest adjustment vs proposal's single-PR expectation: design's ≈250–320 measures production-net; raw `additions+deletions` crosses 400 because compose↔renderer JSX motion double-counts (~140) plus 3 new test files (~145). Each work unit stays <400 alone; single PR only viable as size:exception. ask-always ⇒ user picks before sdd-apply.

### Suggested Work Units

| Unit | Goal | Likely PR | Notes |
|------|------|-----------|-------|
| 1 | themeVars mapper (TDD) + compose modules + registry guards; zero consumers yet | PR 1 | base main; additive, green build/tests, independently revertable |
| 2 | Renderer dispatch, registry sweep, wrapper deletion, CSS cleanup, notFound, docs | PR 2 | base = PR 1 branch; all behavior deltas |

## Phase 1: themeVars Mapper (STRICT TDD)

- [x] 1.1 RED — write `src/templates/themeVars.test.ts`: defaults-path hexes (#F7F5F0 #FFFFFF #3B2E2B #6E5A44 #4A5D36 #D4AF37 #6B1D2F #F8E2E2); null/absent→defaultTheme per token; chains brandPrimary??primaryColor / accentGold??secondaryColor; purity (two calls deep-equal, input unmutated); **font-cycle trap**: fontFamily="var(--font-serif)" emits `--invitation-font-family`, never `--font-serif`; synthetic self-reference skip; all-null⇒var absent (never undefined). ~85Δ. Test: suite fails (module missing). Deps: none.
- [x] 1.2 GREEN — create `src/templates/themeVars.ts`: `ThemeTokens`, `ThemeVarTable`, `EDITORIAL_THEME_VARS` (9 vars per design D2 table), `themeVars(theme|null|undefined, defaults, table): React.CSSProperties`, fresh object each call. [P-additive] ~55Δ. Test: 1.1 passes; `pnpm test` green. Deps: 1.1.
- [x] 1.3 REFACTOR mapper without breaking 1.1. ≤5Δ. Deps: 1.2.

## Phase 2: Compose Modules + Registry Guards

- [x] 2.1 RED — write `src/templates/registry.test.ts`: `Object.keys(templateRegistry)` ≡ `TemplateIdSchema.options` (parity); per-template `Object.keys(adapters)` deep-equals `renderOrder` (imports compose modules → fails first). ~40Δ. Deps: none.
- [x] 2.2 GREEN — create `src/templates/basic-event-v1/compose.tsx` (7 adapters, exact current JSX; wrap() → `bg-background text-foreground`, no vars) + `src/templates/editorial-calida-v1/compose.tsx` (7 adapters; wrap(): className `.template-editorial-calida` + `<Reveal/>` + `#invitation-content` + style=`themeVars(config.theme ?? defaultTheme, defaultTheme, EDITORIAL_THEME_VARS)`). Fold doc-review comment fixes here: basic `config.ts` L50–53 + editorial `config.ts` L67–70 ("append here" claims now also require compose adapter). [P] ~95Δ. Test: 2.1 green. Deps: 1.2, 2.1.
- [x] 2.3 Verify `pnpm test && pnpm lint && pnpm tsc --noEmit` green; nothing consumes compose yet — bundle unchanged. Deps: 2.2.

## Phase 3: Renderer Rewrite [B]

- [x] 3.1 Extend `src/invitations/renderer/InvitationRenderer.test.ts`: getRenderer dispatch non-null distinct FC per registered id; null for null/undefined/""/"basic-event-v2"; existing null-contract suite survives (these pins are born-green regression guards; true RED lives in 1.1/2.1). ~16Δ. Deps: none.
- [x] 3.2 Rewrite `src/invitations/renderer/InvitationRenderer.tsx`: static `COMPOSES: Record<TemplateId, TemplateCompose>` (only importer of compose); getRenderer resolves entry → component iterating `entry.renderOrder` via adapters, then `entry.wrap(children, config)`; delete switch (L88–95), convenience `InvitationRenderer` component (L98–109, strict-null semantics), 14 section imports, stale comments L6/L99. Declare shared `ComposeCtx`/`TemplateCompose` type-only in `registry.ts`. ~110Δ. Test: 3.1 + existing suites green. Deps: 2.2, 3.1.

## Phase 4: Registry-Everywhere Sweep

- [x] 4.1 `src/templates/registry.ts`: getTemplate returns union `(typeof templateRegistry)[TemplateId] | null` (drop unknown cast) + data-only contract comment; `src/lib/validation/event.ts`: export `DEFAULT_TEMPLATE_ID`, feed schema `.default()`; index.ts ×2: name → user-facing "Básico"/"Editorial Cálida". Value-identical [P]. ~20Δ. Deps: none.
- [x] 4.2 `src/lib/actions/events.ts`: seed `getTemplate(t)?.defaultConfig ?? basicDefaultConfig`; drop editorial import. [P] ~8Δ. Deps: 4.1.
- [x] 4.3 `admin/events/[id]/edit/page.tsx`: same corrupt-draft seed lookup. [P] ~8Δ. Deps: 4.1.
- [x] 4.4 `admin/events/page.tsx` L105–107 + `EditorClientWrapper.tsx` L253–254: labels via `getTemplate(...)?.name ?? ev.template`. [B-display] ~12Δ. Deps: 4.1.
- [x] 4.5 `CreateEventButton.tsx`: options/labels from `Object.values(templateRegistry)`; initial state `DEFAULT_TEMPLATE_ID`. [B-display] ~14Δ. Deps: 4.1.

Tests 4.2–4.5: no new unit surface (Server Actions/RSC untestable in node env); covered by parity guard 2.1 + tsc + existing suites green.

## Phase 5: Wrapper Deletion [B]

- [x] 5.1 `EditorClientWrapper.tsx`: repoint import to canonical `getRenderer`; render `{PreviewRenderer ? <PreviewRenderer config preview/> : null}` (strict-null, no basic default); DELETE `src/components/invitations/InvitationRenderer.tsx`. ~32Δ. Deps: 3.2.

## Phase 6: globals.css Cleanup [B]

- [x] 6.1 `src/app/globals.css` L133–144: remove 9 token declarations (incl. dead `--brand-primary`) + both self-referencing cycles (`--font-serif`, `--font-sans-editorial`); KEEP background:/color: var-consuming rules, noise ::before, Reveal, scroll-lock. Activates Playfair + stored editorial themes (intentional, specced). ~15Δ. Deps: 3.2 (injection must exist first).

## Phase 7: Unknown Template → 404 [B]

- [x] 7.1 `[slug]/page.tsx` L94–105: delete basic-fallback block; `if (!Renderer) notFound(); return <Renderer …/>`. Comment L94 dies with block (self-resolving, no task). ~13Δ. Verify: grep — zero id literals outside `src/templates/**` + validation enum. Deps: 3.2.

## Phase 8: Docs + Final Gate

- [x] 8.1 Root `README.md` ~L67: repoint compat wrapper line to canonical `invitations/renderer/InvitationRenderer.tsx` (doc-review amendment A). 1Δ.
- [x] 8.2 `features/invitations/README.md` ~L32: canonical path, drop "Server Component" phrasing; one clause noting compose.tsx adapter recipe (doc-review L31). ~3Δ.
- [x] 8.3 Final gate: `pnpm test && pnpm lint && pnpm tsc --noEmit && pnpm build`; assert zero self-referencing custom properties; markup byte-identity argued from pre-verified hex equality. Watchpoint for sdd-verify: Playfair (not Tailwind serif) wins cascade post-cycle-fix.

### Rollback (per phase group)

All groups: `git revert` of owning PR range. Phases 1–2 additive — revert harmlessly. Phases 3–8 land as one behavior PR — revert restores prior rendering exactly. NO DB migration anywhere (CHECK constraint, jsonb shapes untouched); no flags/config changes.
