# Tasks: Template #3 — registration-economy demo (`elegante-v1`) + CHECK migration

## Review Workload Forecast

| Field | Value |
|-------|-------|
| Estimated changed lines | ~330–390 (folder ~200 + guard syncs ~80 + integration ~70 + e2e ~40 + migration ~12 + registrations ~7 + docs ~15) |
| 400-line budget risk | Low |
| Chained PRs recommended | No |
| Suggested split | Single PR — work-unit commits (RED → GREEN-A → GREEN-B → DB → E2E → DOCS) |
| Delivery strategy | ask-always |
| Chain strategy | stacked-to-main |

Decision needed before apply: Yes
Chained PRs recommended: No
Chain strategy: stacked-to-main
400-line budget risk: Low

*Decision note: `Yes` is driven by delivery strategy `ask-always` (orchestrator confirms before apply), NOT by risk — forecast is Low and single-PR. Differs from proposal's "No" because the session/config delivery strategy is binding.*

### Suggested Work Units (commits within the single PR)

| Unit | Goal | Verify |
|------|------|--------|
| 1 (RED) | `TemplateIdSchema` enum + `"elegante-v1"` | `pnpm test` RED (parity enum3≠registry2; case 6) |
| 2 (GREEN-A) | folder `elegante-v1/*` + 3 registrations | `pnpm tsc --noEmit` ✓; parity ✓; case 6 still ✗ |
| 3 (GREEN-B) | 3 test-guard syncs | `pnpm test` ✓ (full suite green) |
| 4 (DB) | migration + integration test | `pnpm test:integration` ✓ |
| 5 (E2E) | create-edit-publish case2 | `pnpm test:e2e` ✓ |
| 6 (DOCS) | README L40 + root L95 + ADR-0002 steps 4–5 | no gate (doc-review REQUIRED WORK) |

## Phase 1: RED — enum drift first

- [x] 1.1 `src/lib/validation/event.ts` — add `"elegante-v1"` literal to `TemplateIdSchema` enum BEFORE the registry entry (TDD RED; existing parity test is the failing test). Spec: invitation-template "Parity green"/"Drift caught"; event-management "Reject unknown template key"; template-elegante-v1 "Registry parity with three ids". Verify: `pnpm test` → RED (parity enum3≠registry2; case 6 pin 2≠3). Acceptance: parity test fails naming the drift.

## Phase 2: GREEN-A — folder + 3 registrations (tsc exhaustive; parity green)

- [x] 2.1 `src/templates/elegante-v1/config.ts` — `defaultConfig` ≈ basic (7 sections + 3-token theme + `config_version:1`); `renderOrder` same 7; `type SectionId`. Spec: template-elegante-v1 R1 "Data-only purity". Verify: `pnpm tsc --noEmit`. Acceptance: module resolves; no component exports.
- [x] 2.2 `src/templates/elegante-v1/theme.ts` — 3 tokens (primaryColor/secondaryColor/fontFamily), own elegant palette, LIVE serif fontFamily (no dangling `var(--font-geist-sans)`). Spec: R1. Verify: `pnpm tsc --noEmit`. Acceptance: no test pins values; placeholder comes from definitions.
- [x] 2.3 `src/templates/elegante-v1/definitions.ts` — `ComponentDefinition<SectionId>[]` mirroring basic's NON-EXEMPT leaves (same Spanish labels → e2e anchors "Fecha"/"Título"/tab "Hero"/placeholder "Georgia, serif"); `gallery` bespoke; types-only imports. Spec: R2 "Completeness green with documented exemptions"/"E2E anchors hold"; component-definitions "Editable-surface coverage". Verify: `pnpm tsc --noEmit` (suite RED until 3.1). Acceptance: no new exemption keys needed.
- [x] 2.4 `src/templates/elegante-v1/compose.tsx` — adapters over the 7 shared sections + `wrap()` with distinctive className (basic-style, no var table). Spec: invitation-template "Render order respects registry". Verify: `pnpm tsc --noEmit`. Acceptance: `Record<SectionId, adapter>` complete.
- [x] 2.5 `src/templates/elegante-v1/index.ts` — data-only entry: id/name/defaultConfig/defaultTheme/renderOrder/definitions/`supportsGuestIdentity:false`/sections (7 shared). Spec: R1 "Registry parity with three ids"/"Data-only purity". Verify: `pnpm tsc --noEmit`. Acceptance: definitions deep-equals direct module import.
- [x] 2.6 `src/templates/registry.ts` — +`import { EleganteV1Template }` + `"elegante-v1": EleganteV1Template` (+2 L). Spec: R1 parity; invitation-template "Resolve template for renderer"/"Add template with pre-rows CHECK migration"/"Add second template without table". Verify: `pnpm test` parity ✓ (GREEN-A). Acceptance: `Object.keys(templateRegistry)` ≡ enum.
- [x] 2.7 `src/invitations/renderer/InvitationRenderer.tsx` — +import + COMPOSES entry (+2 L; exhaustive `Record<TemplateId,…>` forces it at tsc). Spec: R3 "Public render of third template"; component-definitions "Test guards sync, not editor logic". Verify: `pnpm tsc --noEmit` ✓; `pnpm test` parity ✓; case 6 still ✗ (expected until GREEN-B). Acceptance: COMPOSES compiles with 3 entries; zero renderer-logic edits.

