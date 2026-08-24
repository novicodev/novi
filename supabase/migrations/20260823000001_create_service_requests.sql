-- Public intake is deliberately separate from invitation production data.
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique check (public_ref ~ '^sol-[a-f0-9]{12}$'),
  idempotency_hash text not null unique check (char_length(idempotency_hash) = 64),
  status text not null default 'new'
    check (status in ('new', 'contacted', 'qualified', 'in-production', 'delivered', 'rejected')),
  contact_name text not null check (char_length(contact_name) between 2 and 100),
  contact_channel text not null check (contact_channel in ('whatsapp', 'email')),
  contact_value text not null check (char_length(contact_value) between 3 and 160),
  event_type text not null check (event_type in ('boda', 'xv', 'cumpleanos', 'otro')),
  event_date date,
  message text check (message is null or char_length(message) <= 500),
  consent_at timestamptz not null,
  source text not null default 'landing' check (char_length(source) between 1 and 50),
  internal_notes text,
  event_id uuid references public.events(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_service_requests_status on public.service_requests (status);
create index if not exists idx_service_requests_created_at on public.service_requests (created_at desc);

create or replace function public.handle_service_requests_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_service_requests_updated_at on public.service_requests;
create trigger trg_service_requests_updated_at
before update on public.service_requests
for each row execute function public.handle_service_requests_updated_at();

alter table public.service_requests enable row level security;
revoke select, update, delete on public.service_requests from anon, authenticated;
revoke insert on public.service_requests from anon, authenticated;
grant insert (public_ref, idempotency_hash, contact_name, contact_channel, contact_value,
  event_type, event_date, message, consent_at, source) on public.service_requests to anon;

drop policy if exists "service_requests anonymous validated insert" on public.service_requests;
create policy "service_requests anonymous validated insert"
on public.service_requests for insert to anon
with check (
  status = 'new' and internal_notes is null and event_id is null and source = 'landing'
);
