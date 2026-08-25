-- Migration: read-only anon RPC get_guest_rsvp (guest identity by token)
-- SDD change: novi-rsvp-lista-invitados — Slice A (PR1)
-- Contract novi<->Astro: an anon caller resolves a guest's identity ONLY for
-- events with status='published'. No submit/write surface (no submit_guest_rsvp).

create or replace function public.get_guest_rsvp(p_token text)
returns table (guest_name text, event_id uuid, event_slug text)
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Cheap guard: reject malformed tokens before touching any row. Bounds stay
  -- consistent with the table CHECK (^[A-Za-z0-9_-]{24,64}$).
  if p_token !~ '^[A-Za-z0-9_-]{24,64}$' then
    return;
  end if;

  return query
    select g.name, e.id, e.slug
    from public.guests g
    join public.events e on e.id = g.event_id
    where g.token = p_token
      and e.status = 'published';
end;
$$;

-- SECURITY DEFINER + `set search_path = public` (avoids search-path hijack,
-- same as 20260824000004). Anon is the ONLY caller: revoke PUBLIC + authenticated.
revoke execute on function public.get_guest_rsvp(text) from public, authenticated;
grant execute on function public.get_guest_rsvp(text) to anon;

-- Rollback (down):
--   drop function if exists public.get_guest_rsvp(text);