-- #61: independent of the CLI's automatic grants. No RLS/body/schema changes.
begin;

-- These objects have no API use for these privileges. TRUNCATE bypasses RLS.
revoke truncate, references, trigger, maintain on
  public.advertising_consents, public.client_onboarding_submissions,
  public.commercial_analytics_events, public.customers, public.events,
  public.guests, public.meta_capi_deliveries, public.orders,
  public.organizer_accounts, public.package_templates, public.packages,
  public.project_activity, public.project_asset_operations, public.project_assets,
  public.project_briefs, public.project_entitlement_grants,
  public.project_invitation_implementations, public.project_onboarding_access,
  public.project_payments, public.project_tasks, public.projects,
  public.published_invitations, public.request_intake_assets, public.request_intakes,
  public.service_request_rate_limits, public.service_requests, public.susana_songs,
  public.templates from public, anon, authenticated;

-- Publication is column-scoped (CHAR-002); never grant table SELECT to anon.
revoke insert, update, delete on public.events from public, anon;
revoke insert, update, delete on public.published_invitations from public, anon, authenticated;
grant select, insert, update, delete on public.events to authenticated;
-- Existing anon column grants, admin RLS, catalogs and restricted RPCs stay intact.

-- Server operations and SECURITY INVOKER RPCs still need object privileges:
-- BYPASSRLS is not a grant bypass. Named objects only; no ALL TABLES grant.
grant select, insert, update, delete on
  public.client_onboarding_submissions, public.customers, public.events,
  public.guests, public.orders, public.organizer_accounts,
  public.package_templates, public.packages, public.project_activity,
  public.project_briefs, public.project_invitation_implementations,
  public.project_onboarding_access, public.project_payments, public.project_tasks,
  public.projects, public.service_request_rate_limits, public.service_requests,
  public.susana_songs, public.templates to service_role;
grant select on public.published_invitations to service_role;
grant execute on function public.get_guest_rsvp(text),
  public.get_guest_rsvp_state(text,text), public.submit_guest_rsvp(text,text,text)
  to service_role;

-- Trigger functions are not RPC endpoints. Triggers do not require the caller
-- to have EXECUTE at invocation time; their existing definitions remain intact.
revoke execute on function public.handle_events_updated_at(),
  public.handle_guests_updated_at(), public.handle_project_activity_actor_kind(),
  public.handle_service_requests_updated_at(), public.set_updated_at()
  from public, anon, authenticated;

-- Future postgres-owned objects are opt-in, including non-Data-API privileges
-- left behind by CLI 2.109.1's auto_expose_new_tables=false. Do not change
-- Supabase-managed owners' defaults. PUBLIC EXECUTE is a GLOBAL default and
-- cannot be removed by a schema-local REVOKE (Postgres defaults are additive).
alter default privileges for role postgres in schema public
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
commit;
