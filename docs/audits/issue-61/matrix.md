# Local ACL matrix, 2026-11-12

Each cell: `anon / authenticated / service_role / PUBLIC` table-level ACL. PostgreSQL codes: `r` SELECT, `a` INSERT, `w` UPDATE, `d` DELETE, `D` TRUNCATE, `x` REFERENCES, `t` TRIGGER, `m` MAINTAIN. Column grants are listed below; table ACLs alone do not describe access. Admin shares authenticated grants and differs through existing RLS.

| Object | Main, true | Main, false | After, false |
|---|---|---|---|
| advertising_consents | `-/-/arwdDxtm/-` | `-/-/arwDxtm/-` | `-/-/arwDxtm/-` |
| client_onboarding_submissions | `-/-/arwdDxtm/-` | `-/-/Dxtm/-` | `-/-/arwdDxtm/-` |
| commercial_analytics_events | `-/-/ard/-` | `-/-/ard/-` | `-/-/ard/-` |
| customers | `-/arwdDxtm/arwdDxtm/-` | `-/arwdDxtm/Dxtm/-` | `-/arwd/arwdDxtm/-` |
| events | `awdDxtm/arwdDxtm/arwdDxtm/-` | `Dxtm/Dxtm/Dxtm/-` | `-/arwd/arwdDxtm/-` |
| guests | `-/ard/arwdDxtm/-` | `-/ard/Dxtm/-` | `-/ard/arwdDxtm/-` |
| meta_capi_deliveries | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` |
| orders | `-/arwdDxtm/arwdDxtm/-` | `-/arwdDxtm/Dxtm/-` | `-/arwd/arwdDxtm/-` |
| organizer_accounts | `-/r/arwdDxtm/-` | `-/r/Dxtm/-` | `-/r/arwdDxtm/-` |
| package_templates | `r/arwd/arwdDxtm/-` | `r/arwd/Dxtm/-` | `r/arwd/arwdDxtm/-` |
| packages | `r/arwd/arwdDxtm/-` | `r/arwd/Dxtm/-` | `r/arwd/arwdDxtm/-` |
| project_activity | `-/ar/arwdDxtm/-` | `-/ar/aDxtm/-` | `-/ar/arwdDxtm/-` |
| project_asset_operations | `-/-/arwdDxtm/-` | `-/-/arwDxtm/-` | `-/-/arwDxtm/-` |
| project_assets | `-/arwdDxtm/arwdDxtm/-` | `-/arwdDxtm/arwdDxtm/-` | `-/arwd/arwdDxtm/-` |
| project_briefs | `-/arwdDxtm/arwdDxtm/-` | `-/arwdDxtm/Dxtm/-` | `-/arwd/arwdDxtm/-` |
| project_entitlement_grants | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` |
| project_invitation_implementations | `-/arwdDxtm/arwdDxtm/-` | `-/arwdDxtm/Dxtm/-` | `-/arwd/arwdDxtm/-` |
| project_onboarding_access | `-/rw/arwdDxtm/-` | `-/rw/Dxtm/-` | `-/rw/arwdDxtm/-` |
| project_payments | `-/arw/arwdDxtm/-` | `-/arw/arDxtm/-` | `-/arw/arwdDxtm/-` |
| project_tasks | `-/arwdDxtm/arwdDxtm/-` | `-/arwdDxtm/Dxtm/-` | `-/arwd/arwdDxtm/-` |
| projects | `-/arwdDxtm/arwdDxtm/-` | `-/arwdDxtm/Dxtm/-` | `-/arwd/arwdDxtm/-` |
| published_invitations | `arwdDxtm/arwdDxtm/arwdDxtm/-` | `rDxtm/rDxtm/Dxtm/-` | `r/r/rDxtm/-` |
| request_intake_assets | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` |
| request_intakes | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` | `-/-/arwdDxtm/-` |
| service_request_rate_limits | `-/-/arwdDxtm/-` | `-/-/Dxtm/-` | `-/-/arwdDxtm/-` |
| service_requests | `Dxtm/rwDxtm/arwdDxtm/-` | `Dxtm/rwDxtm/Dxtm/-` | `-/rw/arwdDxtm/-` |
| susana_songs | `ar/ar/arwdDxtm/-` | `ar/ar/Dxtm/-` | `ar/ar/arwdDxtm/-` |
| templates | `r/arwd/arwdDxtm/-` | `r/arwd/Dxtm/-` | `r/arwd/arwdDxtm/-` |

