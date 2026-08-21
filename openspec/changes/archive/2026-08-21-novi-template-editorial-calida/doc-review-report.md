# Documentation Review Report: novi-template-editorial-calida

**Date**: 2026-08-20
**Reviewer**: sdd-doc-review (automated)

## Actions Performed

### Architecture Documentation
- **File**: `openspec/specs/invitation-template/spec.md`
  - **Action**: No changes (deferred)
  - **Summary**: Proposal explicitly marks this as `Update: invitation-template/spec.md via archive`. No direct file edit performed in doc-review phase. The delta spec for `editorial-calida-v1` (registry extension to `editorial-calida-v1`, 7-token theme, renderOrder 7-8 sections, `nullable().optional()` theme contract, factory `getRenderer(templateId)`, and CHECK constraint update) will be authored in `sdd-spec` and applied to the canonical spec during `sdd-archive`. This preserves the SDD delta workflow and avoids premature spec mutation. Existing spec was reviewed (58 lines, covers `basic-event-v1` registry, Section Contract, Zod single source, and Pure Renderer/RSC islands) to confirm no conflict with the deferred update.

- **File**: `openspec/specs/event-management/spec.md`
  - **Action**: No changes
  - **Summary**: Reviewed for CHECK constraint impact (`template IN ('basic-event-v1')`). Proposal lists migration to `IN ('basic-event-v1','editorial-calida-v1')` as implementation scope, but Documentation Impact does not check this file. Consistent with Skill hard rule "only act on items marked [x]": no edit applied. The constraint change will be captured via delta spec if `sdd-spec` decides to extend the requirement; otherwise migration alone suffices.

- **File**: `openspec/specs/public-invitation/spec.md` and `openspec/specs/invitation-editor/spec.md`
  - **Action**: No changes
  - **Summary**: Reviewed for dispatch/guest/countdown implications (proposal Capabilities: `public-invitation` dispatch by `events.template` + `?guest=` 80ch islands + countdown `aria-live`; `invitation-template` theme nullable + factory). Neither spec is checked in Documentation Impact, so no edits applied. Functional behavior will be specified via delta specs in `sdd-spec` if the team chooses to extend these specs; current report intentionally leaves them untouched per hard rule.

### ADR
- **Status**: Not required
- **File**: None
- **Title**: N/A
- **Rationale**: Proposal marks `ADR` as `[ ] Not required`. Change is an isolated additive template (`editorial-calida-v1` parallel to `basic-event-v1`) reusing established patterns (registry `Record<TemplateId, TemplateDefinition>`, dual jsonb, RSC + islands, Zustand `updateSection<K>`). No new foundational decision that contradicts or extends ADR-0001 (dual jsonb + RSC Wrapper + Zustand). Exploration Approach 1 vs 2 vs 3 analysis already covers tradeoff without requiring a new ADR.

### Feature Documentation
- **File**: `features/invitations/README.md`
  - **Action**: No changes
  - **Summary**: Proposal marks `Feature Documentation` as `[ ] No changes required`. File was reviewed (domain contract for `event-management`, `invitation-template`, `invitation-editor`, `public-invitation`; includes `TemplateId = 'basic-event-v1'`, `SectionId` union, Server Actions, Zustand store shape, routing, storage paths). No functional documentation update applied. New template details (registry entry `editorial-calida-v1`, theme 7 tokens `#F7F5F0`/`#4A5D36`/gold/burgundy/pink, fonts `Playfair_Display` + `DM_Sans` via `next/font`, sections Hero 100dvh gate / Intro+Guest / Reserve hour+countdown with gold seps / Location filtered / RSVP `wa.me` / PhotoShare QR pending / Footer overlay + Reveal IO, `globals.css` `:root`+`.template-editorial-calida` noise/scroll-lock) will be documented after implementation via feature doc update if `sdd-spec` later checks the box; for now intentionally skipped.

### Other Documentation
- **File**: `README.md`
  - **Action**: No changes
  - **Summary**: Reviewed 200+ lines (Stack, Architecture Overview, Data Model, Routing, Flows for Publish and Storage, Rollback Plan, Documentation section, Roadmap Chained PRs). Proposal marks `Other Documentation` as `[ ] None`. No edits applied. Future README updates (template list, `editorial-calida-v1` sections, `next/font` Playfair/DM Sans, `globals.css` tokens) are out of scope for this phase and will be handled if proposal is amended to check the item.

- **File**: `docs/adr/0001-jsonb-dual-rsc-zustand.md`
  - **Action**: No changes
  - **Summary**: Reviewed ADR-0001. No update needed as change is additive and consistent.

- **File**: `AGENTS.md`
  - **Action**: No changes
  - **Summary**: File does not exist at repo root (`AGENTS.md` not found). No action required; language convention (English docs) already satisfied.

- **File**: `references/adr-template.md`
  - **Action**: No changes
  - **Summary**: Path does not exist in repo (verified `ls references/` missing). No ADR to create per proposal, so template not needed.

- **Files**: `docs/architecture.md`, `docs/data-model.md`
  - **Action**: No changes
  - **Summary**: Neither file exists in `docs/` (only `docs/adr/`). No architecture doc update requested beyond `invitation-template/spec.md` via archive, so no creation performed.

## Summary
- Architecture docs changed: 0 (1 deferred via archive)
- ADRs created: 0
- Feature docs changed: 0
- Other docs changed: 0

## Review Scope Notes
- Proposal `## Documentation Impact` has only one checked item: `Architecture Docs - [x] Update: invitation-template/spec.md via archive`. All other categories are unchecked placeholders, therefore skipped per hard rule.
- Actual implementation details (registry `editorial-calida-v1`, `validation/invitation.ts` theme 7 `nullable().optional()` + `intro`/`photoShare` nullable, factory `getRenderer(templateId)` RSC+islands, `[slug]/page.tsx` dispatch by `events.template` + `?guest=` 80ch, `globals.css` `:root`+`.template-editorial-calida` tokens `#F7F5F0`/`#4A5D36`/gold/burgundy/pink + noise + scroll-lock, `layout.tsx` `next/font` Playfair+DM Sans `variable`/`swap`, migration CHECK `IN (...)`) were inventoried from Intent/Scope/Affected Areas/Risks to validate that no undocumented doc gap exists, but no doc file was edited because the proposal did not request it.
- No source code (`.ts`, `.tsx`, `.sql`) was modified. All docs remain in English.
- Next phase `sdd-spec` should author `openspec/changes/novi-template-editorial-calida/specs/invitation-template/spec.md` delta covering the registry/template/theme contract; `sdd-archive` will then sync it to `openspec/specs/invitation-template/spec.md`.

## Risks
- None for doc-review. Risk of spec drift if `sdd-spec` omits the delta for the CHECK constraint or theme nullable contract — mitigated by this report flagging the deferred spec update explicitly.
