# Documentation Review Report: novi-landing-editorial

**Date**: 2026-08-22
**Reviewer**: sdd-doc-review (automated)
**Mode**: Review-only launch — NO documentation files were modified in this phase. All updates below are verdicts + approved fixes to be folded into `tasks.md` (feature slices or archive-sync), per orchestrator instruction.

## 0. Inputs Parsed

From `proposal.md ## Documentation Impact`:
- `[x]` Architecture Docs — delta spec `public-landing` merges into `openspec/specs/` **at archive** (future action; owned by sdd-spec/archive).
- `[x]` ADR — "Scoped token injection for non-template surfaces (`.landing`)": **verdict requested** (standalone vs amendment) → §2.
- `[x]` Feature Documentation — "No changes required" → sanity-checked, confirmed correct (§1, item 2).
- `[ ]` Other Documentation — "None beyond doc-review sweep for stale route descriptions" → sweep executed (§4).

Inventory reviewed: root `README.md`, `features/invitations/README.md`, `docs/adr/0001…`, `docs/adr/0002…`, all six `openspec/specs/*` capabilities, `openspec/README.md`, archived change artifacts (for provenance only), plus targeted greps for `moodboard`, `Geist|DM Sans|sans-editorial`, `redirect|Inicio`, `AGENTS.md`.

## 1. Per-Document Impact Verdicts

| # | Document | Verdict |
|---|----------|---------|
| 1 | `README.md` | **update-in-this-change** (small, ~3 spots) + pre-existing drift deferred |
| 2 | `features/invitations/README.md` | **unchanged** by this change; pre-existing staleness → defer-to-archive-sync |
| 3 | `docs/adr/0001-jsonb-dual-rsc-zustand.md` | **unchanged** (no action) |
| 4 | `docs/adr/0002-data-only-registry-compose-themevars.md` | **update-in-this-change (minimal: 1 cross-ref line)** |
| 5 | `openspec/specs/*` (six) | **unchanged behaviorally**; ONE prose-only delta required (`template-editorial-calida`) → see §3 |
| 6 | Moodboard (`public/moodboard.html`) | **zero external doc references** — deletion creates no stale refs |

### 1.1 Root `README.md` — update-in-this-change

- **L53–58 (Routing tree code block)** — omits root `page.tsx` entirely (stale-by-omission even today). After the change the tree must show the landing. Fix in the final slice (PR3) or archive-sync.
- **L143 (Documentation section, `openspec/specs/*` bullet)** — parenthetical lists only 4 capabilities; six exist today and a seventh (`public-landing`) arrives at archive. Update to the full list (or generalize). Pre-existing drift, amplified by this change — fix here rather than let it rot further.
- **L23–27 (Core Decisions)** — references only ADR-0001; ADR-0002 is absent (pre-existing gap). When ADR-0003 lands, add a pointer bullet; opportunistically backfill the missing ADR-0002 line in the same edit.
- **Not affected**: Stack table (L7–13) has no fonts row — the Geist/DM Sans swap touches nothing there. Architecture Overview diagram and Flows make no claims about `/`. Roadmap (L148–155) is the MVP chain's historical record — leave as-is.
- **Pre-existing drift, NOT this change's fault — defer** (do not spend this change's budget):
  - L47 blocklist `(admin, api, _next, favicon.ico, supabase)` vs `event-management` spec L45 which also blocks `login, events`.
  - L94 `strict_tdd: false` vs this proposal's `strict_tdd=true` (README records the MVP-era setting).

### 1.2 `features/invitations/README.md` — unchanged / defer

This change touches no part of the invitation lifecycle (create→edit→publish→view), so "Feature Docs: no changes required" is **correct**. Checked-and-cleared: L39 "redirect to /admin/events/[id]/edit" is `createEvent`'s post-create redirect — unrelated to `/`, not stale. However the file carries heavy PRE-EXISTING staleness (Status line L5 "scaffolding pending" although PR4 completed at L121; capabilities table L9–15 lists 4 of 6 capabilities; L65 `type TemplateId = 'basic-event-v1'`). None of it is caused by `novi-landing-editorial` → bundle into a future docs-hygiene/archive-sync pass, not this change.

### 1.3 `docs/adr/0001-jsonb-dual-rsc-zustand.md` — unchanged

Point-in-time record; routes it mentions (`/admin/events/[id]/edit`, `/[slug]`) remain valid; no font/token content.

### 1.4 `docs/adr/0002-data-only-registry-compose-themevars.md` — minimal update

Substantively intact: its ban (L28) targets **per-template** stylesheet token blocks, and `.landing` is a non-template surface — not a violation, but the adjacency is exactly why documentation is needed (§2). Two touch-points:
- **L65–70 (Related section)**: append one cross-reference line to ADR-0003 (the only required edit).
- **L30 (Font-cycle rule)** names `--font-serif` / `--font-sans-editorial` as next/font-provided vars on `<html>`. After DM Sans removal, `--font-sans-editorial` ceases to exist. No rewrite needed (ADRs record their era; the rule generalizes), but the ADR-0003 must explicitly restate ownership so nobody hunts for the dead var.