All 27 tables have RLS enabled. The one view is security_invoker=true. No existing sequences or materialized views were found in either exposed schema. PUBLIC has no relation or column grants. Both exposed schemas grant USAGE to the API roles; public also grants USAGE to PUBLIC.

Column grants unchanged: anon events SELECT on id, slug, name, template, type, status, published_config, published_at, updated_at, created_at, project_id, published_runtime; anon projects SELECT on id, slug, status, template_id, project_mode. authenticated guests UPDATE is column-scoped to name, email, phone, status, cupos, treatment (no table UPDATE). authenticated also has SELECT(project_mode); its table grants supersede this. No anonymous draft_config, runtime_draft or form_answers privilege. service_role retains its historical explicit service_requests INSERT columns and analytics attribution UPDATE column; table grants in the matrix supersede the service_requests column grants.

Function EXECUTE matrix (bits in anon/authenticated/service_role/PUBLIC order; 1=yes). Grouped by exact before/after privileges; signatures cover every exposed function. Trigger EXECUTE differences for service_role are intentionally retained: PostgreSQL checks trigger EXECUTE at CREATE TRIGGER, not each invocation.

| Main true | Main false | After false | Signatures |
|---|---|---|---|
| `0000` | `0000` | `0000` | `create_client_project(uuid,text,text,text,uuid,uuid,jsonb,text,integer,jsonb,text[],text,text)`; `create_direct_project(uuid,uuid,uuid,uuid,text,text,text,text,integer,jsonb,jsonb,uuid,text,text)`; `begin_request_intake(text,text)`; `claim_request_intake_asset_delete(text,uuid)`; `create_project_draft(text,text,text,uuid,uuid,text,text,date,time without time zone,text,jsonb,jsonb)`; `convert_service_request_to_project(uuid,uuid,uuid,text,text,uuid,text)`; `create_project_with_brief(uuid,uuid,uuid,uuid,text,text,text,text,integer,jsonb,jsonb,uuid,text)`; `convert_catalog_request_to_project(uuid,uuid,text,text,uuid,text,jsonb)`; `save_request_intake(text,integer,jsonb,text,boolean)`; `reserve_request_intake_asset(text,uuid,text,text,integer,text)`; `confirm_request_intake(uuid,uuid,text,uuid,jsonb,integer,jsonb,numeric)`; `save_request_intent(text,integer,uuid,text[])`; `claim_expired_request_intakes(uuid)`; `issue_catalog_onboarding_access(uuid,text,text,uuid)` |
| `0010` | `0000` | `0000` | `invalidate_project_runtime_draft()`; `invalidate_package_runtime_drafts()`; `check_event_template_owner()`; `keep_catalog_selection()`; `transfer_catalog_selection()`; `guard_request_intake_conversion()`; `guard_onboarding_payment()`; `invalidate_event_runtime_draft()`; `lock_payment_commercial_owner()`; `guard_commercial_assets()`; `keep_activated_addon_scope()`; `guard_guest_entitlement()`; `guard_organizer_entitlement()`; `audit_onboarding_exception()`; `guard_preexisting_access_marker()`; `keep_order_commercial_snapshot()`; `preserve_service_request_commercial_snapshot()`; `capture_analytics_evidence()`; `deliver_commercial_analytics()`; `preserve_analytics_order_revision()`; `preserve_analytics_user_agent()`; `invalidate_production_settings_runtime()`; `keep_release_visual_defaults()`; `invalidate_commercial_runtime()`; `guard_request_advertising_consent()`; `advance_runtime_revision()`; `guard_project_production_settings()`; `invalidate_project_brief_runtime_draft()`; `invalidate_project_asset_runtime_draft()`; `guard_commercial_delivery_sources()` |
| `0010` | `0010` | `0010` | `activate_paid_onboarding(uuid,timestamp with time zone,text,uuid,text)`; `consume_service_request_rate_limit(text,integer,integer)`; `complete_project_onboarding(uuid,integer)`; `save_project_onboarding_checkpoint(uuid,integer,text,uuid,jsonb,jsonb)`; `set_project_agreed_total(uuid,numeric,uuid)`; `save_project_onboarding_checkpoint_v2(uuid,integer,text,uuid,jsonb,jsonb,text,integer)`; `update_manual_project_payment(uuid,uuid,integer,numeric,text,text,text,timestamp with time zone,text,text,text,uuid,text,text,text,bigint)`; `register_manual_project_payment(uuid,uuid,text,text,text,text,bigint,numeric,text,text,timestamp with time zone,text,text,uuid)`; `revoke_request_intake(uuid,uuid)`; `onboarding_commercial_ready(uuid)`; `set_internal_project_grant(uuid,text,boolean,text,uuid)`; `reconcile_commercial_analytics(uuid,uuid)`; `expire_commercial_attribution()`; `claim_meta_capi(text,integer)`; `finish_project_asset_delete(uuid,uuid)`; `begin_meta_capi_send(uuid,text,uuid)`; `claim_meta_capi_event(text,uuid)`; `set_advertising_consent(uuid,text,integer)`; `finish_meta_capi_send(uuid,text,uuid,text,text,integer)`; `claim_meta_capi_scoped(text,integer,uuid)`; `confirm_base_invitation_request(uuid,text,text,numeric,numeric,text[],timestamp with time zone,uuid,integer,jsonb,jsonb,text)`; `save_project_production_settings(uuid,uuid,integer,jsonb)`; `reserve_project_asset_upload(uuid,uuid,jsonb,text,integer)`; `finalize_project_asset_upload(uuid,uuid)`; `begin_project_asset_delete(uuid,uuid)` |
| `0110` | `0110` | `0110` | `guest_management_allowed(text)`; `transition_project_status(uuid,text,text,uuid)`; `mutate_project_task(uuid,text,uuid,jsonb,uuid)`; `private_guest_management_allowed(text)` |
| `1010` | `1000` | `1010` | `get_guest_rsvp(text)` |
| `1110` | `1100` | `1110` | `submit_guest_rsvp(text,text,text)`; `get_guest_rsvp_state(text,text)` |
| `1111` | `1111` | `0000` | `handle_events_updated_at()`; `handle_service_requests_updated_at()`; `handle_guests_updated_at()`; `set_updated_at()`; `handle_project_activity_actor_kind()` |
| `1111` | `1111` | `1111` | `graphql_public.graphql(text,text,jsonb,jsonb)` |

Defaults (postgres owner; roles anon/authenticated/service_role):

| Object/default | Main true | Main false | After false |
|---|---|---|---|
| public tables | arwdDxtm each | Dxtm each | none |
| public sequences | rwU each | w each | none |
| public functions, direct API roles | X each | none | none |
| global functions, PUBLIC | implicit X | implicit X | explicitly revoked |

supabase_admin public and graphql_public defaults remain rwU on sequences, arwdDxtm on relations, X on functions for the API roles and postgres. These managed-owner defaults do not grant privileges to postgres-created application objects. After applying the migration to main true, application Data API permissions match the after-false column; service_role retains its prior maintenance ACLs and direct trigger EXECUTE as documented. PUBLIC retains EXECUTE on the managed graphql_public.graphql function in both cases.
