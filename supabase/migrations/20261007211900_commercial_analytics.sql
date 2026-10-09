-- #236: operational evidence is persisted with its canonical owner. The optional
-- sink runs in a subtransaction; failure cannot roll back a commercial operation.
alter table public.service_requests add column attribution jsonb,
  add column analytics_lead_id uuid not null default gen_random_uuid();
alter table public.project_payments add column analytics_confirmation jsonb;
alter table public.orders add column analytics_conversion jsonb;

create table public.commercial_analytics_events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name in ('ViewCatalog','ViewDesign','StartConfiguration','AddonSelected','SubmitRequest','WhatsAppClick','PaymentConfirmed','OrderConverted')),
  dedupe_key text not null unique,
  occurred_at timestamptz not null default now(),
  request_id uuid references public.service_requests(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  payment_id uuid references public.project_payments(id) on delete set null,
  payload jsonb not null check (jsonb_typeof(payload)='object'),
  attribution jsonb
);
create index commercial_analytics_request_idx on public.commercial_analytics_events(request_id);
create index commercial_analytics_order_idx on public.commercial_analytics_events(order_id);
create index commercial_analytics_payment_idx on public.commercial_analytics_events(payment_id);
create index commercial_analytics_time_idx on public.commercial_analytics_events(occurred_at);
alter table public.commercial_analytics_events enable row level security;
revoke all on public.commercial_analytics_events from public,anon,authenticated,service_role;
grant select,insert,delete on public.commercial_analytics_events to service_role;

create function public.capture_analytics_evidence() returns trigger
language plpgsql security invoker set search_path='' as $$
declare paid numeric; threshold numeric; req uuid; quoted numeric;
begin
  if tg_table_name='service_requests' then
    -- Clear-only retention is permitted; retries can never replace attribution.
    if tg_op='UPDATE' then
      if new.attribution is not null then new.attribution:=old.attribution; end if;
      new.analytics_lead_id:=old.analytics_lead_id;
    end if;
  elsif tg_table_name='project_payments' then
    if tg_op='UPDATE' then new.analytics_confirmation:=old.analytics_confirmation;
    else new.analytics_confirmation:=null; end if;
    if new.analytics_confirmation is null and new.status='confirmed' and (tg_op='INSERT' or old.status<>'confirmed') then
      new.analytics_confirmation:=jsonb_build_object('event_id',gen_random_uuid(),'payment_amount',new.amount,'occurred_at',now());
    end if;
  else
    if tg_op='UPDATE' then new.analytics_conversion:=old.analytics_conversion;
    else new.analytics_conversion:=null; end if;
    if new.analytics_conversion is null and new.status<>'cancelled' and new.confirmed_addons is not null
      and new.total is not null and new.total>=0 and new.total::text not in ('NaN','Infinity','-Infinity') then
      threshold:=coalesce(new.deposit_amount,new.total);
      select coalesce(sum(pp.amount),0) into paid from public.project_payments pp
        join public.projects p on p.id=pp.project_id where p.order_id=new.id and pp.status='confirmed';
      if threshold>=0 and threshold<=new.total and paid>0 and paid>=threshold then
        select r.id,(r.commercial_snapshot->>'total')::numeric into req,quoted
          from public.service_requests r join public.projects p on p.id=r.project_id
          where p.order_id=new.id order by r.created_at,r.id limit 1;
        new.analytics_conversion:=jsonb_build_object('event_id',gen_random_uuid(),'criterion','agreed-payment-v1','threshold',threshold,
          'order_total',new.total,'quoted_total',quoted,'amount_paid',paid,'conversion_value',paid,
          'currency','COP','occurred_at',now(),'request_id',req);
      end if;
    end if;
  end if;
  return new;
end; $$;
revoke all on function public.capture_analytics_evidence() from public,anon,authenticated;
create trigger capture_request_attribution before update on public.service_requests
  for each row execute function public.capture_analytics_evidence();
