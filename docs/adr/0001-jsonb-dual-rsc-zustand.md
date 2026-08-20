# ADR-0001: Dual jsonb + RSC Wrapper + Zustand Single Store

**Status**: Proposed

**Date**: 2026-08-20

**Context**

Novi is a greenfield digital invitations platform (Next.js 15 + Supabase + Tailwind 4). The MVP must validate a single critical invariant: an invitation can be created, edited, published (`draft` → `published`), and viewed at `/{slug}` — with draft edits never leaking to the public page.

Constraints shaping the decision:

- **Content evolution**: invitation fields (hero, countdown, eventInfo, gallery, location, RSVP, footer, theme) will grow after MVP. Each new field must not require a DB migration in early iterations, or velocity collapses.
- **Publish semantics**: publishing must be atomic — one operation copies the editable state to the public state. Two representations that can drift require a single-source copy, not N-column sync.
- **Rendering reuse**: the editor preview (`/admin/events/[id]/edit`) and the public page (`/[slug]`) must render the *same* section tree. Two renderers guarantee divergence.
- **Performance**: the public page is SEO-sensitive and must benefit from React Server Components (streaming HTML, `generateMetadata`, `next/image`). The editor is fully interactive and needs instant preview.
- **State complexity**: the editor has multiple panels (hero, gallery, etc.) sharing one preview. State must be a single source without N requests per keystroke, and without premature autosave complexity.
- No existing codebase, patterns, or debt to respect. Every choice is foundational.

**Decision**

We will use three coupled decisions for the MVP:

1. **Dual `jsonb` columns** — `draft_config jsonb NOT NULL DEFAULT '{}'` and `published_config jsonb` on the `events` table, plus minimal extracted columns (`slug` UNIQUE, `status` enum, `template_id`, `published_at`, timestamps). All invitation content lives inside the jsonb and is validated by a single shared Zod schema in application code (`lib/validation/invitation.ts` → `z.infer<InvitationConfig>`). Publish is `UPDATE events SET published_config = draft_config, status='published', published_at=now() WHERE id=:id` in one query.

2. **RSC wrapper + Client islands** — `InvitationRenderer` is a Server Component that receives `config: InvitationConfig` (pure data, no queries). It renders the section order defined by `templates/registry.ts`. Static sections (Hero, EventInfo, Footer, Location) render on the server; interactive sections (`Countdown`, `RSVPForm`, `GalleryLightbox`) are `"use client"` islands. The public page (`app/[slug]/page.tsx`, RSC) passes `published_config`; the editor (Client Component, Zustand) passes `draft_config` through a client boundary wrapping the same renderer.

3. **Zustand single store + explicit Save** — one `create<EditorState>()` holding `event`, `draftConfig`, `isDirty`, `isSaving`, with granular `updateSection(path, value)` and shallow selectors per panel (`useEditorStore(s => s.draftConfig.hero)`). Save is explicit via Server Action / `PUT` with full `draft_config`. No autosave, no `persist` in MVP; `beforeunload` warns if `isDirty`. RHF (`useForm` + `watch` → `updateSection`) handles per-panel validation.

We will NOT use:
- Normalized columns per invitation field (one column per field + child tables).
- A fully Client `InvitationRenderer` (`"use client"` at the wrapper).
- Two separate renderers for editor vs. public.
- Autosave/debounced persist or RHF-as-single-source without Zustand.

**Consequences**

- Positive: Content evolution without migrations; publish is atomic and trivial to reason about; one Zod schema is the typed source of truth on both client and server.
- Positive: Public page is RSC-performant (streaming, `next/image`, `generateMetadata`); editor reuses the exact same section tree — visual parity is guaranteed.
- Positive: Instant preview (Zustand notify → re-render); no N requests; selectors prevent whole-editor re-renders; explicit Save keeps the mental model `draft ≠ published` visible and avoids debounce/conflict complexity.
- Negative: `draft_config` is not queryable in SQL without `->>`; filtering by `hero.title` requires GIN index or extraction. Mitigated by keeping `slug`, `status`, `template_id` as real columns.
- Negative: Risk of Zod ↔ jsonb drift if schema and stored data diverge at runtime. Mitigated by single Zod source, Server Action validation before `UPDATE`, and contract tests for `basic-event-v1`.
- Negative: `InvitationRenderer` props must be serializable; the boundary requires discipline (no hooks in the RSC wrapper). Mitigated by review checklist "does this component need to be client?".
- Neutral: Adding a second template requires a code deploy (new entry in `templates/registry.ts` + folder). Acceptable — no DB-driven template CMS in MVP.
- Neutral: Admin is trusted in MVP (no Auth gate on `/admin`); Storage RLS is designed for `auth.uid() = owner` but initially permissive. Documented to activate without path migration.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Normalized columns (`hero_title`, `hero_subtitle`… + `event_gallery_images` table) | Queryable, DB constraints, fine-grained RLS | Every new editor field = migration; publish copies N columns + child rows (inconsistency risk); ordered gallery needs `position` column | Too slow for MVP velocity; contradicts jsonb evolution goal |
| Hybrid jsonb + extracted/duplicated columns | SQL queryability + jsonb flexibility | Ambiguous source of truth; trigger/app must keep them in sync | Duplication risk outweighs query benefit for single-template MVP |
| File-based template discovery (`import.meta.glob`) | Less registry boilerplate, scales to many templates | Dynamic discovery weakens typing and tree-shaking; section order implicit in filesystem | Unnecessary magic for one template; registry is more typed and explicit |
| DB-driven templates (`templates` table with `config jsonb`) | Create templates without deploy | Requires template admin UI, versioning, extra validation; over-engineering | MVP only needs to prove the `TemplateDefinition` contract with `basic-event-v1` |
| Fully Client `InvitationRenderer` (`"use client"`) | One mental model | Public page loses RSC/TTFB/LCP/`generateMetadata`; weaker SEO; contradicts perf requirement | Immediate perf debt on the most visible page |
| Two renderers (editor vs. public) | Each optimized to its context | Guaranteed divergence; violates "one renderer" invariant; double maintenance | Explicitly violates spec requirement |
| Autosave (Zustand `persist` + debounce 800ms) | Less loss on accidental close | Complexity: cancel on publish, conflict handling, "saving…" feedback; obscures draft/published model | Not required as must; explicit Save is simpler; leave as feature-flagged enhancement |
| RHF as sole source (no Zustand) | One less library | Preview coupled to form; hard to share state across decoupled panels; no clean global `isDirty` | Worse DX; Zustand + RHF is cleaner separation |

**Related**

- Proposal: `openspec/changes/novi-mvp-invitaciones/proposal.md`
- Exploration: `openspec/changes/novi-mvp-invitaciones/exploration.md` (decisions 1A+2A+3A+4A+5A+6A)
- Future specs: `openspec/specs/event-management`, `invitation-template`, `invitation-editor`, `public-invitation` (created in `sdd-spec`)
- Templates registry: `templates/registry.ts` (PR2)
- Renderer: `components/invitations/InvitationRenderer.tsx` (PR2)
