-- READ ONLY, psql script. Store output outside git. No contacts, tokens or
-- private answers. Optional tables/columns accommodate migration drift.
begin transaction read only;
select version,name from supabase_migrations.schema_migrations order by version;
select table_name,column_name from information_schema.columns where table_schema='public'
  and table_name in ('projects','orders','project_onboarding_access','project_entitlement_grants','request_intakes')
  order by table_name,ordinal_position;
select p.id,p.slug,p.package_id,p.template_id,
  to_jsonb(p)->>'project_mode' as project_mode,to_jsonb(p)->>'onboarding_flow' as onboarding_flow,
  to_jsonb(p)->>'catalog_design_id' as catalog_design_id,p.status,
  o.id as order_id,o.status as order_status,o.total,to_jsonb(o)->>'deposit_amount' as deposit_amount,
  (select coalesce(sum(amount),0) from public.project_payments where project_id=p.id and status='confirmed') as confirmed_paid,
  (select count(*) from public.guests where slug=p.slug) as guest_evidence,
  (select count(*) from public.organizer_accounts where project_id=p.id or slug=p.slug) as organizer_evidence
from public.projects p left join public.orders o on o.id=p.order_id order by p.slug;
select id,slug,project_id,status from public.organizer_accounts where project_id is null order by slug;
select id,slug,name,capabilities from public.packages order by slug;
select to_regclass('public.project_onboarding_access') is not null as has_access,
  to_regclass('public.project_entitlement_grants') is not null as has_grants,
  to_regclass('public.request_intakes') is not null as has_intakes,
  to_regclass('public.request_intake_assets') is not null as has_intake_assets \gset
\if :has_access
select project_id,status,revision,created_at,updated_at from public.project_onboarding_access order by project_id;
\endif
\if :has_grants
select project_id,entitlement,source from public.project_entitlement_grants order by project_id,entitlement,source;
\endif
\if :has_intakes
select status,count(*) from public.request_intakes group by status order by status;
\endif
\if :has_intake_assets
select count(*) as retained_intake_assets from public.request_intake_assets;
\endif
commit;
