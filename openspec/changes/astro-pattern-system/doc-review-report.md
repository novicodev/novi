# Documentation Review Report: astro-pattern-system

**Date**: 2026-08-27
**Reviewer**: sdd-doc-review (automated)
**Mode**: Review-only pass — per orchestrator instruction and repo convention, **no repo docs are modified in this phase**. Every required doc edit is recorded below as REQUIRED WORK deferred to `sdd-apply` slices (same pattern as `novi-template-3-demo` doc-review and the doc tasks of `novi-component-definition-layer`).
**Skill override note**: the `sdd-doc-review` skill Steps 4–7 mandate writing updates directly to the actual doc files (and creating ADRs at `docs/adr/NNNN-title.md`). This run **deliberately does not follow those write steps**: the repo convention (confirmed across prior cycles and by the orchestrator launch instruction) is review-only during doc-review, with all doc edits executed in `sdd-apply`. The report below is the authoritative REQUIRED WORK list for apply.

## Executive Summary

The proposal's documentation impact is directionally correct but **incomplete in three places**. (1) The `schema-driven-editor` spec's requirement "No `musicUrl` control MUST be generated in v1 (dead surface until a renderer section consumes it)" (L9) and its scenario "No musicUrl control" (L16–19) become **false** the moment the shared `MusicPlayer` consumes `musicUrl` and the exemption is lifted — the proposal's delta plan ("Field Value Semantics + select · Tabs and Controls + render") does not mention inverting them. (2) The delta list omits **`template-editorial-calida`**: its spec pins `renderOrder` at 7 sections (L50) and claims Playfair is "la única font propia del template" (L4/L10/L22) — both false once editorial-calida gains MusicPlayer and the typography trio (fontSerif/fontSans/fontScript) lands. (3) The delta list omits **`template-elegante-v1`**: its "3 tokens" theme claim (L10) and its exemption-set scenario (L30, musicUrl with the shared "deferred" reason) need a small sync. The 4 mapped deltas are confirmed necessary with precise targets: `invitation-template` (themeSchema "11 tokens" literal → 14, slots font plural), `component-definitions` (enum +`select`, exemption lifted, per-template semantics), `shared-primitives` (Shared Components list +3), `schema-driven-editor` (select render + the no-musicUrl inversion). The **ADR question resolves to AMEND ADR-0002** (not a new ADR): the change is an additive extension of ADR-0002 rule 3's existing mechanism, and three ADR-0002 sentences plus one recorded follow-up become factually stale. A fourth cross-cutting constraint surfaced: the A4 `inv-*` utilities live under `.template-*` in `globals.css`, so the `public-landing` source-contract cases 1 and 4 (zero self-referencing custom properties; **all raw hexes inside `.landing`**) become binding constraints on those utilities — they MUST be hexless and self-reference-free or `pnpm test` goes RED. Total doc delta at apply: ~40–55 lines across 8–9 files, inside the 400-line budget; the spec-phase deltas carry the real substance.

## Proposal Checklist Parse

From `proposal.md → ## Documentation Impact`:

| Item | Proposal says | Disposition |
|---|---|---|
| ADR | "nuevo 'Sistema tipográfico' o amend ADR-0002 — decide doc-review" | ✅ **Decision: AMEND ADR-0002** (minimal — font-slot rule + consumed follow-ups; see ADR section). No new ADR. |
| Feature docs | `features/invitations/README.md` (secciones + tokens tipografía) | ✅ Confirmed necessary — 3 precise edit zones plus **proposal gap**: the README's control-enum (L40/L48) and dead-surface (L53) claims are also made stale by `select` and the musicUrl lift. |
| Otros | "4 delta specs. Sin doc de DB." | ✅ Confirmed for the 4 named specs, plus **proposal gaps**: `template-editorial-calida` and `template-elegante-v1` also need syncs (see capability table). "Sin doc de DB" verified true — no migration, no CHECK change, no RLS in this change. |

