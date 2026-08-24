-- Distributed, hashed-fingerprint rate limiting for the public intake boundary.
create table if not exists public.service_request_rate_limits (
  fingerprint_hash text primary key check (char_length(fingerprint_hash) = 64),
  window_started_at timestamptz not null default now(),
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

create index if not exists idx_service_request_rate_limits_updated_at
  on public.service_request_rate_limits (updated_at);

alter table public.service_request_rate_limits enable row level security;
revoke all on public.service_request_rate_limits from anon, authenticated;
revoke all on public.service_request_rate_limits from public;

create or replace function public.consume_service_request_rate_limit(
  p_fingerprint_hash text,
  p_window_seconds integer,
  p_max_requests integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  accepted boolean;
begin
  if p_fingerprint_hash !~ '^[a-f0-9]{64}$'
    or p_window_seconds <= 0 or p_max_requests <= 0 then
    return false;
  end if;

  -- Retention is intentionally limited to the configured operational window.
  delete from public.service_request_rate_limits
    where updated_at < now() - interval '1 day'; -- rate_limit_retention_days = 1

  insert into public.service_request_rate_limits (fingerprint_hash, request_count)
  values (p_fingerprint_hash, 1)
  on conflict (fingerprint_hash) do update
    set window_started_at = case
      when now() >= service_request_rate_limits.window_started_at
        + make_interval(secs => p_window_seconds) then now()
      else service_request_rate_limits.window_started_at
    end,
    request_count = case
      when now() >= service_request_rate_limits.window_started_at
        + make_interval(secs => p_window_seconds) then 1
      else service_request_rate_limits.request_count + 1
    end,
    updated_at = now()
    where now() >= service_request_rate_limits.window_started_at
      + make_interval(secs => p_window_seconds)
      or service_request_rate_limits.request_count < p_max_requests
  returning true into accepted;

  return coalesce(accepted, false);
end;
$$;

revoke execute on function public.consume_service_request_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_service_request_rate_limit(text, integer, integer)
  to service_role;
