-- Migration: event-owned public publication surface (view + anon projects read)
-- SDD change: novi-project-brief-collaboration — Phase 4 / task 4.1 (PR4)
-- Depends on: 20260902000000 (projects_status_no_published: 'published' removed
--              from projects.status CHECK) and 20260828000015 (private_rls_view:
--              original published_invitations + anon projects policy)
-- Fixes the Phase-4 regression: the projects.status CHECK (20260902000000)
-- removed 'published' from the project lifecycle, but the PUBLIC surface still
-- required projects.status='published', so no NEW project could ever be
-- published (the e2e suite fails). Per ADR-0009 publication is EVENT-owned:
-- a project reaches 'approved' and the EVENT carries status='published' (+ a
-- published_config snapshot). This migration makes the public surface resolve
-- through the EVENT's publication state.

-- ── published_invitations view: project branch is now EVENT-owned ───────────
-- The project branch previously filtered p.status='published'. With that state
-- no longer reachable for new projects, the branch was dead (fail-closed for
-- every new row). Replace the filter with the EVENT's publication state
-- (`where e.status = 'published'`), so a project resolves publicly exactly when
-- its event is published — the event-owned publication model.
--
-- Kept unchanged:
--   - security_invoker = true (anon RLS on events/templates still applies).
--   - projects ONLY published_config (the gated snapshot) — NEVER
--     invitation_config / draft_config / form_answers (CHAR-002).
--   - template_key via the templates join (t.definition_ref → registry).
--   - slug, project_id, event_id.
--   - the legacy UNION ALL branch (events with project_id IS NULL and
--     status='published') unchanged — legacy published events keep resolving.
create or replace view public.published_invitations
with (security_invoker = true) as
select
  p.slug            as slug,
  e.published_config as published_config,   -- gated snapshot ONLY
  t.definition_ref  as template_key,        -- → registry TemplateId
  p.id              as project_id,
  e.id              as event_id
from public.projects p
join public.events e on e.project_id = p.id
join public.templates t on t.id = p.template_id
where e.status = 'published'          -- EVENT-owned publication (was p.status='published')
union all
select
  ev.slug, ev.published_config, ev.template, null::uuid, ev.id
from public.events ev
where ev.status = 'published' and ev.project_id is null;  -- legacy invites

grant select on public.published_invitations to anon, authenticated;

-- ── projects anon published read policy: EVENT-owned, minimal row ───────────
-- The old policy exposed the project row to anon only when status='published'
-- (unreachable for new projects). Replace it so anon can read the MINIMAL
-- project row (id, slug, status, template_id — the CHAR-002 column grant is
-- unchanged) only when the project has a PUBLISHED EVENT. This preserves the
-- fail-closed guarantee (CHAR-002): no draft/exposed project row is ever
-- readable by anon, because the subquery requires a published event. It is
-- exactly the precondition the view's project branch uses, so the secure
-- published_invitations view keeps resolving public slugs.
drop policy if exists "projects anon published read" on public.projects;
create policy "projects anon published read"
  on public.projects for select
  to anon
  using (
    exists (
      select 1
      from public.events e
      where e.project_id = projects.id
        and e.status = 'published'
    )
  );

-- Rollback (down): restore the legacy project-status-owned view + policy.
--   drop policy if exists "projects anon published read" on public.projects;
--   create policy "projects anon published read"
--     on public.projects for select
--     to anon
--     using (status = 'published');
--   create or replace view public.published_invitations
--   with (security_invoker = true) as
--   select
--     p.slug as slug, e.published_config as published_config,
--     t.definition_ref as template_key, p.id as project_id, e.id as event_id
--   from public.projects p
--   join public.events e on e.project_id = p.id
--   join public.templates t on t.id = p.template_id
--   where p.status = 'published'
--   union all
--   select ev.slug, ev.published_config, ev.template, null::uuid, ev.id
--   from public.events ev
--   where ev.status = 'published' and ev.project_id is null;
--   grant select on public.published_invitations to anon, authenticated;
