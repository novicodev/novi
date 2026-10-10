-- Server-owned preferences. UUID is an HttpOnly capability, never sent to Meta.
create table public.advertising_consents (
  id uuid primary key,
  state text not null check (state in ('granted','denied')),
  version integer not null check (version > 0),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '180 days'
);
alter table public.advertising_consents enable row level security;
revoke all on public.advertising_consents from public,anon,authenticated;
grant select,insert,update on public.advertising_consents to service_role;
alter table public.service_requests
  add column advertising_consent_id uuid references public.advertising_consents(id),
  add column advertising_consent_revision bigint;
create index service_requests_advertising_consent_idx on public.service_requests(advertising_consent_id)
  where advertising_consent_id is not null;
alter table public.meta_capi_deliveries add column sending_at timestamptz;
grant update(attribution) on public.commercial_analytics_events to service_role;

create function public.set_advertising_consent(p_id uuid,p_state text,p_version integer)
returns void language plpgsql security invoker set search_path='' as $$
begin
  if p_state not in ('granted','denied') or p_version<>1 then raise exception 'Invalid consent'; end if;
  insert into public.advertising_consents(id,state,version) values(p_id,p_state,p_version)
  on conflict(id) do update set state=excluded.state,version=excluded.version,
    revision=public.advertising_consents.revision+1,updated_at=now(),expires_at=now()+interval '180 days';
  -- Every change retires previous authorization, including grant -> grant.
  -- Already dispatched attempts may finish, but cannot become retryable.
  update public.meta_capi_deliveries d set status='skipped',last_error='ineligible',
      lease_id=case when d.sending_at is null then null else d.lease_id end,
      lease_until=case when d.sending_at is null then null else d.lease_until end
    from public.commercial_analytics_events e,public.service_requests r
    where d.event_id=e.id and e.request_id=r.id and r.advertising_consent_id=p_id
      and d.status='pending';
  if p_state='denied' then
    update public.service_requests set attribution=null,analytics_user_agent=null where advertising_consent_id=p_id;
    update public.commercial_analytics_events e set attribution=null
      from public.service_requests r where e.request_id=r.id and r.advertising_consent_id=p_id;
  end if;
end; $$;
revoke all on function public.set_advertising_consent(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.set_advertising_consent(uuid,text,integer) to service_role;

-- Serialize insertion against preference updates; never trust client advertising claims.
create function public.guard_request_advertising_consent() returns trigger
language plpgsql security invoker set search_path='' as $$
declare c public.advertising_consents;
begin
  if tg_op='UPDATE' then
    new.advertising_consent_id:=old.advertising_consent_id;
    new.advertising_consent_revision:=old.advertising_consent_revision;
    return new;
  end if;
  select * into c from public.advertising_consents where id=new.advertising_consent_id for share;
  if c.id is null or c.state<>'granted' or c.version<>1 or c.expires_at<=now()
    or c.revision is distinct from new.advertising_consent_revision then
    new.attribution:=new.attribution-'fbclid'-'_fbc'-'_fbp'-'advertising_consent';
    new.analytics_user_agent:=null;
    new.advertising_consent_id:=null;
    new.advertising_consent_revision:=null;
  end if;
  return new;
end; $$;
revoke all on function public.guard_request_advertising_consent() from public,anon,authenticated;
create trigger guard_request_advertising_consent before insert or update on public.service_requests
  for each row execute function public.guard_request_advertising_consent();

-- A lease alone is not permission to send. Lock preferences BEFORE delivery rows,
-- consistently with set_advertising_consent, and authorize each individual attempt.
create function public.begin_meta_capi_send(p_event_id uuid,p_target text,p_lease_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare c public.advertising_consents; rev bigint; cid uuid; allowed boolean;
begin
  select r.advertising_consent_id,r.advertising_consent_revision into cid,rev
    from public.service_requests r join public.commercial_analytics_events e on e.request_id=r.id where e.id=p_event_id;
  select * into c from public.advertising_consents where id=cid for update;
  allowed:=coalesce(c.state='granted' and c.version=1 and c.revision=rev and c.expires_at>now(),false);
  update public.meta_capi_deliveries set sending_at=case when allowed then now() else null end,
    status=case when allowed then 'pending' else 'skipped' end,
    last_error=case when allowed then null else 'ineligible' end
    where event_id=p_event_id and target=p_target and lease_id=p_lease_id
      and status='pending' and lease_until>now() and sending_at is null;
  return allowed and found;
end; $$;
revoke all on function public.begin_meta_capi_send(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.begin_meta_capi_send(uuid,text,uuid) to service_role;

create function public.finish_meta_capi_send(p_event_id uuid,p_target text,p_lease_id uuid,p_status text,p_reason text,p_delay integer)
returns text language plpgsql security invoker set search_path='' as $$
declare c public.advertising_consents; rev bigint; cid uuid; final_status text;
begin
  if p_status not in ('sent','pending','failed','skipped') or p_delay not between 0 and 3600 then raise exception 'Invalid outcome'; end if;
  select r.advertising_consent_id,r.advertising_consent_revision into cid,rev
    from public.service_requests r join public.commercial_analytics_events e on e.request_id=r.id where e.id=p_event_id;
  select * into c from public.advertising_consents where id=cid for update;
  final_status:=p_status;
  if p_status<>'sent' and not coalesce(c.state='granted' and c.version=1 and c.revision=rev and c.expires_at>now(),false) then
    final_status:='skipped';
  end if;
  update public.meta_capi_deliveries set status=final_status,
    last_error=case when final_status='skipped' then 'ineligible' else p_reason end,
    lease_id=null,lease_until=null,sending_at=null,
    next_attempt_at=now()+make_interval(secs=>p_delay),sent_at=case when final_status='sent' then now() else null end
    where event_id=p_event_id and target=p_target and lease_id=p_lease_id;
  return case when found then final_status else null end;
end; $$;
revoke all on function public.finish_meta_capi_send(uuid,text,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.finish_meta_capi_send(uuid,text,uuid,text,text,integer) to service_role;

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
    where (p_event_id is null or e.id=p_event_id) and e.name in ('SubmitRequest','OrderConverted') and e.occurred_at>=now()-interval '7 days'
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

create or replace function public.preserve_analytics_order_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if (to_jsonb(new)-'analytics_conversion'-'attribution'-'analytics_lead_id'-'analytics_user_agent'-'advertising_consent_id'-'advertising_consent_revision'-'updated_at')=(to_jsonb(old)-'analytics_conversion'-'attribution'-'analytics_lead_id'-'analytics_user_agent'-'advertising_consent_id'-'advertising_consent_revision'-'updated_at') then
    new.updated_at:=old.updated_at;
  end if;
  return new;
end; $$;