## Phase 3: GREEN-B — 3 test-guard syncs (`pnpm test` green)

- [x] 3.1 `src/templates/definitions.test.ts` — `TEMPLATE_IDS` +`"elegante-v1"`; `loadDefs` branch; `EXEMPT_LEAF_KEYS["elegante-v1"]` = basic's documented set (SHARED_LEAF + EDITORIAL_ONLY_LEAVES — no new keys); `EXEMPT_SECTIONS["elegante-v1"] = ["footer"]`. Spec: R2 "Completeness green with documented exemptions"; component-definitions "Exemption drift caught"/"Test guards sync, not editor logic". Verify: `pnpm test` (completeness + e2e-anchor + purity suites green). Acceptance: 0 undocumented leaves/sections.
- [x] 3.2 `src/templates/registry.test.ts` — COMPOSES import+entry (+2 L); optional non-gating: extend callable-`wrap` assertion to elegante. Spec: component-definitions "Test guards sync". Verify: `pnpm test` (adapters↔renderOrder it.each now covers elegante). Acceptance: COMPOSES map local has 3 entries.
- [x] 3.3 `src/components/landing/source-contracts.test.ts` — case 6 → 3-id array `["basic-event-v1","editorial-calida-v1","elegante-v1"]` (pin per design-decisions; spec row stays registry-derived). Spec: public-landing "Template parity unaffected". Verify: `pnpm test` → full suite green (baseline 425 → ~428+). Acceptance: suite green; landing introduces no templates (R8 intact).

## Phase 4: DB — pre-rows CHECK migration + integration test

- [x] 4.1 `supabase/migrations/20260827000001_elegante_template_check.sql` — `drop constraint if exists` + `add constraint events_template_check check (template in ('basic-event-v1','editorial-calida-v1','elegante-v1'))` + column comment + `-- Rollback (down):` restoring the 2-id CHECK (00003 copy pattern; no RLS/backfill/ALTER). Spec: template-elegante-v1 R5 "CHECK accepts the three ids"/"Rollback restores two-id CHECK"; event-management "Migration idempotent all keys". Verify: `pnpm test:integration`. Acceptance: rollback block re-adds 2-id CHECK.
- [x] 4.2 `tests/integration/elegante-template-check.test.ts` — admin+service clients from `tests/integration/helpers.ts` (uniqueSlug, cleanup pattern of existing suites): `beforeAll` asserts 0 rows with `template='elegante-v1'` (pre-rows proof); inserts events with each of the 3 ids OK; unknown id (`unknown-v99`) rejected by CHECK (23514); cleanup. Spec: R5 both scenarios; event-management "Create event with valid registry key"/"Reject unknown template key". Verify: `pnpm test:integration` ✓ (new suite + existing 5 green). Acceptance: 3 ids insert; unknown → 23514; 0 elegante rows pre-merge.

## Phase 5: E2E — third template public render

- [x] 5.1 `e2e/create-edit-publish.spec.ts` — +case2 (E2E-{runId}-caso2): create event selecting template by VALUE (`selectOption("elegante-v1")` on `aria-label="Template"` — never by label text) → editor-shell visible → Fecha (Información) → Título (Hero) → save ("Guardado ✓") → publish ("¡Publicado ✓!") → public render at derived `generateSlug(title)`. Spec: R3 "Public render of third template"/"Editor fully editable". Verify: `pnpm test:e2e` ✓ (case1 + case2). Acceptance: public page serves the 7 sections in renderOrder; no 404.

## Phase 6: DOCS — stale "no DB change" claims + ADR recipe

- [x] 6.1 `features/invitations/README.md` L40 — replace "No DB change." with true wiring: folder + 3 one-line registrations + pre-rows CHECK migration (`events_template_check` drop/add + rollback) + scoped test-guard syncs; zero editor/renderer-logic edits. Verify: doc-review REQUIRED WORK #1 (no test gate). Acceptance: L40 no longer claims "No DB change".
- [x] 6.2 `README.md` L95 — "extensible without DB changes" → "registry-driven; new templates ship a pre-rows CHECK migration". Verify: doc-review #2. Acceptance: no false "without DB changes" claim.
- [x] 6.3 `docs/adr/0002-data-only-registry-compose-themevars.md` L51–52 — recipe step 4: "later, before rows" → "pre-rows — same change for the demo, later for future templates"; step 5: "definitions test picks the new entry up automatically" → 3 scoped test-guard syncs (definitions.test.ts TEMPLATE_IDS/loadDefs/exemptions, registry.test.ts COMPOSES map, source-contracts.test.ts case-6 pin); parity + registration-economy are the only automatic pick-ups. Verify: doc-review #7 (decision body untouched). Acceptance: recipe describes true wiring.

## Phase 7: Final gates (single PR ~330–390 L < 400)

- [x] 7.1 `pnpm test` green (baseline 425 → ~428+).
- [x] 7.2 `pnpm lint` green.
- [x] 7.3 `pnpm tsc --noEmit` green.
- [x] 7.4 `pnpm build` green.
- [x] 7.5 `pnpm test:integration` green.
- [x] 7.6 `pnpm test:e2e` green.
- [x] 7.7 Zero-edits proof: grep shows no template-id literal outside `src/templates/**`; `BESPOKE_PANELS` / `lib/editor/**` untouched (R3 "Zero editor/renderer-logic edits"; AC2). Acceptance: AC1–AC4 + gates green.