## Capability-by-Capability Verification

| Capability | Proposal claims | Verdict | Evidence |
|---|---|---|---|
| `invitation-template` (MODIFIED) | +3 tokens; "Single Source" · "Backward Compatibility Invariant" · "Template-Scoped Styling Contract" (slots font) | ✅ Correct, slightly under-specified | Live spec L40 hardcodes "11 tokens editoriales" with the explicit token list — becomes 14 (add `fontSerif, fontSans, fontScript`, all `z.string().nullable().optional()`). L124 reserved-slot wording ("slots font") needs pluralizing. L202 + L210–214 "Registry data stays untouched" scenario: `theme.ts` of all 3 templates gains trio defaults — the `fontFamily` literal itself stays identical (kept-as-is survives), but the file is no longer untouched; scenario needs an exception note. |
| `component-definitions` (MODIFIED) | enum +`select`; exemption `musicUrl` levantada (guard + pin dual-layer); cobertura 3 secciones | ✅ Correct, under-specified | L9 control enum `text\|textarea\|color\|date\|time\|toggle\|image` → +`select`. L22 exemption list "**gallery** … and **musicUrl** (deferred — no consuming renderer section)" → musicUrl exemption lifted; L32 scenario "a musicUrl field fails unless its exemption is declared" inverts to per-template semantics. Per-template subtlety (see BR-2): basic/elegante do NOT consume musicUrl — their guard sets must keep an explicit per-template exemption with a NEW reason, or the completeness guard goes RED. |
| `shared-primitives` (MODIFIED) | "Shared Components" +3, criterio Arquitectura B | ✅ Correct | L45 heading lists 5 components; +3 (MusicPlayer, InviteBlock, DetailsCards) with per-component MUST bullets + scenarios. |
| `schema-driven-editor` (MODIFIED) | "Field Value Semantics" + select · "Tabs and Controls" + render | ⚠️ Correct but **incomplete — proposal gap** | L9 "No `musicUrl` control MUST be generated in v1 (dead surface until a renderer section consumes it)" and L16–19 scenario "No musicUrl control" flip false for consuming templates. Proposal delta plan never mentions inverting them. |
| `template-editorial-calida` | *(not listed)* | ❌ **Proposal gap — delta required** | L4 "1 font propia", L10 "7 tokens + 1 font propia", L22 "Playfair Display … es la única font propia del template" — all false once the trio lands; L50 `renderOrder = ['hero','intro','reserve','location','rsvp','photoShare','footer']` (7) → 8 with `music`, and the Section Contract + "Render order respected" scenario (GIVEN 7) drift. |
| `template-elegante-v1` | *(not listed)* | ⚠️ Small sync required | L10 "tema basic-style de 3 tokens" → 3 color tokens + trío defaults; L30 exemption-set scenario: musicUrl reason shifts ("deferred" → per-template "not consumed by this template's renderOrder"); L26 "sin keys nuevas" wording needs re-verification against the trio (see BR-3). |
| `config-migration`, `invitation-editor`, `public-invitation`, `guest-rsvp`, `event-management`, `public-landing` | *(not listed)* | ✅ Clean | No `config_version` bump (additive nullable theme keys are exempt per ADR-0006 — verified `z.string().nullable().optional()` is additive; the "Breaking change gated" scenario L194–198 stays green). No new template ids → `event-management` CHECK text, `invitation-template` parity notes and `public-landing` case-6 row all stay true. `public-landing` cases 1 & 4 become **constraints** on A4, not doc edits. |

## Findings by Document (REQUIRED WORK — deferred to sdd-apply)

### 1. `features/invitations/README.md` — 3 stale zones + new content (proposal-scoped)

