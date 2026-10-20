-- Read-only gate before deploying the #299 application. Run only against the
-- explicitly authorized target; this file neither migrates nor publishes data.
begin read only;
do $$
begin
  if not exists(select 1 from information_schema.columns where table_schema='public' and table_name='projects' and column_name='production_settings')
    or not exists(select 1 from information_schema.columns where table_schema='public' and table_name='events' and column_name='runtime_revision')
    or to_regprocedure('public.save_project_production_settings(uuid,uuid,integer,jsonb)') is null
    or to_regprocedure('public.keep_release_visual_defaults()') is null
  then raise exception 'Production schema incomplete: apply both reviewed #299 migrations before application deployment'; end if;
  if not has_function_privilege('service_role','public.save_project_production_settings(uuid,uuid,integer,jsonb)','EXECUTE')
    or has_function_privilege('authenticated','public.save_project_production_settings(uuid,uuid,integer,jsonb)','EXECUTE')
    or has_function_privilege('anon','public.save_project_production_settings(uuid,uuid,integer,jsonb)','EXECUTE')
    or has_column_privilege('anon','public.projects','production_settings','SELECT')
  then raise exception 'Production settings permissions mismatch'; end if;
  if not exists(select 1 from pg_trigger where tgrelid='public.projects'::regclass and tgname='keep_release_visual_defaults' and tgenabled='O')
    or not exists(select 1 from pg_trigger where tgrelid='public.events'::regclass and tgname='zzz_advance_runtime_revision' and tgenabled='O' and tgattr::text<>'')
    or not exists(select 1 from pg_class where oid='public.projects'::regclass and relrowsecurity)
  then raise exception 'Production guards or RLS missing'; end if;
end; $$;
select 'production settings preflight passed' as result;
rollback;
