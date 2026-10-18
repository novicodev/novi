-- Contact is an explicit post-request WhatsApp click, never a confirmed message.
-- NULL keeps historical clicks and non-consented interactions ineligible.
alter table public.commercial_analytics_events add column advertising_consent_revision bigint
  check (advertising_consent_revision > 0);
comment on column public.commercial_analytics_events.advertising_consent_revision is
  'For new WhatsApp clicks only: current matching request consent revision at capture. NULL is not eligible for Contact.';

create or replace function public.claim_meta_capi_scoped(p_target text, p_limit integer, p_event_id uuid)
returns table(event_id uuid, lease_id uuid, attempts integer, name text, occurred_at timestamptz,
  payload jsonb, attribution jsonb, user_agent text, request_created_at timestamptz)
language plpgsql security invoker set search_path='' as $$
begin
  if length(p_target) not between 1 and 160 or p_limit not between 1 and 20 then raise exception 'Invalid delivery parameters'; end if;
  insert into public.meta_capi_deliveries(event_id,target)
    select e.id,p_target from public.commercial_analytics_events e
    join public.service_requests r on r.id=e.request_id
    join public.advertising_consents c on c.id=r.advertising_consent_id and c.revision=r.advertising_consent_revision
      and c.state='granted' and c.version=1 and c.expires_at>now()
    where (p_event_id is null or e.id=p_event_id) and (e.name in ('SubmitRequest','OrderConverted') or (e.name='WhatsAppClick'
        and e.advertising_consent_revision=r.advertising_consent_revision
        and e.attribution->>'advertising_consent'='true')) and e.occurred_at>=now()-interval '7 days'
      and r.attribution->>'advertising_consent'='true'
      and (r.attribution ? '_fbc' or r.attribution ? '_fbp' or r.attribution ? 'fbclid')
    on conflict do nothing;
  return query
    with due as (
      select d.event_id from public.meta_capi_deliveries d
      join public.commercial_analytics_events e on e.id=d.event_id
      join public.service_requests r on r.id=e.request_id
      join public.advertising_consents c on c.id=r.advertising_consent_id and c.revision=r.advertising_consent_revision
        and c.state='granted' and c.version=1 and c.expires_at>now()
      where (p_event_id is null or d.event_id=p_event_id) and d.target=p_target and d.status='pending' and d.next_attempt_at<=now()
        and (d.lease_until is null or d.lease_until<now())
        and (e.name<>'WhatsAppClick' or (e.advertising_consent_revision=r.advertising_consent_revision
          and e.attribution->>'advertising_consent'='true'))
      order by d.next_attempt_at,d.event_id for update of d skip locked limit p_limit
    ), claimed as (
      update public.meta_capi_deliveries d set sending_at=null,lease_id=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=d.attempts+1
      from due where d.event_id=due.event_id and d.target=p_target
      returning d.event_id,d.lease_id,d.attempts
    )
    select c.event_id,c.lease_id,c.attempts,e.name,e.occurred_at,e.payload,r.attribution,r.analytics_user_agent,r.created_at
    from claimed c join public.commercial_analytics_events e on e.id=c.event_id
    left join public.service_requests r on r.id=e.request_id;
end; $$;

revoke all on function public.claim_meta_capi_scoped(text,integer,uuid) from public,anon,authenticated;
grant execute on function public.claim_meta_capi_scoped(text,integer,uuid) to service_role;
