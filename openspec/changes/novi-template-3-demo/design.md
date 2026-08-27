# Design: Template #3 — registration-economy demo (`elegante-v1`) + CHECK migration

## Technical Approach

Add `elegante-v1` as a data-only registry entry (ADR-0002) reusing the 7 shared sections (`hero,countdown,eventInfo,gallery,location,rsvp,footer`) + bespoke `gallery`; wire it through the 3 one-line registrations; ship a pre-rows CHECK migration extending `events_template_check` to 3 ids; sync the 3 test guards so the suite stays green; fix the two stale "No DB change" claims + ADR-0002 recipe steps 4–5. Zero editor/renderer-logic edits (`lib/editor/**`, `BESPOKE_PANELS`, renderer dispatch untouched — verified: all consumers resolve via `getTemplate`/`Object.keys`/`Record<TemplateId,…>`).

## Architecture Decisions

| Decision | Option | Tradeoff | Decision |
|---|---|---|---|
| Template id | `elegante-v1` vs `clasico-v1` | `<name>-v1` pattern; matches ADR-0002 example id | `elegante-v1` (proposal/spec binding) |
| Folder contract | Full data-only set (index/config/theme/definitions/compose) | mirrors basic; `definitions.ts` must define the same non-exempt leaves as basic or the guard fails | 5 files, `compose.tsx` adapters over shared sections + distinctive `wrap()` (no var table) |
| Registrations | 3 one-line static | exhaustive `Record<TemplateId,…>` forces COMPOSES at tsc; parity test forces enum↔registry; `Object.keys` auto-picks UI (`CreateEventButton`, admin) | registry.ts +2, event.ts +1, renderer COMPOSES +2 |
| Exemption set | Copy basic's documented set | no new keys; guard green | reference the same module-scope consts (SHARED_LEAF_EXEMPTIONS + EDITORIAL_ONLY_LEAVES + SHARED_SECTION_EXEMPTIONS) in definitions.test.ts |
| Case 6 pin | Hardcode 3 ids vs registry-derived | pin = minimal diff, matches spec-decisions #1010; registry-derived = future-proof | hardcode 3 ids; spec row already registry-derived |
| Migration pattern | 00003 copy: `drop constraint if exists` + `add` | simpler than 00002 dynamic lookup; established copy pattern | follow 00003, named `events_template_check` |

## Data Flow

```
CreateEventButton / admin / [slug] ── Object.keys(templateRegistry) / getTemplate
      │                                   (zero template-id literals outside src/templates/**)
      ▼
Editor: getTemplate(id).definitions ─► buildEditorModel(defs) ─► tabs/panels (gallery → BESPOKE_PANELS)
Render: getRenderer(id) ─► RENDERERS[id] (COMPOSES) ─► renderOrder adapters ─► wrap()
DB:     createEvent ─► TemplateIdSchema (Zod, parity-guarded) ─► INSERT ─► CHECK events_template_check (2nd defense)
```

## File Changes

| File | Action | Intent |
|---|---|---|
| `src/templates/elegante-v1/index.ts` | Create | data-only entry: `id:"elegante-v1"`, name, defaultConfig, defaultTheme, renderOrder, definitions, `supportsGuestIdentity:false`, sections map (7 shared) |
| `src/templates/elegante-v1/config.ts` | Create | `defaultConfig` ≈ basic (7 sections + 3-token theme + `config_version:1`); `renderOrder` same 7; `type SectionId` |
| `src/templates/elegante-v1/theme.ts` | Create | 3 tokens basic-style, own elegant palette (serif family — live value, no dangling `--font-geist-sans`) |
| `src/templates/elegante-v1/definitions.ts` | Create | `ComponentDefinition<SectionId>[]` mirroring basic's coverage (same Spanish labels → e2e anchors "Fecha"/"Título"/tab "Hero"/"Georgia, serif"), gallery bespoke; types-only imports |
| `src/templates/elegante-v1/compose.tsx` | Create | adapters over shared sections + `wrap()` with distinctive className (no var table, basic-style) |
| `src/templates/registry.ts` | Mod | +import + `"elegante-v1": EleganteV1Template` (+2 L) |
| `src/lib/validation/event.ts` | Mod | enum + `"elegante-v1"` literal (+1 L) |
| `src/invitations/renderer/InvitationRenderer.tsx` | Mod | +import + COMPOSES entry (+2 L) |
| `supabase/migrations/20260827000001_elegante_template_check.sql` | Create | drop/add CHECK 3 ids + comment + rollback block (~10 L) |
| `src/templates/definitions.test.ts` | Mod | TEMPLATE_IDS +1; `loadDefs` branch; `EXEMPT_LEAF_KEYS["elegante-v1"]` = basic's set, `EXEMPT_SECTIONS["elegante-v1"]` = `["footer"]` |
| `src/templates/registry.test.ts` | Mod | COMPOSES import+entry (+2 L); optional: extend callable-wrap assertion |
| `src/components/landing/source-contracts.test.ts` | Mod | case 6 → 3 ids |
| `tests/integration/elegante-template-check.test.ts` | Create | 0-rows pre-check + 3 ids insert OK + unknown rejected (23514) + cleanup |
| `e2e/create-edit-publish.spec.ts` | Mod | +case2: create elegante (select by value) → editor-shell → Fecha/Título → save → publish → public render |
| `features/invitations/README.md` L40 | Mod | "No DB change" → true wiring (folder + 3 registrations + pre-rows CHECK + guard syncs) |
| `README.md` L95 | Mod | "extensible without DB changes" → registry-driven; new templates ship a pre-rows CHECK migration |
| `docs/adr/0002-data-only-registry-compose-themevars.md` L51–52 | Mod | recipe steps 4–5: pre-rows wording + true guard wiring ("definitions test picks it up automatically" → 3 scoped syncs) |

