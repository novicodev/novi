-- Allow an active organizer to remove only guests from its own list.
grant delete on public.guests to authenticated;

create policy "organizers delete own guests"
  on public.guests for delete to authenticated
  using (
    exists (
      select 1 from public.organizer_accounts oa
      where oa.user_id = (select auth.uid())
        and oa.slug = guests.slug
        and oa.status = 'active'
    )
  );
