# ADR-0010: Continuous Client Onboarding (Event Intake, Brief, Assets, Review) — SUPERSEDED by ADR-0011

**Status**: Superseded by ADR-0011 (2026-09-02): public creation from /request is now solo solicitud → conversión admin → onboarding privado /start/:token — original acceptance below preserved

**Original Status**: Accepted

**Date**: 2026-09-01

**Accepted**: 2026-09-02 — slices 1–4 merged (V2 brief, linear wizard, `createClientProject` FormData + `create_client_project` RPC with `client_onboarding_submissions` idempotency, project-owned `projects/{id}/assets/` containment, E2E + RLS regressions green)

**Context**

The public `/request` flow currently captures event answers, while project briefs and project assets are handled only in the admin workspace. Issue #72 requires one client-facing journey: **Event intake → Design brief → Assets → Review → Project**. The new journey must not create a second source of truth or weaken the private-first Storage boundary.

ADR-0008 makes `EventFormDefinition` and `events.form_answers` canonical for event answers. ADR-0009 makes `ProjectBriefDefinition` and `project_briefs` canonical for the production brief, and keeps project collaboration admin-only. The onboarding change must preserve both boundaries while allowing the client to provide brief content and optional assets before project creation.

**Decision**

1. We will introduce a versioned `ProjectBriefDefinition` V2 as a separate contract from `EventFormDefinition`. V2 may describe visual preferences, palette, typography, references, desired/avoided elements, and free-form style guidance. Brief content is validated strictly and stored in `project_briefs.content`; V1 remains resolvable for legacy data.
2. We will extend the existing public wizard with a **linear append** after the resolved event route: `brief → assets → review`. The existing event `NavigationGraph` remains event-only; brief and asset screens do not alter event reachability or `form_answers` semantics. Back navigation preserves both drafts.
3. The review is a read-only snapshot of event answers, brief content, and staged assets. The server re-validates the complete payload and re-resolves the registered event route before creating the project.
4. Client uploads will use bounded staging in the submit flow (memory/FormData unless a separately reviewed staging design is introduced). The server owns the upload, containment, MIME/size checks, and cleanup on metadata failure. Objects belong under `projects/{projectId}/`; anonymous clients do not receive broad access to the `project-assets` bucket.
5. Project creation remains atomic across customer, order, project, event (`form_answers`), brief (`content`), and creation activity. Brief content never mirrors into `form_answers`, `invitation_config`, `draft_config`, or published snapshots.
6. The client onboarding surface is public only for its narrowly scoped submission action. The existing project workspace, collaboration actions, and project asset management remain admin-gated; memberships, project RBAC, realtime collaboration, and a second wizard remain out of scope.

**Consequences**

- Positive: clients can provide the production context in one guided journey without mixing event answers and design intent.
- Positive: event branching, brief versioning, lifecycle independence, and invitation publication boundaries remain explicit.
- Positive: server-side validation and project-prefix containment preserve the existing fail-closed Storage posture.
- Negative: the submit path can be slower because bounded uploads and metadata creation occur together.
- Negative: brief/assets are linear-only for now; future brief branching requires a separately designed graph.
- Neutral: the admin workspace must render client-created V2 briefs and empty/legacy states without backfilling old rows.

**Alternatives Considered**

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Store brief fields in `form_answers` | One payload | Breaks canonical ownership and brief versioning | Conflicts with ADR-0008 and ADR-0009 |
| Extend the event `NavigationGraph` to own brief/assets | One route evaluator | Couples event answers to design intent and increases migration/security scope | Preserve an event-only graph; append linear screens |
| Upload directly to `project-assets` as anonymous client | Immediate previews | Requires broad or unsafe pre-creation access and complicates cleanup | Stage in the submit flow with server-owned upload |
| Add a DB staging bucket and resumable flow now | Better retry/resume UX | Adds temporary RLS, GC, signed URLs, and lifecycle complexity | Defer until a separate staging design is justified |

**Related**

- ADR-0008: Canonical Event-Info Capture
- ADR-0009: Project Brief and Internal Collaboration
- Change: `072-client-onboarding`
- Features: [`features/projects/README.md`](../../features/projects/README.md), [`features/invitations/README.md`](../../features/invitations/README.md)
