-- Migration: get_guest_rsvp returns cupos too
-- SDD change: novi-rsvp-lista-invitados — amendment (forward on top of 20260825000007).
--
-- Why: the external Astro invitation shows the reserved seats ("Reservamos N
-- lugares para ti / para ustedes") in the RSVP section. The anon read-only RPC
-- is the shared contract, so cupos joins guest_name/slug/treatment in the
-- return. CREATE OR REPLACE cannot change a return type → drop + recreate,
-- same SECURITY DEFINER shape as 00004/00007.

drop function if exists public.get_guest_rsvp(text);

create function public.get_guest_rsvp(p_token text)
returns table (guest_name text, slug text, treatment text, cupos integer)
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
    select g.name, g.slug, g.treatment, g.cupos
    from public.guests g
    where g.token = p_token;
end;
$$;

-- SECURITY DEFINER + `set search_path = public` (avoids search-path hijack).
-- Anon is the ONLY caller: revoke PUBLIC + authenticated.
revoke execute on function public.get_guest_rsvp(text) from public, authenticated;
grant execute on function public.get_guest_rsvp(text) to anon;

-- Rollback (down):
--   drop function if exists public.get_guest_rsvp(text);
--   (re-create the 00007 variant returning (guest_name, slug, treatment))
