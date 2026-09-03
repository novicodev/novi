# Novi Platform Adapter (STUB)

This is the contract-aware layer for creating invitations **on the Novi platform**. It is a **stub**: it declares the contracts the skill consumes and the integration points, but the flow is mid-flight (PRs #67/#68/#69 pending, Phase 4 incomplete) and **will change**. Do not duplicate Novi logic — consume Novi's own validation, schemas, and RPCs.

> **Status: STUB — contract-aware, subject to change.** Before relying on any field below, verify against the live code in `/home/emflocar/novi` (paths cited). If the code has moved, update this file.

## Contract boundary principle

The skill owns **what the invitation looks like** (art direction, composition, assets, implementation). Novi owns **how it is persisted and published**. The skill consumes Novi's contracts at the boundary and never re-implements them.

## Input contract — create a project from a brief

The single atomic entry point an agent should call:

- **Action:** `createProjectWithBrief` in `/home/emflocar/novi/src/lib/actions/create-project.ts`
- **Schema:** `CreateProjectWithBriefSchema` in `/home/emflocar/novi/src/lib/project-brief/schemas.ts`
- **RPC:** `create_project_with_brief` (one transaction: Project + Event(form_answers) + ProjectBrief(revision 0) + activity `project_created`)

| Field | Type | Required |
|---|---|---|
| `customerId` | string | ✅ |
| `orderId` | string | ✅ |
| `packageId` | string | ✅ |
| `templateId` | string | ✅ |
| `slug` | string (≤200) | ✅ |
| `briefTitle` | string (1..200) | ✅ |
| `briefSummary` | string (1..2000) | ✅ |
| `formAnswers` | `Record<string, unknown>` | ⬜ default `{}` |
| `briefContent` | `Record<string, unknown>` | ⬜ default `{}` |

**Validation contract (reuse, do not duplicate):**
- `validateBriefForCreate` / `validateBriefForUpdate` in `/home/emflocar/novi/src/lib/project-brief/action-helpers.ts`
- `resolveDefinition(id, version)` + `validateBriefSave` in `/home/emflocar/novi/src/lib/project-brief/definition.ts` (definition `brief-v1`, version 1; fields: `title` ≤200 required, `summary` ≤2000 required; unknown keys rejected)
- `buildActivityMetadata` strips forbidden keys, ≤10 KB

## Outputs / artifacts (what a completed project looks like)

Tables (migration `20260831000001_project_brief_collaboration.sql`, all admin-only RLS via `app_metadata.role='admin'`):

- **`projects`** — `id`, `customer_id`, `order_id`, `package_id`, `template_id`, `status`, `slug` (unique). New rows start as `status='draft'`.
- **`project_briefs`** — one per project (PK/FK cascade): `definition_id`, `definition_version`, `revision` (default 0), `title`, `summary`, `content jsonb`.
- **`project_tasks`** — `title`, `description`, `status` (pending/in_progress/done/cancelled), `assignee_user_id` (informational only).
- **`project_activity`** — append-only audit: `event_type`, `metadata jsonb`, `occurred_at`. SELECT+INSERT only.
- **`project_assets`** — `storage_path`, `filename`, `mime_type`, `byte_size`.
- **`project_invitation_implementations`** — `kind` (astro|novi), `route_ref`, `deployment_ref`.

**Storage:** private `project-assets` bucket, key `{projectId}/assets/{uuid}.{ext}` (`projectAssetPath` in `/home/emflocar/novi/src/lib/storage/project-assets.ts`). MIME whitelist jpeg/png/webp/gif/pdf; ≤10 MB; ≤255-char filename. Invitation assets under `events/{eventId}/…` are untouched.

**Lifecycle:** `transition_project_status` RPC / `/home/emflocar/novi/src/lib/project-workspace/lifecycle.ts`. States: `draft→ready→in_progress→review→approved`, forward-adjacent only.

## Integration points for the skill

1. **Brief create** — `createProjectWithBrief` / `create_project_with_brief`. This is the "go from brief → project+event+brief+audit" single call.
2. **Project schema / record** — the 6 tables above; service-role client + `requireAdminGate` from `/home/emflocar/novi/src/lib/auth/admin-gate.ts`.
3. **Validation contract** — reuse `validateBriefForCreate`/`resolveDefinition`/`validateBriefSave` (no duplication).
4. **Storage layout** — `project-assets` bucket, path `{projectId}/assets/{uuid}.{ext}`, MIME/size limits.
5. **Publish trigger** — `publishEvent` in `/home/emflocar/novi/src/lib/actions/events.ts` + public read via `published_invitations` view / `/home/emflocar/novi/src/app/[slug]/page.tsx`. Event-owned publication is independent of project lifecycle.

## Degradation rules (Novi flow incomplete)

- **Never assume `approved` ⇒ public.** Publication is event-owned: gated on `published_config` + `events.status='published'`. The `published_invitations` view currently filters on `projects.status='published'`, which the corrected lifecycle can never reach — this tension is a known in-flux item (likely Phase 4.1). Do not build the skill on top of it.
- **If the Novi flow is not ready** (contract moved, RPC missing, Phase 4 pending): degrade to the **standalone path** — build the invitation per `know-how.md` (Astro static, like the Danna projects) and publish directly. The skill must still work end-to-end without Novi.
- **Consume, don't duplicate:** if a validation helper or RPC exists, call it; never re-write the same logic in the skill.
- **Fail closed on drift:** if a cited path/schema no longer exists, update this adapter from the live code before proceeding; do not guess.

## Stability notes (as of 2026-09-01)

- **STABLE (in collab branch, verified):** all 6 tables + RLS + `create_project_with_brief` (Slice 1 / #67); lifecycle + `transition_project_status` (Slice 2 / #68); tasks/activity/assets/implementations actions (Slice 3 / #69).
- **IN-FLUX:** Phase 4 (tasks 4.1–4.3) NOT done. Working tree has untracked migrations (`projects_status_no_published`, `mutate_project_task`) and modified `project-tasks.ts/.test.ts`, `project-assets.*`, `action-helpers.ts`, `TaskSection.tsx`.
- **Publish-path tension:** `published_invitations` view filters `projects.status='published'` but the corrected lifecycle forbids `published`. New projects won't render publicly via the view until reconciled (likely Phase 4.1).
- **Backfill policy:** no backfill/rewrite; legacy `published` rows and `project_id IS NULL` events preserved (read-only, fail-closed on writes).