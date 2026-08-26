-- Migration: get_guest_rsvp returns (guest_name, slug, treatment)
-- SDD change: novi-rsvp-lista-invitados — fourth amendment (forward migration
-- on top of 20260825000004; the chain PRs #30-#33 are open/unmerged).
--
-- The Astro invitation needs the per-guest salutation, so the shared anon RPC
-- now also returns `treatment` (nullable — NULL means the frontend infers).

-- NOTE: CREATE OR REPLACE cannot change a function's return type, so the old
-- (guest_name, slug) signature is dropped first.
drop function if exists public.get_guest_rsvp(text);

create function public.get_guest_rsvp(p_token text)
returns table (guest_name text, slug text, treatment text)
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
    select g.name, g.slug, g.treatment
    from public.guests g
    where g.token = p_token;
end;
$$;

-- SECURITY DEFINER + `set search_path = public` (avoids search-path hijack,
-- same as 20260824000004). Anon is the ONLY caller: revoke PUBLIC + authenticated.
revoke execute on function public.get_guest_rsvp(text) from public, authenticated;
grant execute on function public.get_guest_rsvp(text) to anon;

-- Rollback (down):
--   drop function if exists public.get_guest_rsvp(text);
--   (re-create the 00004 (guest_name, slug) variant if rolling back)