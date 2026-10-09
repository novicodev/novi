-- Optional external delivery never executes inside a commercial transaction.
alter table public.service_requests add column analytics_user_agent text
  check (analytics_user_agent is null or length(analytics_user_agent) between 1 and 512);
create table public.meta_capi_deliveries (
  event_id uuid not null references public.commercial_analytics_events(id) on delete cascade,
  target text not null check(length(target) between 1 and 160),
  status text not null default 'pending' check(status in ('pending','sent','failed','skipped')),
  attempts integer not null default 0 check(attempts>=0),
  next_attempt_at timestamptz not null default now(),
  lease_id uuid,
  lease_until timestamptz,
  sent_at timestamptz,
  last_error text check(last_error in ('network','provider','expired','ineligible','invalid')),
  primary key(event_id,target)
);
create index meta_capi_due_idx on public.meta_capi_deliveries(target,next_attempt_at) where status='pending';
alter table public.meta_capi_deliveries enable row level security;
revoke all on public.meta_capi_deliveries from public,anon,authenticated;
grant select,insert,update,delete on public.meta_capi_deliveries to service_role;

create function public.claim_meta_capi(p_target text, p_limit integer default 20)
returns table(event_id uuid, lease_id uuid, attempts integer, name text, occurred_at timestamptz,
  payload jsonb, attribution jsonb, user_agent text, request_created_at timestamptz)
language plpgsql security invoker set search_path='' as $$
begin
  if length(p_target) not between 1 and 160 or p_limit not between 1 and 20 then raise exception 'Invalid delivery parameters'; end if;
  insert into public.meta_capi_deliveries(event_id,target)
    select e.id,p_target from public.commercial_analytics_events e
    join public.service_requests r on r.id=e.request_id
    where e.name in ('SubmitRequest','OrderConverted') and e.occurred_at>=now()-interval '7 days'
      and r.attribution->>'advertising_consent'='true'
      and (r.attribution ? '_fbc' or r.attribution ? '_fbp' or r.attribution ? 'fbclid')
    on conflict do nothing;
  return query
    with due as (
      select d.event_id from public.meta_capi_deliveries d
      where d.target=p_target and d.status='pending' and d.next_attempt_at<=now()
        and (d.lease_until is null or d.lease_until<now())
      order by d.next_attempt_at,d.event_id for update skip locked limit p_limit
    ), claimed as (
      update public.meta_capi_deliveries d set lease_id=gen_random_uuid(),lease_until=now()+interval '5 minutes',attempts=d.attempts+1
      from due where d.event_id=due.event_id and d.target=p_target
      returning d.event_id,d.lease_id,d.attempts
    )
    select c.event_id,c.lease_id,c.attempts,e.name,e.occurred_at,e.payload,r.attribution,r.analytics_user_agent,r.created_at
    from claimed c join public.commercial_analytics_events e on e.id=c.event_id
    left join public.service_requests r on r.id=e.request_id;
end; $$;
revoke all on function public.claim_meta_capi(text,integer) from public,anon,authenticated;
grant execute on function public.claim_meta_capi(text,integer) to service_role;

-- First browser metadata is immutable; retention/revocation can clear it.
create function public.preserve_analytics_user_agent() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.analytics_user_agent is not null then new.analytics_user_agent:=old.analytics_user_agent; end if;
  return new;
end; $$;
revoke all on function public.preserve_analytics_user_agent() from public,anon,authenticated;
create trigger preserve_request_analytics_user_agent before update on public.service_requests
 for each row execute function public.preserve_analytics_user_agent();
create or replace function public.expire_commercial_attribution() returns void
language plpgsql security invoker set search_path='' as $$
begin
  update public.service_requests set attribution=null,analytics_user_agent=null where created_at<now()-interval '180 days'
    and (attribution is not null or analytics_user_agent is not null);
  update public.commercial_analytics_events set attribution=null where attribution is not null and occurred_at<now()-interval '180 days';
  delete from public.commercial_analytics_events where name in ('ViewCatalog','ViewDesign','StartConfiguration','AddonSelected','WhatsAppClick')
    and occurred_at<now()-interval '180 days';
  delete from public.meta_capi_deliveries d using public.commercial_analytics_events e
    where e.id=d.event_id and e.occurred_at<now()-interval '180 days';
end; $$;

create or replace function public.preserve_analytics_order_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if (to_jsonb(new)-'analytics_conversion'-'attribution'-'analytics_lead_id'-'analytics_user_agent'-'updated_at')=(to_jsonb(old)-'analytics_conversion'-'attribution'-'analytics_lead_id'-'analytics_user_agent'-'updated_at') then
    new.updated_at:=old.updated_at;
  end if;
  return new;
end; $$;