create trigger capture_payment_confirmation before insert or update on public.project_payments
  for each row execute function public.capture_analytics_evidence();
create trigger capture_order_conversion before insert or update on public.orders
  for each row execute function public.capture_analytics_evidence();

create function public.reconcile_commercial_analytics(p_order_id uuid default null, p_request_id uuid default null) returns void
language plpgsql security invoker set search_path='' as $$
begin
  insert into public.commercial_analytics_events(id,name,dedupe_key,occurred_at,request_id,payload,attribution)
    select r.analytics_lead_id,'SubmitRequest','request:'||r.id,r.created_at,r.id,
      jsonb_build_object('quoted_total',(r.commercial_snapshot->>'total')::numeric,'currency','COP'),r.attribution
    from public.service_requests r where (p_request_id is null or r.id=p_request_id)
      and (p_order_id is null or exists(select 1 from public.projects p where p.id=r.project_id and p.order_id=p_order_id))
    on conflict(dedupe_key) do nothing;
  insert into public.commercial_analytics_events(id,name,dedupe_key,occurred_at,order_id,payment_id,payload)
    select (pp.analytics_confirmation->>'event_id')::uuid,'PaymentConfirmed','payment:'||pp.id,(pp.analytics_confirmation->>'occurred_at')::timestamptz,
      p.order_id,pp.id,pp.analytics_confirmation-'occurred_at'-'event_id'||jsonb_build_object('currency','COP')
    from public.project_payments pp join public.projects p on p.id=pp.project_id
    where pp.analytics_confirmation is not null and (p_order_id is null or p.order_id=p_order_id) and p_request_id is null
    on conflict(dedupe_key) do nothing;
  insert into public.commercial_analytics_events(id,name,dedupe_key,occurred_at,request_id,order_id,payload)
    select (o.analytics_conversion->>'event_id')::uuid,'OrderConverted','order:'||o.id,(o.analytics_conversion->>'occurred_at')::timestamptz,
      (o.analytics_conversion->>'request_id')::uuid,o.id,o.analytics_conversion-'occurred_at'-'request_id'-'event_id'
    from public.orders o where o.analytics_conversion is not null and (p_order_id is null or o.id=p_order_id) and p_request_id is null
    on conflict(dedupe_key) do nothing;
end; $$;
revoke all on function public.reconcile_commercial_analytics(uuid,uuid) from public,anon,authenticated;
grant execute on function public.reconcile_commercial_analytics(uuid,uuid) to service_role;

create function public.deliver_commercial_analytics() returns trigger
language plpgsql security invoker set search_path='' as $$
declare oid uuid; previous_lock_timeout text;
begin
  if tg_table_name='project_payments' then
    select p.order_id into oid from public.projects p where p.id=new.project_id;
    -- The existing before-payment trigger locks this order, serializing concurrent payments.
    update public.orders set analytics_conversion=analytics_conversion where id=oid;
  elsif tg_table_name='orders' then oid:=new.id;
  end if;
  begin
    previous_lock_timeout:=current_setting('lock_timeout');
    perform set_config('lock_timeout','100ms',true);
    if tg_table_name='service_requests' then
      perform public.reconcile_commercial_analytics(null,new.id);
    else perform public.reconcile_commercial_analytics(oid,null); end if;
    perform set_config('lock_timeout',previous_lock_timeout,true);
  exception when query_canceled then
    raise warning 'Commercial analytics delivery unavailable';
  when others then
    -- Canonical evidence remains recoverable. Do not log payloads or PII.
    raise warning 'Commercial analytics delivery unavailable';
  end;
  return new;
end; $$;
revoke all on function public.deliver_commercial_analytics() from public,anon,authenticated;
create trigger deliver_request_analytics after insert on public.service_requests
  for each row execute function public.deliver_commercial_analytics();
