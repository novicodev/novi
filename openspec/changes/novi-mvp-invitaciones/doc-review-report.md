# Documentation Review Report: novi-mvp-invitaciones

**Date**: 2026-08-20
**Reviewer**: sdd-doc-review (automated)
**Change**: novi-mvp-invitaciones
**Project**: novi
**Mode**: openspec (with Engram replica `sdd/novi-mvp-invitaciones/doc-review-report`)

## Actions Performed

### Architecture Documentation

- **File**: `README.md` (project root)
  - **Action**: Created
  - **Summary**: Created greenfield README documenting stack (Next.js 15 + TS 5 + Tailwind 4 + Supabase + Zustand + RHF + Zod), architecture diagram (Supabase → Zod → InvitationRenderer → UI), dual-jsonb data model, `basic-event-v1` sections, storage bucket `invitation-assets` with `events/{id}/` isolation, routing (`(admin)` + `[slug]` + blocklist), and setup steps (env, Supabase, dev/build). Covers all Architecture Docs items requested in proposal (`openspec/specs/*`, `README.md`). In English per AGENTS.md convention.

- **File**: `openspec/specs/*`
  - **Action**: No changes (deferred)
  - **Summary**: `openspec/specs/` is intentionally empty in greenfield until `sdd-spec`. The proposal marks it `[x]` to signal that four domain specs will be created next: `event-management`, `invitation-template`, `invitation-editor`, `public-invitation` (with Given/When/Then + RFC 2119). No placeholder files created to avoid spec drift; the next phase owns this directory. Tracked as pending for traceability.

### ADR

- **Status**: Created
- **File**: `docs/adr/0001-jsonb-dual-rsc-zustand.md`
- **Title**: ADR-0001: Dual jsonb + RSC Wrapper + Zustand Single Store
- **Rationale**: The proposal's single most consequential decision (1A+2A+3A+4A+5A+6A) bundles three coupled choices — storage (dual jsonb vs. normalized), rendering boundary (RSC + islands vs. full client), and editor state (Zustand single store vs. autosave/RHF-only). Each has lasting tradeoffs (queryability vs. velocity, TTFB/SEO vs. simplicity, explicit Save vs. debounce complexity) that must be recorded for future template, auth, and performance work. ADR follows `references/adr-template.md` format, English, with Context/Decision/Consequences/Alternatives table and Related links.

### Feature Documentation

- **File**: `features/invitations/README.md`
  - **Action**: Created
  - **Summary**: Created domain README covering four proposal capabilities, architecture diagram (draft_config ↔ published_config ↔ renderer), five flows (Create → Edit/Preview/Save → Publish atomic → Public RSC → Gallery/Storage), core TypeScript types (`InvitationConfig`, `Event`, `TemplateDefinition`, `SectionId`), Server Actions (`createEvent`, `updateDraftConfig`, `publishEvent`, `uploadGalleryImage`), Zustand store contract with selector guidance, routing map, storage helpers (`lib/storage/paths.ts`), validation rules (slug regex 3–60 + blocklist, publish requires `eventDate` + `hero.title`, gallery 12/5MB), and testing notes. Aligns with `cognitive-doc-design` principles and prepares `sdd-spec`/`sdd-design`.

### Other Documentation

- **File**: `.env.example`
  - **Action**: Created
  - **Summary**: Created environment template documenting required vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) and optional (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET`), with Supabase Dashboard pointers, `.env.local` copy instruction, build-time inlining note, and MVP RLS caveat (admin trusted, owner-only policy ready for Auth). No secrets committed.

- **File**: `next.config.ts`
  - **Action**: Created
  - **Summary**: Created Next.js config with `images.remotePatterns` for `https://**.supabase.co/storage/v1/object/public/**` — required for `next/image` optimization of Supabase Storage assets (`invitation-assets` bucket). Includes explanatory comments linking to Storage bucket and `docs/adr`. Minimal config; no custom webpack without ADR justification per stack constraints.

## Summary

- Architecture docs changed: 1 (README.md created; openspec/specs/* deferred to sdd-spec)
- ADRs created: 1 (`docs/adr/0001-jsonb-dual-rsc-zustand.md`)
- Feature docs changed: 1 (`features/invitations/README.md` created)
- Other docs changed: 2 (`.env.example` + `next.config.ts` created)
- Total files created: 5
- Total files updated: 0
- Total skipped (rightfully deferred): 1 (`openspec/specs/*` — owned by next phase)

## Checklist Against Proposal

| Proposal Item | Checked | Action | File | Status |
|---|---|---|---|---|
| Architecture Docs — `openspec/specs/*` | [x] | Update (deferred) | `openspec/specs/*` | Pending `sdd-spec` — no drift risk |
| Architecture Docs — `README.md` | [x] | Update | `README.md` | Created |
| ADR — `jsonb dual + RSC + Zustand` | [x] | Create | `docs/adr/0001-jsonb-dual-rsc-zustand.md` | Created |
| Feature Docs — `features/invitations/README.md` | [x] | Update | `features/invitations/README.md` | Created |
| Other Docs — `.env.example` | [x] | Update | `.env.example` | Created |
| Other Docs — `next.config.ts` | [x] | Update | `next.config.ts` | Created |

All `[x]` items acted upon. No `[ ]` items generated (per Hard Rules). No source code (`.ts` implementation beyond config docs) modified; docs are English.

## Next Phase Readiness

` sdd-spec` is unblocked. Required inputs for specs:

- ADR-0001 provides decision rationale for `event-management` (jsonb), `invitation-template` (registry), `invitation-editor` (Zustand), `public-invitation` (RSC).
- `features/invitations/README.md` provides domain types, flows, and validation rules to translate into Given/When/Then + RFC 2119.
- `README.md` and `.env.example`/`next.config.ts` provide setup context for spec implementability checks.

No blocking documentation gaps detected. Greenfield risks (jsonb drift, slug blocklist, RLS without Auth, gallery limits) are documented in ADR and feature README and must be reflected as spec scenarios.

## Risks

- Low: `openspec/specs/*` still empty until `sdd-spec` — not a risk, just sequencing.
- Medium: `.env.example` documents service_role key; reviewers must ensure no real secret is committed in later PRs.
- None for review budget: doc-review changes are documentation-only and do not count toward the 400-line code budget.
