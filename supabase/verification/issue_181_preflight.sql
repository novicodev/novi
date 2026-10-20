-- Read-only. Run issue_278_preflight.sql first; this never applies migrations.
begin read only;
do $$
begin
  if not exists(select 1 from supabase_migrations.schema_migrations where version='20261020042735')
    or position('xv-romantico' in pg_get_functiondef('public.guard_project_production_settings()'::regprocedure))=0
    or position('xv-romantico' in pg_get_functiondef('public.save_project_production_settings(uuid,uuid,integer,jsonb)'::regprocedure))=0
  then raise exception 'XV romántico production migration missing'; end if;
  if exists(select 1 from pg_proc where oid in (
    'public.guard_project_production_settings()'::regprocedure,
    'public.save_project_production_settings(uuid,uuid,integer,jsonb)'::regprocedure,
    'public.keep_release_visual_defaults()'::regprocedure,
    'public.invalidate_project_brief_runtime_draft()'::regprocedure,
    'public.invalidate_project_asset_runtime_draft()'::regprocedure
  ) and (prosecdef or has_function_privilege('anon',oid,'EXECUTE') or has_function_privilege('authenticated',oid,'EXECUTE')))
  then raise exception 'XV romántico privileges mismatch'; end if;
end; $$;
select 'XV romántico preflight passed' as result;
rollback;
