-- Wompi, step 4 of 4: a confirmed Wompi payment that covers the agreed amount
-- opens the client's private form. Manual payments, exceptions and legacy
-- access keep the administrator's own activation (ADR 0024).

-- Reuses activate_paid_onboarding, so the threshold, extras, grants and order
-- status have one owner. The actor is the administrator who issued the link;
-- if they are no longer one, activation stays manual.
create function public.open_onboarding_after_gateway_payment(p_project_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_revision timestamptz; l public.project_payment_links%rowtype; r jsonb;
begin
  select o.updated_at into v_revision from public.orders o join public.projects p on p.order_id = o.id
    where p.id = p_project_id for update of o;
  if not found then return jsonb_build_object('opened', false, 'reason', 'no_order'); end if;
  if exists (select 1 from public.project_onboarding_access a where a.project_id = p_project_id) then
    return jsonb_build_object('opened', false, 'reason', 'exists'); end if;
  select * into l from public.project_payment_links x where x.project_id = p_project_id;
  if not found or not exists (select 1 from public.project_payments pp where pp.project_id = p_project_id
    and pp.source = 'gateway' and pp.provider = 'wompi' and pp.status = 'confirmed') then
    return jsonb_build_object('opened', false, 'reason', 'no_gateway_payment'); end if;
  if not public.onboarding_commercial_ready(p_project_id) then
    return jsonb_build_object('opened', false, 'reason', 'not_ready'); end if;
  if not novi_private.is_commercial_admin(l.issued_by) then
    return jsonb_build_object('opened', false, 'reason', 'issuer'); end if;
  r := public.activate_paid_onboarding(p_project_id, v_revision, l.token_hash, l.issued_by, null);
  if coalesce((r->>'existing')::boolean, false) then return jsonb_build_object('opened', false, 'reason', 'exists'); end if;
  insert into public.project_activity (project_id, actor_user_id, actor_kind, event_type, metadata)
    values (p_project_id, null, 'system', 'onboarding_opened_by_payment', jsonb_build_object('provider', 'wompi', 'link_version', l.version));
  return jsonb_build_object('opened', true);
end; $$;
revoke all on function public.open_onboarding_after_gateway_payment(uuid) from public, anon, authenticated;
grant execute on function public.open_onboarding_after_gateway_payment(uuid) to service_role;
notify pgrst, 'reload schema';

-- Rollback: drop function public.open_onboarding_after_gateway_payment(uuid);
-- Access already opened stays valid, as if the administrator had enabled it.
