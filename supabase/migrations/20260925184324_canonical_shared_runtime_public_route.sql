-- Canonical public dispatch. A project is either the Shared Runtime pipeline
-- or the legacy template pipeline; callers must never decide from whichever
-- published blob happens to parse.
create or replace view public.published_invitations
with (security_invoker = true) as
select
  p.slug,
  e.published_config,
  t.definition_ref as template_key,
  p.id as project_id,
  e.id as event_id,
  e.published_runtime,
  p.project_mode
from public.projects p
join public.events e on e.project_id = p.id
left join public.templates t on t.id = p.template_id
where e.status = 'published'
union all
select
  ev.slug,
  ev.published_config,
  ev.template,
  null::uuid,
  ev.id,
  ev.published_runtime,
  'legacy-template'::text
from public.events ev
where ev.status = 'published' and ev.project_id is null;

grant select on public.published_invitations to anon, authenticated;
-- security_invoker views also require direct column privilege on their sources.
-- The closed pipeline discriminator is non-sensitive and needed only to route.
grant select (project_mode) on public.projects to anon, authenticated;

-- Rollback (down): recreate the preceding view from
-- 20260924204609_shared_runtime_project_mode.sql without project_mode.