### 1.5 Six specs — see §3 for the full verification.

### 1.6 Moodboard — clean

Grep across all markdown: `moodboard` appears only inside the change folder (`proposal.md`, `exploration.md`) and inside the moodboard file itself. No README/spec/ADR/feature-doc references exist. Snapshot-then-delete produces **zero** stale references.

## 2. Proposed ADR — Verdict: **STANDALONE ADR-0003** (not an amendment)

Next sequential number is `0003` (`0001`, `0002` exist). Rationale:

1. **Different decision category.** ADR-0002 governs *config-driven* template theming (pure `themeVars` mapper, wrapper injection, user-editable DB themes). The landing injects *static brand constants* — no mapper, no stored theme, no `InvitationConfig`. Folding one mechanism into the other's record conflates two contracts.
2. **The ban's rationale doesn't transfer.** ADR-0002 bans per-template stylesheet blocks because they made stored `config.theme` silently inert (its Context). A marketing surface has no stored config to go inert. An amendment would read as "exception carved into an Accepted ADR", blurring why the ban existed; a sibling ADR states the taxonomy cleanly: allowed token scopes = wrapper-injected (templates, ADR-0002) + named non-template surface scopes (ADR-0003) — both forbidden from touching `:root`.
3. **Repo precedent.** Sequential ADRs record decision points; 0002 was itself created as a new record when a previously specced mechanism reversed. New category ⇒ new number preserves auditability.
4. **It bundles the font-var ownership decisions** introduced here (`--font-sans` → Instrument Sans repairs the cycle; `--font-instrument-serif` distinct from Playfair's `--font-serif`; `--font-display` alias) which extend beyond 0002's reserved `--invitation-font-family` slot and belong beside the scoping decision.
5. **Cost of standalone is one line**: ADR-0002 gains a single Related-section cross-reference; ADR-0003 cites 0002's font-cycle rule as an inherited constraint.

**Required content guidance for ADR-0003**: context (brand surface at `/`; global re-skin visibly regresses published basic invitations — exploration §C bleed analysis); decision (`.landing`-scoped custom props; zero `:root` edits; `--font-sans`/`--font-instrument-serif`/`--font-display` ownership; `js-ready` exclusion; `html:has()` precedent note); consequences (basic/admin pixel-stable; declared app-wide base-font repair); alternatives (global `:root` re-skin — rejected, regression; `(marketing)` route group — rejected, indirection). Timing: write in spec/design phase, land with the foundations slice (PR1) or archive.

## 3. "Modified Capabilities: None" — Verified per spec

Overall verdict: **CONFIRMED behaviorally for all six; ONE prose-level exception** (`template-editorial-calida`) requiring a minimal delta.

1. **event-management** ✅ — no requirement governs `/`; slug/blocklist/publish semantics untouched (`[slug]` catch-all and root `page.tsx` coexist; root wins for `/`, no scenario affected).
2. **invitation-editor** ✅ — governs `/admin/events/[id]/edit` flows only; the admin header "Inicio" behavior change is chrome-level, not an editor-flow requirement.
3. **invitation-template** ✅ with caveat — registry/compose/themeVars/schema untouched (proposal out-of-scope: `src/templates/**`). Caveat: removing the Geist import leaves the registry DATA literal `theme.fontFamily="var(--font-geist-sans)"` (`src/templates/basic-event-v1/theme.ts` L4) referencing a var that no longer exists. Exploration verified the variable has **zero runtime consumers**, and no spec requires `--font-geist-sans` to exist — no requirement breaks — but the delta should declare this dangling literal deliberately (see §6, item 6). Also noted for apply (source, not docs): `EditorClientWrapper.tsx` L654 uses `placeholder="var(--font-geist-sans)"`, which becomes a stale hint in the admin UI — decide fix-or-accept in tasks.
4. **public-invitation** ✅ — governs `/[slug]`; landing doesn't intersect slug resolution, metadata, storage, or reveal requirements. Landing mounting `<Reveal />` consumes a shared primitive unmodified — additive, violates nothing.
5. **shared-primitives** ✅ — extraction criteria govern template-vs-shared composition decisions; a non-template consumer of `<Reveal />` is outside every MUST/MUST NOT. Soft observation only: the primitive's consumer set widens beyond invitations domains — acceptable; optionally note at archive-sync.
6. **template-editorial-calida** ⚠️ **THE EXCEPTION** — Requirement "Theme Tokens Editorial-Calida" (spec L22) states: *"Fonts Playfair Display (serif headings) + DM Sans via `next/font/google` `display:swap`"*. Deleting the DM Sans import makes that sentence factually false against runtime. **No scenario depends on it** ("Playfair applies once cycle fixed" L37–41 exercises only Playfair; wrapper-injection scenarios don't touch DM Sans), so behaviorally Modified=none holds — but declared truth would go stale. Resolution: a **prose-only MODIFIED delta** for `template-editorial-calida` in this change (drop the DM Sans enumeration; note zero consumers verified; Playfair MUST unchanged). Consequence for the proposal: amend the claim to "Modified Capabilities: none behavioral; one prose clarification delta for `template-editorial-calida`".

## 4. Stale-Reference Sweep Results

- **Route `/` redirect**: no doc describes `/` as a redirect (checked README, features docs, specs, ADRs, AGENTS.md). Only omission-type staleness: README routing tree lacks `page.tsx` (fix §1.1). `features/invitations/README.md` L39 "redirect" is `createEvent`'s — cleared.
- **Fonts**: README stack table has no fonts row — clean. Live-spec font claims exist in exactly one place: `template-editorial-calida` L22 (handled in §3.6). ADR mentions of Geist/`--font-sans-editorial` (ADR-0002 L14, L30) are point-in-time narrative/rules — no rewrite required beyond the ADR-0003 ownership restatement. Archived change artifacts mentioning DM Sans are immutable history — correctly left alone.
- **Moodboard**: zero external references (§1.6).
- **`<html lang="en">`**: no doc declares site language — nothing to sweep.

## 5. Contradictions Between Proposal and Existing Declared Truth

1. **`template-editorial-calida` L22 DM Sans prose vs scope item 2 (−DM Sans)** — the one genuine conflict; resolved by prose-only delta (§3.6, §6 item 5).
2. **Governance gap, not contradiction**: ADR-0002's ban wording ("`globals.css` MUST NOT declarar tokens por template") invites either an over-broad reading (banning `.landing`) or an undocumented asymmetry (why landing gets tokens). Resolved by standalone ADR-0003 + one-line cross-ref (§2, §6 item 4).
3. **"Geist (orphaned)" slightly understates**: the var name survives in registry DATA (`basic-event-v1/theme.ts` L4) and one editor placeholder (`EditorClientWrapper.tsx` L654) after removal. No spec violated; must be declared, not discovered (§6 item 6).
4. **Verified NON-contradictions**: proposal's "Researched `openspec/specs/`: … none governs `/`" is TRUE for all six specs; `.landing` does not violate invitation-template's styling contract (ban is per-template); Playfair/`--font-serif` preservation keeps every editorial scenario valid; `<Reveal />` reuse breaks no shared-primitives requirement.

## 6. Approved Doc Fixes (fold into tasks.md)

1. **`README.md` ~L53–58** (Routing tree) — add `page.tsx` line documenting the public landing (RSC, static metadata). *Owner: PR3 slice or archive-sync.*
2. **`README.md` ~L143** (Documentation bullet) — refresh capability parenthetical to the full set including `public-landing` (or drop the enumeration). *Owner: archive-sync (after specs merge).*
3. **`README.md` ~L23–27** (Core Decisions) — add bullet linking `docs/adr/0003-*.md`; opportunistically backfill the missing ADR-0002 pointer. *Owner: with ADR creation (PR1 or archive).*
4. **`docs/adr/0002-….md` ~L65–70** (Related) — append one cross-reference line to ADR-0003. *Owner: with ADR creation.*
5. **Delta spec `template-editorial-calida`** (prose-only MODIFIED requirement) — rewrite the font sentence in spec L22: remove DM Sans enumeration (zero consumers verified), keep Playfair MUST and all scenarios untouched. *Owner: sdd-spec phase; merges at archive.*
6. **Delta spec `public-landing`** — explicitly declare: `--font-geist-sans` ceases to exist; `basic-event-v1` `defaultTheme.fontFamily` literal left dangling by design (zero consumers; `src/templates/**` out of scope per ADR-0002 boundary); editor font-input placeholder staleness accepted-or-fixed (record which). *Owner: sdd-spec phase.*
7. **Create `docs/adr/0003-scoped-token-injection-non-template-surfaces.md`** per §2 guidance. *Owner: design/spec phase; referenced by README fix #3.*
8. *(Deferred — separate hygiene pass, NOT this change)*: README L47 blocklist drift, README L94 `strict_tdd` note, `features/invitations/README.md` status/capabilities/TemplateId staleness.

## Summary

- Architecture docs changed (this phase): **0** (review-only; 3 approved fixes queued: items 1–3)
- ADRs created (this phase): **0** (verdict delivered: standalone ADR-0003; creation queued: item 7; cross-ref queued: item 4)
- Feature docs changed: **0** (confirmed "no changes required"; hygiene deferral queued: item 8)
- Other docs changed: **0** (sweep complete; spec deltas queued for sdd-spec: items 5–6)
