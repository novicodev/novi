-- Wompi, step 1 of 4: where a gateway payment is prepared and recorded.
-- Additive. Nothing calls these operations until the application enables Wompi,
-- and no existing payment, order or access changes. Manual payments keep their
-- own operations, receipt and correction rules.

-- Two ways to pay that only a gateway reports. Manual registration still
-- accepts its original five.
alter table public.project_payments drop constraint if exists project_payments_method_check;
alter table public.project_payments add constraint project_payments_method_check
  check (method in ('nequi', 'daviplata', 'bancolombia', 'cash', 'other', 'pse', 'card'));

-- One private payment link per project. Only the hash is stored.
create table public.project_payment_links (
  project_id uuid primary key references public.projects(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  version integer not null default 1 check (version > 0),
  issued_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row each time the client goes to pay. The amount is fixed here, from the
-- order, before the client leaves Novi. The money itself is a project_payments row.
create table public.project_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  link_version integer not null check (link_version > 0),
  provider text not null check (provider in ('wompi')),
  environment text not null check (environment in ('sandbox', 'production')),
  reference text not null unique check (reference ~ '^novi-[a-z0-9]{24,40}$'),
  amount numeric(14, 0) not null check (amount > 0),
  payment_type text not null check (payment_type in ('deposit', 'balance', 'full')),
  status text not null default 'created'
    check (status in ('created', 'pending', 'approved', 'declined', 'voided', 'error', 'review')),
  external_id text check (external_id is null or length(external_id) between 5 and 100),
  payment_id uuid references public.project_payments(id) on delete set null,
  -- Filled only when what the gateway charged is not what Novi asked for.
  reported_amount_in_cents numeric(18, 0),
  reported_currency text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index project_payment_attempts_project_idx on public.project_payment_attempts (project_id, created_at desc);
create index project_payment_attempts_pending_idx on public.project_payment_attempts (updated_at) where status = 'pending';

create trigger trg_project_payment_links_updated_at before update on public.project_payment_links
  for each row execute function public.set_updated_at();
create trigger trg_project_payment_attempts_updated_at before update on public.project_payment_attempts
  for each row execute function public.set_updated_at();

-- Server only: no browser role reads or writes them, not even an administrator's.
alter table public.project_payment_links enable row level security;
alter table public.project_payment_attempts enable row level security;
revoke all on public.project_payment_links, public.project_payment_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.project_payment_links, public.project_payment_attempts to service_role;

-- What the client owes now: first the agreed amount to start, then the balance.
-- The same threshold as onboarding_commercial_ready.
create function public.project_payment_due(p_project_id uuid)
returns table (payable boolean, total numeric, threshold numeric, paid numeric, amount numeric, payment_type text)
language sql stable security invoker set search_path = '' as $$
  with base as (
    select o.total, coalesce(o.deposit_amount, o.total) as threshold,
      coalesce((select sum(pp.amount) from public.project_payments pp
        where pp.project_id = p.id and pp.status = 'confirmed'), 0) as paid,
      o.status <> 'cancelled' and o.currency = 'COP' and o.confirmed_addons is not null
        and o.total is not null and o.total::text not in ('NaN', 'Infinity', '-Infinity') and o.total > 0
        and coalesce(o.deposit_amount, o.total) between 0 and o.total
        and exists (select 1 from public.service_requests r where r.project_id = p.id
          and r.status in ('converted', 'in-production', 'delivered')) as payable
    from public.projects p join public.orders o on o.id = p.order_id where p.id = p_project_id
  )
  select b.payable, b.total, b.threshold, b.paid,
    case when b.paid < b.threshold then b.threshold - b.paid when b.paid < b.total then b.total - b.paid else 0 end,
    case when b.paid < b.threshold and b.threshold < b.total then 'deposit'
      when b.paid = 0 then 'full' else 'balance' end
  from base b
$$;

-- Creates the link, or replaces it. p_expected_version is 0 when there is none.
create function public.issue_payment_link(p_project_id uuid, p_expected_version integer, p_token_hash text, p_actor_user_id uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_version integer;
begin
  if not novi_private.is_commercial_admin(p_actor_user_id) then raise exception 'Admin required'; end if;
  perform 1 from public.orders o join public.projects p on p.order_id = o.id where p.id = p_project_id for update of o;
  if not found then raise exception 'Order not found'; end if;
  if not coalesce((select d.payable from public.project_payment_due(p_project_id) d), false) then raise exception 'Order not payable'; end if;
  select l.version into v_version from public.project_payment_links l where l.project_id = p_project_id for update;
  if coalesce(v_version, 0) is distinct from p_expected_version then raise exception 'Payment link changed'; end if;
  if v_version is null then
    v_version := 1;
    insert into public.project_payment_links (project_id, token_hash, version, issued_by)
      values (p_project_id, p_token_hash, v_version, p_actor_user_id);
  else
    v_version := v_version + 1;
    update public.project_payment_links set token_hash = p_token_hash, version = v_version, issued_by = p_actor_user_id
      where project_id = p_project_id;
  end if;
  insert into public.project_activity (project_id, actor_user_id, actor_kind, event_type, metadata)
    values (p_project_id, p_actor_user_id, 'admin', 'payment_link_issued', jsonb_build_object('version', v_version));
  return v_version;
end; $$;

-- The client is about to pay. The caller sends no amount: it comes back from here.
create function public.start_payment_attempt(p_token_hash text, p_provider text, p_environment text, p_reference text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_project uuid; v_version integer; d record; a public.project_payment_attempts%rowtype;
begin
  select l.project_id into v_project from public.project_payment_links l where l.token_hash = p_token_hash;
  if not found then raise exception 'Payment link not found'; end if;
  perform 1 from public.orders o join public.projects p on p.order_id = o.id where p.id = v_project for update of o;
  -- Read again under the lock: the link may have been replaced meanwhile.
  select l.version into v_version from public.project_payment_links l where l.project_id = v_project and l.token_hash = p_token_hash;
  if not found then raise exception 'Payment link not found'; end if;
  select * into d from public.project_payment_due(v_project);
  if not coalesce(d.payable, false) or coalesce(d.amount, 0) <= 0 then raise exception 'Nothing to pay'; end if;
  -- A bank transfer can take minutes. Do not invite a second payment meanwhile.
  if exists (select 1 from public.project_payment_attempts x where x.project_id = v_project
    and x.status = 'pending' and x.created_at > now() - interval '30 minutes') then raise exception 'Payment in progress'; end if;
  if exists (select 1 from public.project_payment_attempts x where x.project_id = v_project
    and x.link_version = v_version and x.status = 'review') then raise exception 'Payment under review'; end if;
  if (select count(*) from public.project_payment_attempts x where x.project_id = v_project
    and x.created_at > now() - interval '1 hour') >= 20 then raise exception 'Too many payment attempts'; end if;
  insert into public.project_payment_attempts (project_id, link_version, provider, environment, reference, amount, payment_type)
    values (v_project, v_version, p_provider, p_environment, p_reference, d.amount, d.payment_type) returning * into a;
  return jsonb_build_object('project_id', a.project_id, 'reference', a.reference, 'amount', a.amount, 'payment_type', a.payment_type);
end; $$;

-- Records what the gateway says about one transaction. Safe to repeat and to
-- receive out of order: the same transaction never counts twice, and an older
-- notice never undoes a newer one. Outcomes: unknown, unchanged, updated,
-- recorded, voided, review.
create function public.record_gateway_transaction(
  p_provider text, p_environment text, p_reference text, p_external_id text, p_status text,
  p_amount_in_cents numeric, p_currency text, p_method text, p_occurred_at timestamptz
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare a public.project_payment_attempts%rowtype; pay public.project_payments%rowtype; v_payment uuid; v_status text;
begin
  if p_status not in ('PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR') then raise exception 'Invalid transaction status'; end if;
  if p_external_id is null or p_occurred_at is null then raise exception 'Invalid transaction'; end if;
  select * into a from public.project_payment_attempts x
    where x.reference = p_reference and x.provider = p_provider and x.environment = p_environment;
  if not found then return jsonb_build_object('outcome', 'unknown'); end if;
  -- Lock order: order -> attempt -> payment, like every other payment operation.
  perform 1 from public.orders o join public.projects p on p.order_id = o.id where p.id = a.project_id for update of o;
  select * into a from public.project_payment_attempts x where x.id = a.id for update;
  select * into pay from public.project_payments pp
    where pp.source = 'gateway' and pp.provider = p_provider and pp.external_id = p_external_id for update;

  if p_status = 'APPROVED' then
    if pay.id is not null or (a.status = 'voided' and a.external_id = p_external_id) then
      return jsonb_build_object('outcome', 'unchanged', 'project_id', a.project_id);
    end if;
    if p_currency is distinct from 'COP' or p_amount_in_cents is distinct from a.amount * 100 then
      if a.status = 'review' and a.external_id = p_external_id then
        return jsonb_build_object('outcome', 'unchanged', 'project_id', a.project_id);
      end if;
      update public.project_payment_attempts set status = 'review', external_id = p_external_id,
        reported_amount_in_cents = p_amount_in_cents, reported_currency = left(p_currency, 10) where id = a.id;
      insert into public.project_activity (project_id, actor_user_id, actor_kind, event_type, metadata)
        values (a.project_id, null, 'system', 'gateway_payment_review', jsonb_build_object('reference', a.reference,
          'expected_amount', a.amount, 'reported_amount_in_cents', p_amount_in_cents));
      return jsonb_build_object('outcome', 'review', 'project_id', a.project_id);
    end if;
    insert into public.project_payments (project_id, amount, payment_type, method, status, paid_at, reference, source, provider, external_id)
      values (a.project_id, a.amount, a.payment_type, p_method, 'confirmed', p_occurred_at, a.reference, 'gateway', p_provider, p_external_id)
      returning id into v_payment;
    update public.project_payment_attempts set status = 'approved', external_id = p_external_id, payment_id = v_payment where id = a.id;
    insert into public.project_activity (project_id, actor_user_id, actor_kind, event_type, metadata)
      values (a.project_id, null, 'system', 'payment_registered', jsonb_build_object('payment_id', v_payment, 'amount', a.amount,
        'payment_type', a.payment_type, 'method', p_method, 'provider', p_provider));
    return jsonb_build_object('outcome', 'recorded', 'project_id', a.project_id, 'payment_id', v_payment);
  end if;

  if p_status = 'VOIDED' then
    if pay.id is not null then
      if pay.status <> 'confirmed' then return jsonb_build_object('outcome', 'unchanged', 'project_id', a.project_id); end if;
      update public.project_payments set status = 'refunded', revision = revision + 1 where id = pay.id;
      update public.project_payment_attempts set status = 'voided' where id = a.id and external_id = p_external_id;
      insert into public.project_activity (project_id, actor_user_id, actor_kind, event_type, metadata)
        values (a.project_id, null, 'system', 'payment_updated', jsonb_build_object('payment_id', pay.id,
          'changed_fields', array['status'], 'reason', 'Anulado en ' || p_provider));
      return jsonb_build_object('outcome', 'voided', 'project_id', a.project_id);
    end if;
    -- Voided before Novi heard about the approval: remember it so that a late approval does not count.
    if a.status in ('approved', 'voided') then return jsonb_build_object('outcome', 'unchanged', 'project_id', a.project_id); end if;
    update public.project_payment_attempts set status = 'voided', external_id = p_external_id where id = a.id;
    return jsonb_build_object('outcome', 'updated', 'project_id', a.project_id);
  end if;

  v_status := lower(p_status);
  if pay.id is not null or a.status in ('approved', 'voided', 'review')
    or (v_status = 'pending' and a.external_id = p_external_id and a.status in ('declined', 'error'))
    or (a.status = v_status and a.external_id is not distinct from p_external_id) then
    return jsonb_build_object('outcome', 'unchanged', 'project_id', a.project_id);
  end if;
  update public.project_payment_attempts set status = v_status, external_id = p_external_id where id = a.id;
  return jsonb_build_object('outcome', 'updated', 'project_id', a.project_id);
end; $$;

-- A refund made in the gateway's own panel sends no notice, so the operator marks it.
create function public.mark_gateway_payment_refunded(p_project_id uuid, p_payment_id uuid, p_expected_revision integer,
  p_reason text, p_actor_user_id uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare pay public.project_payments%rowtype;
begin
  if not novi_private.is_commercial_admin(p_actor_user_id) then raise exception 'Admin required'; end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 10 and 500 then raise exception 'Invalid reason'; end if;
  perform 1 from public.orders o join public.projects p on p.order_id = o.id where p.id = p_project_id for update of o;
  select * into pay from public.project_payments pp where pp.id = p_payment_id and pp.project_id = p_project_id for update;
  if not found or pay.source <> 'gateway' then raise exception 'Gateway payment not found'; end if;
  if pay.revision is distinct from p_expected_revision or pay.status <> 'confirmed' then raise exception 'Payment changed'; end if;
  update public.project_payments set status = 'refunded', revision = revision + 1 where id = pay.id;
  update public.project_payment_attempts set status = 'voided' where payment_id = pay.id;
  insert into public.project_activity (project_id, actor_user_id, actor_kind, event_type, metadata)
    values (p_project_id, p_actor_user_id, 'admin', 'payment_updated', jsonb_build_object('payment_id', pay.id,
      'changed_fields', array['status'], 'reason', btrim(p_reason)));
  return pay.revision + 1;
end; $$;

revoke all on function public.project_payment_due(uuid),
  public.issue_payment_link(uuid, integer, text, uuid),
  public.start_payment_attempt(text, text, text, text),
  public.record_gateway_transaction(text, text, text, text, text, numeric, text, text, timestamptz),
  public.mark_gateway_payment_refunded(uuid, uuid, integer, text, uuid) from public, anon, authenticated;
grant execute on function public.project_payment_due(uuid),
  public.issue_payment_link(uuid, integer, text, uuid),
  public.start_payment_attempt(text, text, text, text),
  public.record_gateway_transaction(text, text, text, text, text, numeric, text, text, timestamptz),
  public.mark_gateway_payment_refunded(uuid, uuid, integer, text, uuid) to service_role;
notify pgrst, 'reload schema';

-- Rollback, only before a real gateway payment exists:
--   drop function public.mark_gateway_payment_refunded(uuid, uuid, integer, text, uuid),
--     public.record_gateway_transaction(text, text, text, text, text, numeric, text, text, timestamptz),
--     public.start_payment_attempt(text, text, text, text),
--     public.issue_payment_link(uuid, integer, text, uuid), public.project_payment_due(uuid);
--   drop table public.project_payment_attempts, public.project_payment_links;
--   and restore the five-method check, once no payment uses 'pse' or 'card'.
-- With real payments, turn Wompi off in the application instead: the rows are financial history.