create trigger deliver_payment_analytics after insert or update on public.project_payments
  for each row execute function public.deliver_commercial_analytics();
create trigger deliver_order_analytics after insert or update on public.orders
  for each row execute function public.deliver_commercial_analytics();
-- No historical backfill: first confirmations/conversions are observed from deployment onward.

-- Analytics must not invalidate the commercial revision used by activation.
create function public.preserve_analytics_order_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if (to_jsonb(new)-'analytics_conversion'-'attribution'-'analytics_lead_id'-'updated_at')=(to_jsonb(old)-'analytics_conversion'-'attribution'-'analytics_lead_id'-'updated_at') then
    new.updated_at:=old.updated_at;
  end if;
  return new;
end; $$;
revoke all on function public.preserve_analytics_order_revision() from public,anon,authenticated;
create trigger z_preserve_analytics_order_revision before update on public.orders
  for each row execute function public.preserve_analytics_order_revision();

create trigger z_preserve_request_analytics_revision before update on public.service_requests
  for each row execute function public.preserve_analytics_order_revision();

-- The single sink also rejects extra payload fields when called outside the HTTP boundary.
alter table public.commercial_analytics_events add constraint commercial_analytics_payload_allowlist check (
  case name
    when 'ViewCatalog' then payload='{}'::jsonb
    when 'ViewDesign' then payload-array['designId']='{}'::jsonb and jsonb_typeof(payload->'designId')='string'
    when 'StartConfiguration' then payload-array['designId']='{}'::jsonb and jsonb_typeof(payload->'designId')='string'
    when 'AddonSelected' then payload-array['designId','addonId','selected']='{}'::jsonb
      and jsonb_typeof(payload->'designId')='string' and jsonb_typeof(payload->'addonId')='string' and jsonb_typeof(payload->'selected')='boolean'
    when 'WhatsAppClick' then payload='{}'::jsonb
    when 'SubmitRequest' then payload-array['quoted_total','currency']='{}'::jsonb and payload->>'currency'='COP'
      and jsonb_typeof(payload->'quoted_total') in ('number','null')
    when 'PaymentConfirmed' then payload-array['payment_amount','currency']='{}'::jsonb and payload->>'currency'='COP'
      and jsonb_typeof(payload->'payment_amount')='number' and (payload->>'payment_amount')::numeric>0
    when 'OrderConverted' then payload-array['criterion','threshold','order_total','quoted_total','amount_paid','conversion_value','currency']='{}'::jsonb
      and payload->>'criterion'='agreed-payment-v1' and payload->>'currency'='COP'
      and jsonb_typeof(payload->'order_total')='number' and jsonb_typeof(payload->'quoted_total') in ('number','null')
      and (payload->>'threshold')::numeric>=0 and (payload->>'order_total')::numeric>=(payload->>'threshold')::numeric
      and (payload->>'conversion_value')::numeric>0
      and payload->'conversion_value'=payload->'amount_paid'
      and (payload->>'amount_paid')::numeric>=(payload->>'threshold')::numeric
    else false
  end is true
);

-- Operational retention: interaction occurrences and campaign IDs expire at 180 days.
-- Conversion/payment evidence follows the financial owner's retention, never an ad platform.
grant update(attribution) on public.commercial_analytics_events to service_role;
create function public.expire_commercial_attribution() returns void
language plpgsql security invoker set search_path='' as $$
begin
  update public.service_requests set attribution=null where attribution is not null and created_at<now()-interval '180 days';
  update public.commercial_analytics_events set attribution=null where attribution is not null and occurred_at<now()-interval '180 days';
  delete from public.commercial_analytics_events where name in ('ViewCatalog','ViewDesign','StartConfiguration','AddonSelected','WhatsAppClick')
    and occurred_at<now()-interval '180 days';
end; $$;
revoke all on function public.expire_commercial_attribution() from public,anon,authenticated;
grant execute on function public.expire_commercial_attribution() to service_role;
