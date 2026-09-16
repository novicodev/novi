-- XV packages differ only by RSVP and managed-guest capabilities.
update public.packages set
  name = 'Invitación',
  description = 'Invitación XV completa con confirmación por WhatsApp.',
  features = '["Invitación completa", "Confirmación por WhatsApp"]'::jsonb,
  capabilities = '["rsvp","hosts","dress_code","gifts","photos","music","logo","whatsappRsvp"]'::jsonb
where slug = 'basico';

update public.packages set
  name = 'Confirmaciones',
  description = 'Invitación XV completa con confirmaciones y gestión de invitados en Novi.',
  features = '["Invitación completa", "Confirmación dentro de Novi", "Gestión de invitados", "Mesa de regalos Novi disponible"]'::jsonb,
  capabilities = '["rsvp","hosts","dress_code","gifts","photos","music","logo","noviRsvp","guestManagement","giftRegistry"]'::jsonb
where slug = 'premium';

with chosen as (select id from public.packages where slug in ('basico', 'premium')),
templates as (select distinct pt.template_id from public.package_templates pt join chosen c on c.id = pt.package_id)
insert into public.package_templates(package_id, template_id)
select c.id, t.template_id from chosen c cross join templates t
on conflict (package_id, template_id) do nothing;

create function public.get_guest_rsvp_state(p_token text, p_slug text)
returns table (guest_name text, treatment text, cupos integer, status text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_token !~ '^[A-Za-z0-9_-]{24,64}$' or p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then return; end if;
  return query select g.name, g.treatment, g.cupos, g.status from public.guests g
  where g.token = p_token and g.slug = p_slug and exists (
    select 1 from public.events e left join public.projects p on p.id = e.project_id left join public.packages pkg on pkg.id = p.package_id
    where coalesce(p.slug, e.slug) = p_slug and (e.project_id is null or pkg.capabilities ? 'guestManagement')
  );
end; $$;

create function public.submit_guest_rsvp(p_token text, p_slug text, p_status text)
returns table (status text, updated_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if p_token !~ '^[A-Za-z0-9_-]{24,64}$' or p_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or p_status not in ('confirmed', 'declined') then return; end if;
  return query update public.guests g set status = p_status where g.token = p_token and g.slug = p_slug and exists (
    select 1 from public.events e left join public.projects p on p.id = e.project_id left join public.packages pkg on pkg.id = p.package_id
    where coalesce(p.slug, e.slug) = p_slug and (e.project_id is null or pkg.capabilities ? 'guestManagement')
  ) returning g.status, g.updated_at;
end; $$;

revoke execute on function public.get_guest_rsvp_state(text, text) from public, anon, authenticated;
revoke execute on function public.submit_guest_rsvp(text, text, text) from public, anon, authenticated;
grant execute on function public.get_guest_rsvp_state(text, text) to anon, authenticated;
grant execute on function public.submit_guest_rsvp(text, text, text) to anon, authenticated;