- **L40** (Template registry bullet, tail): control enum `text|textarea|color|date|time|toggle|image` → add `select` ("string-enum variants; renders a dropdown"). The "Adding a template = …" sentence is already correct (template-3 archive) — leave it.
- **L48** (Controls bullet): `control` ∈ `text | textarea | color | date | time | toggle | image` → add `select` with one line of semantics (enum of allowed values; the editor renders a `<select>`; exhaustive `CONTROL_BEHAVIOR` entry).
- **L53** (Dead surfaces bullet): rewrite the `musicUrl` pin. Current: "`musicUrl` is pinned as a dead surface: no renderer section consumes it, so it must NOT gain a control". New intent: "`musicUrl` is consumed by the shared `MusicPlayer`; templates whose `renderOrder` includes the consuming section (editorial-calida-v1) MUST define the field (control generated); templates without the section (basic, elegante) keep an explicit per-template exemption ('not consumed by this template's renderOrder'). Dual-layer pin: definition present iff consuming section present." Exemption growth still fails `pnpm test`.
- **New content (proposal-scoped: "secciones + tokens tipografía")**:
  - Extend the shared-renderer bullet (L41) or add a "Shared sections" bullet: the 3 new shared components — `MusicPlayer` (`"use client"`, data-driven `musicUrl`, floating fixed control + loop audio, only rendered when `musicUrl` set, interaction-gated per autoplay policies), `InviteBlock` (familia → nombres → CTA), `DetailsCards` (`detalle; valor` pairs → cards) — behavior in `shared/`, design injected by template via className/variant (Arquitectura B).
  - One line in the theming/registry narrative (L39–40 area): themeSchema trio `fontSerif/fontSans/fontScript` (nullable+optional, additive, no `config_version` bump) mapped by `themeVars` to the `--invitation-font-*` slots (`--invitation-font-family` + new serif/sans/script), per ADR-0002 amendment.

Priority: **High** (L53 is a verify-visible doc-drift; L40/L48 are normative control surfaces; the new content is proposal-scoped).

### 2. `openspec/specs/invitation-template/spec.md` — 5 precise touches

- **L4 Purpose**: append provenance line (repo convention): "Actualizado vía `astro-pattern-system` (2026-08-27): trío tipográfico `fontSerif/fontSans/fontScript` aditivo (14 tokens); slots `--invitation-font-*`; `config_version` intacta (= 1)."
- **L40** (Single Source): "11 tokens editoriales" + token enumeration → 14 tokens: add `fontSerif, fontSans, fontScript` (all `z.string().nullable().optional()`).
- **L124** (Template-Scoped Styling Contract): reserved-slot sentence → fonts map into `--invitation-font-family` **and** the new `--invitation-font-serif/--invitation-font-sans/--invitation-font-script`; the cycle rule is unchanged (a value containing `var(--x)` MUST NOT be written into `--x` on the same element; `--font-serif` = Playfair ownership never rewritten).
- **L202** (Declared Font-Variable Lifecycle): the kept-as-is sentence stands **for the `fontFamily` literal only**; append: "the trio defaults are added to the 3 `theme.ts` files in `astro-pattern-system`; the `fontFamily` literal itself remains byte-identical."
- **L210–214** scenario "Registry data stays untouched": amend GIVEN/THEN to "the `fontFamily` literal stays identical (the file gains trio defaults)".

Priority: **High** (L40 is a normative count claim; L202/210 prevent a verify-time false "untouched" assertion).

### 3. `openspec/specs/component-definitions/spec.md` — 4 touches

- **L9**: control enum → +`select` (string-enum variants).
- **L22** (Definition Completeness Guard): exemption list — remove `musicUrl` from the deferred exemption; rewrite to per-template semantics: "a renderOrder section that consumes `musicUrl` (MusicPlayer) ⇒ a `musicUrl` FieldDefinition is REQUIRED (pin test asserts definition present iff consuming section present); templates without the section keep an explicit per-template exemption ('not consumed by this template's renderOrder'). `gallery` remains the sole shared bespoke exemption."
- **L32** scenario: invert — "a `musicUrl` field resolves for templates whose renderOrder includes the consuming section; a NEW schema leaf with no definition and no declared per-template exemption fails."
- **Optional new scenario**: "a control TYPE with no field instances (e.g. `select` shipping machinery-only in Opción A) renders nothing — no dead-surface violation; the guard checks FIELD paths, not unused types."