## Interfaces / Contracts

- **COMPOSES**: `Record<TemplateId, TemplateCompose>` — exhaustive; tsc fails if the entry is forgotten (compile-time completeness).
- **EXEMPT_LEAF_KEYS/SECTIONS**: `Record<DefTemplateId, …>` — exhaustive over the test's TEMPLATE_IDS; TS forces the elegante key.
- **E2E anchors**: inherited from shared-field labels — no new anchor definitions.

## TDD / Apply Sequencing

```
RED     event.ts enum +elegante-v1          ──► pnpm test ✗ (parity enum3≠registry2; case 6)
GREEN-A templates/elegante-v1/* + registry + COMPOSES ──► tsc ✓ (exhaustive Record); parity ✓; case 6 still ✗
GREEN-B 3 guard syncs (definitions.test.ts, registry.test.ts, source-contracts.ts) ──► pnpm test ✓
DB      migration + integration test        ──► pnpm test:integration ✓
E2E     create-edit-publish +case2          ──► pnpm test:e2e ✓
DOCS    README L40 + root README L95 + ADR-0002 steps 4–5
GATES   pnpm test + lint + tsc + build + integration + e2e green → single PR (~300–350 L < 400)
```

## Migration / Rollout

```sql
-- Migration: add elegante-v1 to events.template CHECK
-- SDD change: novi-template-3-demo (issue #40)
alter table public.events drop constraint if exists events_template_check;
alter table public.events add constraint events_template_check
  check (template in ('basic-event-v1', 'editorial-calida-v1', 'elegante-v1'));
comment on column public.events.template is 'Registry key — CHECK constraint only; no FK, no templates table (MVP). Valid: basic-event-v1, editorial-calida-v1, elegante-v1';
-- Rollback (down):
--   alter table public.events drop constraint events_template_check;
--   alter table public.events add constraint events_template_check check (template in ('basic-event-v1','editorial-calida-v1'));
```

- **Pre-rows**: integration `beforeAll` asserts `count(*) = 0` for `template = 'elegante-v1'` before merge → rollback needs zero data cleanup.
- **No RLS**, no backfill, no column ALTER, no `templates` table. Rollback = comment block per repo convention (00002, all `2026082500000x`); satisfies `config.yaml rules.proposal`.

## Testing Strategy

| Layer | What | How |
|---|---|---|
| Unit (`pnpm test`) | parity, completeness w/ documented exemptions, COMPOSES adapters↔renderOrder, registration economy, case 6 | existing guards; RED→GREEN batches A/B |
| Integration | CHECK accepts 3 ids, rejects unknown (23514), 0 pre-rows | new `elegante-template-check.test.ts` (admin+service clients, uniqueSlug, cleanup) |
| E2E | create→edit→save→publish elegante + public render at derived slug | case2 in `create-edit-publish.spec.ts`; select template by value, not label |

## Open Questions

None blocking. Optional (non-gating): extend registry.test.ts callable-`wrap` assertion to elegante; `README.md` L45/L218 optional hygiene lines if the file is already touched.