Priority: **High** (L22/L32 are the normative exemption semantics the whole guard rests on).

### 4. `openspec/specs/shared-primitives/spec.md` — L45 + new bullets

- **L45** heading → "Shared Components (Countdown, MapEmbed, WhatsAppRSVP, ImageGallery, GuestGreeting, **MusicPlayer, InviteBlock, DetailsCards**)".
- Add per-component MUST bullets: `MusicPlayer` (`"use client"`, receives `musicUrl`, floating fixed button + loop audio, renders only when `musicUrl` present, interaction-gated (autoplay policies), respects `prefers-reduced-motion`); `InviteBlock` (familia/nombres/CTA props, design via className/variant); `DetailsCards` (array of `detalle; valor` pairs → cards with symbol, design via className/variant).
- Add scenarios: "MusicPlayer renders only when musicUrl set"; "DetailsCards parses `detalle; valor` pairs into cards".

Priority: **High** (list is a normative count claim).

### 5. `openspec/specs/schema-driven-editor/spec.md` — 2 touches (proposal gap)

- **L9**: invert the trailing clause — "`musicUrl` MUST gain a generated control in templates whose `renderOrder` includes a consuming section (MusicPlayer); MUST NOT render one in templates without it (per-template definitions already gate this)."
- **L16–19** scenario "No musicUrl control": reframe to "musicUrl control present iff consuming section in renderOrder" (or two scenarios: consuming template has it; non-consuming doesn't).
- (`select` render belongs to "Tabs and Controls" — the proposal already scopes it; carry BR-1's no-consumer note there.)

Priority: **High** — the single most likely verify-time surprise: the current text is a MUST that apply would violate by design.

### 6. `openspec/specs/template-editorial-calida/spec.md` — 3 touches (proposal gap)

- **L4 Purpose**: "7 tokens + 1 font propia" → template now consumes the typography trio; append provenance ("Actualizado vía `astro-pattern-system` (2026-08-27): +MusicPlayer (renderOrder 8), trío tipográfico config-driven").
- **L10/L22** (Theme Tokens requirement): "1 font propia" / "Playfair … es la única font propia del template" → fonts resolve from the themeSchema trio (`fontSerif/fontSans/fontScript` defaults + Google Fonts OFL loading); Playfair remains the serif **default**, not the only font. The color table (7 tokens) stays.
- **L50** (Section Contract): `renderOrder` (7) → 8 with `music`; add a MusicPlayer section bullet; amend the "Render order respected" scenario GIVEN (7 → 8).

Priority: **High** (normative count + ownership claims).

### 7. `openspec/specs/template-elegante-v1/spec.md` — 2 touches (proposal gap, small)

- **L10**: "tema basic-style de 3 tokens" → 3 color tokens + trío tipográfico defaults.
- **L30**: exemption-set scenario — musicUrl reason shifts from the shared "deferred" set to a per-template "not consumed by this template's renderOrder" exemption; re-verify "sin keys nuevas" wording against the trio (trio keys are DEFINED in theme definitions, not exempted — adjust wording to "sin keys nuevas inventadas como exenciones" if needed).

Priority: **Medium** (small sync; the guard itself will enforce truth at apply).

### 8. `docs/adr/0002-data-only-registry-compose-themevars.md` — ADR amendment (see ADR decision below)

- **L30** (font-cycle rule): "Fonts map exclusively into the distinct name `--invitation-font-family`" → fonts map into `--invitation-font-family` + the new `--invitation-font-serif/--invitation-font-sans/--invitation-font-script` slots; the cycle rule (a value containing `var(--x)` never written into `--x` on the same element) and Playfair's `--font-serif` ownership are unchanged.
- **L35**: "`--invitation-font-family` is deliberately a reserved slot: declared now, consumed when a template needs runtime fonts" → mark consumed by this change (slot + new siblings now consumed; runtime font loading per the design decision).
- **L49** (recipe step 2): "fonts only ever into `--invitation-font-family`" → update to the slot family.
- **L56** (recorded follow-up `musicUrl`): mark **consumed** — "schema leaf stays exempt until a renderer section actually consumes it" is now false; pointer to the component-definitions delta (exemption lifted with per-template semantics + dual-layer pin). The `imageList` follow-up (L57) stays.
- Decision body (L20–44) and Alternatives table untouched.

Priority: **High** for L30/L56 (factual drift in the doc a future template author reads first); L35/L49 follow.

### 9. `README.md` (repo root) — optional only

- No mandatory change for this change: L95 ("registry-driven (new templates ship a pre-rows CHECK migration)") is already correct; L28 theming bullet stays true (wrapper-injected vars — the trio extends it, doesn't contradict it).
- Optional (fold if the file is touched): L28 bullet could add "typography tokens (`fontSerif/fontSans/fontScript`) map to `--invitation-font-*` slots"; L45 SQL comment (`-- 'basic-event-v1' (typed registry)`) and L218 Documentation enumeration (missing `component-definitions`, `config-migration`, `schema-driven-editor`, `template-elegante-v1`, `guest-rsvp`, `test-safety-net`) are pre-existing staleness (prior doc-review flagged both).

## Binding Requirements for the Spec Phase (fold into the 4 delta specs)

- **BR-1 (`select` scope)** — component-definitions L9 + schema-driven-editor "Tabs and Controls": `select` enters `ControlType`/`CONTROL_BEHAVIOR` as a string-enum control with exhaustive test coverage. If Opción A ships the control with **zero field consumers** (per-event variants are Option C), the delta MUST state explicitly that a control TYPE with no instances renders nothing and violates no dead-surface rule (the completeness guard checks FIELD key paths, not unused types) — otherwise verify reads it as unused code and the exploration's "no inventar superficie muerta" principle is silently contradicted.
- **BR-2 (musicUrl exemption lift — per-template, dual-layer)** — component-definitions L22/L32, schema-driven-editor L9/L16–19, template-elegante-v1 L30, features README L53: the shared "deferred" exemption is removed; a consuming section (MusicPlayer in editorial-calida) REQUIRES the `musicUrl` definition + generated control; non-consuming templates (basic, elegante) keep an explicit per-template exemption with the new reason. Pin test: definition present iff consuming section in `renderOrder`. Apply anchors: `src/templates/definitions.test.ts` L174 (exemption reason), L345 ("no template defines a musicUrl control in v1" — invert/scope), L389 (`expect(missing).toContain("musicUrl")` — invert).
- **BR-3 (typography trio)** — invitation-template L40/L124, template-editorial-calida L10/L22, template-elegante-v1 L10: `themeSchema` grows to 14 tokens (all `nullable().optional()`, additive, `config_version` stays 1 — ADR-0006 mechanism, no migrator step); trio defaults in all 3 `theme.ts`; `themeVars` gains the `--invitation-font-*` slots (family + serif + sans + script) with the cycle rule preserved; Google Fonts OFL loading is the only new asset (design phase decides next/font vs dynamic link — record the choice; see ADR decision).
- **BR-4 (editorial renderOrder)** — template-editorial-calida L50: `renderOrder` 7 → 8 with `music`; adapter + definition for the section; "Render order respected" scenario updated.
- **BR-5 (A4 `inv-*` utilities — globals.css constraints)** — the utilities live under `.template-*` (ADR-0003 sibling scope, NOT `.landing`): they MUST be **hexless** (public-landing spec case 4: every raw hex in `globals.css` inside `.landing`; a hex in an `inv-*` block breaks `source-contracts.test.ts`), MUST NOT introduce self-referencing custom properties (case 1), MUST respect `prefers-reduced-motion`, and MUST use **prefixed keyframe names** (`inv-name-shine`, `inv-float-arrow` — keyframes are document-global; ADR-0003's landing-* discipline applies by analogy; generic `name-shine`/`float-arrow` collide). NOTE the prefix ambiguity: `inv-*` already names the `.landing` invitation-showcase classes (`inv-editorial`, `inv-xv`, `inv-photo`) and `--inv-*` tokens inside `.landing` — the delta MUST declare that `inv-*` now has two scoped meanings (landing showcase vs template utility) and that no runtime collision exists (different scopes/namespaces).
- **BR-6 (e2e anchors unchanged)** — schema-driven-editor L40 contract holds: `Fecha`/`Título`/tab `Hero`/`Guardar`/`Publicar`/`"Georgia, serif"` untouched; new controls (`select`, `musicUrl` field in consuming templates) are additive editor surface — new labels must not disturb the pinned strings.

## Optional / No-action Findings (pre-existing staleness, out of this change's blast radius)

| File | Line | Finding | Action |
|---|---|---|---|
| `features/invitations/README.md` | L12 | Capability-table row for `invitation-template` lists only `basic-event-v1` (already omits editorial + elegante) | No action — descriptive row, pre-existing. |
| `features/invitations/README.md` | L106 | `type TemplateId = 'basic-event-v1'` (already stale — 3 ids) | No action — pre-existing; docs-hygiene candidate. |
| `README.md` | L45 | SQL comment `-- 'basic-event-v1' (typed registry)` (already stale — 3 ids) | Optional 1-line; fold with finding 9 if touched. |
| `README.md` | L218 | Spec enumeration omits `component-definitions`, `config-migration`, `schema-driven-editor`, `template-elegante-v1`, `guest-rsvp`, `test-safety-net` | Optional; fold if touched. |
| `docs/adr/0003` | — | No edit required: ADR-0002 wrapper scope covers `.template-*`; the inv-* prefix/keyframe discipline is captured by BR-5 in the spec delta, not the ADR | No action (optional one-line cross-ref if ADR-0003 is ever reopened). |
| Archive `2026-08-27-novi-component-definition-layer` | follow-up "musicUrl … stays exempt until a renderer section consumes it" | **Consumed by this change** | No action — archives are immutable. Informational only. |

Verified clean (grep): `config-migration`, `invitation-editor`, `public-invitation`, `guest-rsvp`, `event-management` specs, `public-landing` (case-6 row already 3 ids and unchanged — no template count churn this time), ADR-0001/0003/0004/0005/0006, `openspec/config.yaml`, both README flow sections. E2E anchors (`Fecha`/`Título`/`Hero`/`Georgia, serif`) are template- and control-agnostic — unaffected by `select` or the new sections. No live doc pins `CONTROL_TYPES` as a literal list outside the surfaces above.

## Migration / DB docs check

No migration, no CHECK-value change, no RLS in this change (Opción A is schema-additive + code-only) → `event-management` CHECK text, the README L40 CHECK sentence, and `template-elegante-v1`'s pre-rows migration scenario all stay true. `config_version` stays 1: the trio are `z.string().nullable().optional()` theme keys — additive per the ADR-0006 mechanism (verified `src/lib/validation/invitation.ts` L50–63); the chain-completeness test is untouched; the "Breaking change gated" scenario (invitation-template L194–198) stays green. Rollback plan (revert by PR) holds with zero data docs to update.

## ADR Decision

**Verdict: AMEND ADR-0002 — minimal, rule + follow-up sections only. No new ADR.**

- **Warranted, not optional**: (a) the change's own intent names the decision ("nuevo 'Sistema tipográfico' o amend ADR-0002"); (b) three ADR-0002 sentences become factually false or incomplete — L30 ("Fonts map exclusively into the distinct name `--invitation-font-family`"), L35 (reserved slot "declared now, consumed when a template needs runtime fonts" — this change consumes it), L49 (recipe step 2) — plus the recorded `musicUrl` follow-up (L56) is consumed. Leaving them false sends the next template author straight into the exact failure mode this change prevents (font-cycle trap / exemption drift); (c) the amendment is ~6 lines across 4 spots — nowhere near a rewrite; the decision body (L20–44) and Alternatives table stay untouched.
- **Why not a new ADR**: the typography trio is an **additive extension of ADR-0002 rule 3's existing mechanism** (wrapper-injected `themeVars` slots) — not a reversal of a spec'd mechanism (0002), not a new surface scope (0003), not a new transport mechanism (0005) or lifecycle mechanism (0006). The repo's ADR bar reserves new ADRs for those classes. The "configurable component system" framing is, per the exploration, **70% already in place** and the sections catalog is explicitly **implicit** in Opción A ("el catálogo queda implícito", exploration §5A) — a "component system" ADR would over-document an implicit registry. "Names travel, values change" (corpus §2.3) is an observation already implemented by ADR-0002 rule 3 + per-template `defaultTheme`; the trio extends it, it does not decide it.
- **Design-phase flag (not a doc-review ADR)**: the one genuinely new decision — **runtime Google Fonts loading** for user-configurable trio values (next/font is build-time; a config-driven trio implies a runtime `display=swap` link or a per-template loader) — is NOT made in the proposal. If design lands a runtime loading mechanism, record it in the invitation-template delta + one line in the ADR-0002 amendment (font-loading mechanism), not a new ADR; revisit only if design introduces a new architectural mechanism.
- **Rejected alternatives**: **new ADR "Sistema tipográfico"** (duplicates ADR-0002 rule 3 + the deltas; over-documents an implicit catalog; no reversal/mechanism to record), **spec-only correction** (leaves a known-false instruction in the ADR's recipe that future contributors read first), **full ADR-0002 rewrite** (out of proposal scope, unnecessary).
- **Exact scope**: §Font-cycle rule (L30), §Why L35, §Template #3 recipe step 2 (L49), §Recorded follow-ups (L56 consumed); wording intent per finding #8.

## Summary

- Architecture docs changed: **0 in this phase** (review-only) — **0 mandatory / 2 optional** at apply (root `README.md` L28, L45/L218)
- ADRs amended: **1** at apply (`docs/adr/0002` — font-slot rule + consumed follow-up)
- Specs delta'd: **6** at apply (`invitation-template`, `component-definitions`, `shared-primitives`, `schema-driven-editor` — proposal; `template-editorial-calida`, `template-elegante-v1` — proposal gaps)
- Feature docs changed: **1** at apply (`features/invitations/README.md` — 3 zones + new sections/typography content)
- Other docs changed: **0** in this phase
- Total doc delta at apply: ~40–55 lines across 8–9 files — well inside the 400-line budget

**Status**: success (review-only; REQUIRED WORK deferred to sdd-apply slices per repo convention — skill write-steps deliberately not followed, noted above)
**Next**: sdd-spec (fold BR-1…BR-6 and findings #2–#7 into the 4 planned deltas + the 2 gap specs; carry #1, #8, #9 into apply's doc tasks)
**Risks**: (1) if apply follows the proposal literally, `schema-driven-editor`'s "No musicUrl control" MUST stays false and editorial/elegante specs drift — mitigated by this report's REQUIRED WORK; (2) `select` with no field consumer must be declared explicitly in spec or verify reads it as dead code; (3) A4 `inv-*` utilities must be hexless + self-reference-free or the `public-landing` source-contract suite goes RED at apply; (4) the trio's per-template define-vs-exempt choice must be pinned or the completeness guard and `template-elegante-v1` "sin keys nuevas" wording drift.
**Skill Resolution**: paths-injected (sdd-doc-review, cognitive-doc-design loaded via skill tool)